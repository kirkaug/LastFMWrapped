import type {
  AlbumItem,
  ArtistItem,
  GenreItem,
  LoadProgress,
  RawScrobble,
  ServiceProviderId,
  TimeframeOption,
  TrackItem,
  UserProfile,
  WrappedData,
} from '../types/wrapped';
import { getGenreColor, normalizeGenreName } from './analytics';
import { isValidLastFmImage } from './mediaEnrichment';
import {
  aggregateScrobblesToCharts,
  finalizeWrappedData,
  getDateBoundsForTimeframe,
} from './wrappedPipeline';

const LASTFM_ENDPOINT = 'https://ws.audioscrobbler.com/2.0/';
const LIBREFM_ENDPOINT = 'https://libre.fm/2.0/';

interface AudioScrobblerImage {
  '#text': string;
  size: string;
}

/**
 * Libre.fm / GNU FM occasionally returns HTML-encoded entities (e.g. `&amp;`) in track or artist names.
 */
function decodeHtmlEntities(input: string): string {
  if (!input || !input.includes('&')) return input;
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'");
}

function cleanText(val?: string): string {
  if (!val) return '';
  return decodeHtmlEntities(val).trim();
}

function pickBestImage(images?: AudioScrobblerImage[]): string | undefined {
  if (!images || !images.length) return undefined;
  const order = ['extralarge', 'mega', 'large', 'medium', 'small'];
  for (const size of order) {
    const found = images.find((img) => img.size === size);
    if (found && isValidLastFmImage(found['#text'])) {
      return found['#text'];
    }
  }
  const fallback = images.find((img) => isValidLastFmImage(img['#text']));
  return fallback?.['#text'];
}

export function normalizeGnuFmEndpoint(rawUrl: string): string {
  let trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('Please enter a GNU FM / AudioScrobbler API URL (e.g. https://libre.fm/2.0/).');
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`"${rawUrl}" is not a valid URL. Example: https://libre.fm/2.0/`);
  }
  // If user pasted just the root domain, append standard `/2.0/` path
  if (!parsed.pathname || parsed.pathname === '/') {
    parsed.pathname = '/2.0/';
  } else if (parsed.pathname.endsWith('/2.0')) {
    parsed.pathname = `${parsed.pathname}/`;
  }
  return parsed.toString();
}

function getFriendlyHostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'GNU FM';
  }
}

interface ScrobblerClientConfig {
  service: 'lastfm' | 'librefm' | 'gnufm';
  endpoint: string;
  serviceName: string;
  apiKey?: string;
}

async function scrobblerFetch<T>(
  config: ScrobblerClientConfig,
  method: string,
  params: Record<string, string | number>
): Promise<T> {
  const queryObj: Record<string, string> = {
    method,
    format: 'json',
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
  };

  if (config.apiKey && config.apiKey.trim()) {
    queryObj.api_key = config.apiKey.trim();
  }

  const query = new URLSearchParams(queryObj);
  const sep = config.endpoint.includes('?') ? '&' : '?';

  let res: Response;
  try {
    res = await fetch(`${config.endpoint}${sep}${query.toString()}`);
  } catch {
    if (config.service === 'gnufm') {
      throw new Error(
        `Could not reach ${config.endpoint}. Make sure the server is online and sends CORS headers (Access-Control-Allow-Origin) for browser requests.`
      );
    }
    throw new Error(`Network error while connecting to ${config.serviceName}. Please try again.`);
  }

  let data: Record<string, unknown>;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    throw new Error(
      `${config.serviceName} returned a non-JSON response (HTTP ${res.status}). Check that the endpoint supports AudioScrobbler 2.0 JSON.`
    );
  }

  // Handle both Last.fm's flat `{ error: 6, message: "..." }`
  // and Libre.fm / GNU FM's nested `{ error: { code: "6", "#text": "..." } }`
  if (data.error) {
    let code = 0;
    let message = '';
    if (typeof data.error === 'object' && data.error !== null) {
      const errObj = data.error as { code?: string | number; '#text'?: string };
      code = Number(errObj.code ?? 0);
      message = errObj['#text'] ?? '';
    } else {
      code = Number(data.error);
      message = typeof data.message === 'string' ? data.message : '';
    }

    if (code === 6) {
      throw new Error(
        `${config.serviceName} user "${params.user ?? ''}" was not found. Double-check the spelling.`
      );
    }
    if (code === 10 && config.service === 'lastfm') {
      throw new Error(
        'Invalid Last.fm API key. Check your key or create an API account at last.fm/api/account/create.'
      );
    }
    if (code === 17) {
      throw new Error(
        `This ${config.serviceName} profile has private listening history. Make recent tracks public in privacy settings.`
      );
    }
    if (code === 29) {
      throw new Error(`${config.serviceName} API rate limit reached. Wait a few seconds and try again.`);
    }
    throw new Error(message || `${config.serviceName} API error (${code || res.status})`);
  }

  if (!res.ok) {
    throw new Error(`${config.serviceName} returned HTTP ${res.status}.`);
  }

  return data as T;
}

interface RecentTracksApiResponse {
  recenttracks?: {
    track?:
      | Array<{
          name?: string;
          artist?: { '#text'?: string; name?: string; mbid?: string };
          album?: { '#text'?: string };
          date?: { uts?: string };
          image?: AudioScrobblerImage[];
          '@attr'?: { nowplaying?: string };
        }>
      | {
          name?: string;
          artist?: { '#text'?: string; name?: string; mbid?: string };
          album?: { '#text'?: string };
          date?: { uts?: string };
          image?: AudioScrobblerImage[];
          '@attr'?: { nowplaying?: string };
        };
    '@attr'?: {
      page?: string;
      totalPages?: string;
      perPage?: string;
      total?: string;
    };
  };
}

async function fetchScrobbleHistory(
  config: ScrobblerClientConfig,
  username: string,
  bounds: { from?: number; to?: number },
  maxPages: number,
  onProgress: (p: LoadProgress) => void,
  shouldStopEarly: () => boolean
): Promise<{ scrobbles: RawScrobble[]; totalInRange: number }> {
  const params: Record<string, string | number> = {
    user: username,
    limit: 200,
    page: 1,
  };
  if (bounds.from) params.from = bounds.from;
  if (bounds.to) params.to = bounds.to;

  const first = await scrobblerFetch<RecentTracksApiResponse>(
    config,
    'user.getrecenttracks',
    params
  );
  const attr = first.recenttracks?.['@attr'];
  const reportedTotalPages = Number(attr?.totalPages ?? 1);
  const reportedPerPage = Number(attr?.perPage ?? 200);
  const totalInRange = Number(attr?.total ?? 0) || reportedTotalPages * reportedPerPage;
  const totalPages = Math.min(Math.max(1, reportedTotalPages), maxPages);

  const parseTracks = (resp: RecentTracksApiResponse): RawScrobble[] => {
    const raw = resp.recenttracks?.track ?? [];
    const list = Array.isArray(raw) ? raw : [raw];
    const out: RawScrobble[] = [];
    for (const t of list) {
      if (t['@attr']?.nowplaying === 'true') continue;
      const uts = Number(t.date?.uts ?? 0);
      const trackName = cleanText(t.name);
      const artistName = cleanText(t.artist?.['#text'] ?? t.artist?.name);
      if (!trackName || !artistName || !uts) continue;
      out.push({
        track: trackName,
        artist: artistName,
        album: cleanText(t.album?.['#text']),
        timestamp: uts,
        imageUrl: pickBestImage(t.image),
        artistMbid: t.artist?.mbid || undefined,
      });
    }
    return out;
  };

  const allScrobbles: RawScrobble[] = parseTracks(first);

  if (totalPages <= 1) {
    return {
      scrobbles: allScrobbles,
      totalInRange: Math.max(Number(attr?.total ?? 0), allScrobbles.length),
    };
  }

  // Fetch remaining pages in polite parallel batches
  const BATCH_SIZE = config.service === 'lastfm' ? 3 : 2;
  for (let start = 2; start <= totalPages; start += BATCH_SIZE) {
    if (shouldStopEarly()) break;

    const batchPages: number[] = [];
    for (let p = start; p < start + BATCH_SIZE && p <= totalPages; p++) {
      batchPages.push(p);
    }

    onProgress({
      stage: 'Scanning scrobble history',
      detail: `Loaded ${allScrobbles.length.toLocaleString()} of ~${Math.min(
        totalInRange,
        totalPages * reportedPerPage
      ).toLocaleString()} scrobbles (page ${start}/${totalPages})`,
      percent: 18 + Math.round(((start - 1) / totalPages) * 48),
      canSkipDeepScan: allScrobbles.length >= 400,
    });

    const results = await Promise.allSettled(
      batchPages.map((page) =>
        scrobblerFetch<RecentTracksApiResponse>(config, 'user.getrecenttracks', {
          ...params,
          page,
        })
      )
    );

    let gotAnyInBatch = false;
    for (const r of results) {
      if (r.status === 'fulfilled') {
        const parsed = parseTracks(r.value);
        if (parsed.length > 0) gotAnyInBatch = true;
        allScrobbles.push(...parsed);
      }
    }

    // Stop early if server returned empty pages (some GNU FM servers over-report totalPages)
    if (!gotAnyInBatch) break;

    // Small polite delay to respect rate limits
    await new Promise((res) => setTimeout(res, config.service === 'lastfm' ? 110 : 180));
  }

  const finalTotal =
    Number(attr?.total ?? 0) > 0
      ? Math.max(Number(attr?.total ?? 0), allScrobbles.length)
      : reportedTotalPages > maxPages
        ? Math.max(totalInRange, allScrobbles.length)
        : allScrobbles.length;

  return { scrobbles: allScrobbles, totalInRange: finalTotal };
}

async function fetchNativeArtistTags(
  config: ScrobblerClientConfig,
  artists: ArtistItem[]
): Promise<GenreItem[]> {
  const sample = artists.slice(0, 8);
  const tagWeights = new Map<string, number>();

  const responses = await Promise.allSettled(
    sample.map((artist) =>
      scrobblerFetch<{
        toptags?: { tag?: Array<{ name: string; count: number }> | { name: string; count: number } };
      }>(config, 'artist.gettoptags', { artist: artist.name, autocorrect: 1 })
    )
  );

  responses.forEach((res, idx) => {
    if (res.status !== 'fulfilled') return;
    const artistWeight = Math.max(1, sample[idx].playcount);
    const rawTags = res.value.toptags?.tag;
    const tags = Array.isArray(rawTags) ? rawTags : rawTags ? [rawTags] : [];
    for (const t of tags.slice(0, 6)) {
      const normalized = normalizeGenreName(t.name);
      if (!normalized) continue;
      const score = ((Number(t.count) || 50) / 100) * artistWeight;
      tagWeights.set(normalized, (tagWeights.get(normalized) ?? 0) + score);
    }
  });

  const sorted = Array.from(tagWeights.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  if (sorted.length < 2) return [];

  const totalWeight = sorted.reduce((sum, [, w]) => sum + w, 0) || 1;
  return sorted.map(([name, weight], idx) => ({
    name,
    weight,
    percentage: Math.max(4, Math.round((weight / totalWeight) * 100)),
    color: getGenreColor(name, idx),
  }));
}

export async function fetchAudioScrobblerWrapped(options: {
  service: Extract<ServiceProviderId, 'lastfm' | 'librefm' | 'gnufm'>;
  username: string;
  apiKey?: string;
  customEndpoint?: string;
  timeframe: TimeframeOption;
  onProgress: (p: LoadProgress) => void;
  shouldStopEarly: () => boolean;
}): Promise<WrappedData> {
  const { service, username, apiKey, customEndpoint, timeframe, onProgress, shouldStopEarly } =
    options;
  const cleanUser = username.trim();

  const endpoint =
    service === 'lastfm'
      ? LASTFM_ENDPOINT
      : service === 'librefm'
        ? LIBREFM_ENDPOINT
        : normalizeGnuFmEndpoint(customEndpoint ?? '');

  const serviceName =
    service === 'lastfm'
      ? 'Last.fm'
      : service === 'librefm'
        ? 'Libre.fm'
        : getFriendlyHostLabel(endpoint);

  const config: ScrobblerClientConfig = {
    service,
    endpoint,
    serviceName,
    apiKey: apiKey?.trim() || undefined,
  };

  onProgress({
    stage: `Connecting to ${serviceName}`,
    detail: `Loading profile for @${cleanUser}...`,
    percent: 8,
  });

  // 1. User info
  const userInfoRes = await scrobblerFetch<{
    user: {
      name: string;
      realname?: string;
      image?: AudioScrobblerImage[];
      country?: string;
      playcount?: string;
      registered?: { unixtime?: string; '#text'?: string };
      url?: string;
    };
  }>(config, 'user.getinfo', { user: cleanUser });

  const u = userInfoRes.user;
  const regTs = Number(u.registered?.unixtime ?? u.registered?.['#text'] ?? 0);
  const userProfile: UserProfile = {
    username: cleanText(u.name) || cleanUser,
    realName: cleanText(u.realname) || undefined,
    avatarUrl: pickBestImage(u.image),
    country: u.country && u.country !== 'None' ? u.country : undefined,
    registeredYear: regTs > 100000 ? new Date(regTs * 1000).getFullYear() : undefined,
    totalLifetimeScrobbles: Number(u.playcount ?? 0),
    url: u.url,
  };

  const bounds = getDateBoundsForTimeframe(timeframe);

  let topArtists: ArtistItem[] = [];
  let topTracks: TrackItem[] = [];
  let topAlbums: AlbumItem[] = [];
  let totalScrobbles = 0;
  let uniqueArtists = 0;
  let uniqueTracks = 0;
  let uniqueAlbums = 0;
  let rawScrobbles: RawScrobble[] = [];

  if (timeframe.kind === 'year') {
    // Full year mode: aggregate directly from paginated scrobble history
    const { scrobbles, totalInRange } = await fetchScrobbleHistory(
      config,
      cleanUser,
      bounds,
      service === 'lastfm' ? 45 : 30,
      onProgress,
      shouldStopEarly
    );

    if (scrobbles.length === 0) {
      throw new Error(
        `No scrobbles found for @${cleanUser} on ${serviceName} in ${timeframe.shortLabel}. Try selecting a different year or timeframe.`
      );
    }

    rawScrobbles = scrobbles;
    const agg = aggregateScrobblesToCharts(scrobbles, totalInRange);
    topArtists = agg.topArtists;
    topTracks = agg.topTracks;
    topAlbums = agg.topAlbums;
    uniqueArtists = agg.uniqueArtists;
    uniqueTracks = agg.uniqueTracks;
    uniqueAlbums = agg.uniqueAlbums;
    totalScrobbles = agg.totalScrobbles;
  } else {
    // Preset period mode: fetch exact top charts + recent scrobbles for rhythm/streak analytics
    const period = timeframe.lastfmPeriod ?? '12month';
    onProgress({
      stage: 'Fetching your top charts',
      detail: `Pulling Top Artists, Tracks & Albums from ${serviceName}...`,
      percent: 20,
    });

    const [artistsRes, tracksRes, albumsRes] = await Promise.allSettled([
      scrobblerFetch<{
        topartists?: {
          artist?:
            | Array<{
                name: string;
                playcount: string;
                mbid?: string;
                url?: string;
                image?: AudioScrobblerImage[];
              }>
            | {
                name: string;
                playcount: string;
                mbid?: string;
                url?: string;
                image?: AudioScrobblerImage[];
              };
          '@attr'?: { total?: string };
        };
      }>(config, 'user.gettopartists', { user: cleanUser, period, limit: 15 }),
      scrobblerFetch<{
        toptracks?: {
          track?:
            | Array<{
                name: string;
                playcount: string;
                duration?: string;
                url?: string;
                artist: { name?: string; '#text'?: string };
                image?: AudioScrobblerImage[];
              }>
            | {
                name: string;
                playcount: string;
                duration?: string;
                url?: string;
                artist: { name?: string; '#text'?: string };
                image?: AudioScrobblerImage[];
              };
          '@attr'?: { total?: string };
        };
      }>(config, 'user.gettoptracks', { user: cleanUser, period, limit: 15 }),
      scrobblerFetch<{
        topalbums?: {
          album?:
            | Array<{
                name: string;
                playcount: string;
                url?: string;
                artist: { name?: string; '#text'?: string };
                image?: AudioScrobblerImage[];
              }>
            | {
                name: string;
                playcount: string;
                url?: string;
                artist: { name?: string; '#text'?: string };
                image?: AudioScrobblerImage[];
              };
          '@attr'?: { total?: string };
        };
      }>(config, 'user.gettopalbums', { user: cleanUser, period, limit: 10 }),
    ]);

    const toArray = <T,>(v?: T | T[]): T[] => (Array.isArray(v) ? v : v ? [v] : []);

    const rawArtists =
      artistsRes.status === 'fulfilled' ? toArray(artistsRes.value.topartists?.artist) : [];
    const rawTracks =
      tracksRes.status === 'fulfilled' ? toArray(tracksRes.value.toptracks?.track) : [];
    const rawAlbums =
      albumsRes.status === 'fulfilled' ? toArray(albumsRes.value.topalbums?.album) : [];

    // Fetch recent scrobbles for streak & listening clock (and fallback if server lacks top charts)
    const { scrobbles, totalInRange } = await fetchScrobbleHistory(
      config,
      cleanUser,
      bounds,
      15,
      onProgress,
      shouldStopEarly
    );
    rawScrobbles = scrobbles;

    if (!rawArtists.length && !rawTracks.length) {
      if (!scrobbles.length) {
        throw new Error(
          `No listening data found for @${cleanUser} on ${serviceName} in "${timeframe.label}". Try another timeframe.`
        );
      }
      // Fallback: aggregate directly from fetched scrobble history
      const agg = aggregateScrobblesToCharts(scrobbles, totalInRange);
      topArtists = agg.topArtists;
      topTracks = agg.topTracks;
      topAlbums = agg.topAlbums;
      uniqueArtists = agg.uniqueArtists;
      uniqueTracks = agg.uniqueTracks;
      uniqueAlbums = agg.uniqueAlbums;
      totalScrobbles = agg.totalScrobbles;
    } else {
      uniqueArtists = Number(
        (artistsRes.status === 'fulfilled' ? artistsRes.value.topartists?.['@attr']?.total : 0) ??
          rawArtists.length
      );
      uniqueTracks = Number(
        (tracksRes.status === 'fulfilled' ? tracksRes.value.toptracks?.['@attr']?.total : 0) ??
          rawTracks.length
      );
      uniqueAlbums = Number(
        (albumsRes.status === 'fulfilled' ? albumsRes.value.topalbums?.['@attr']?.total : 0) ??
          rawAlbums.length
      );

      totalScrobbles =
        period === 'overall'
          ? Math.max(userProfile.totalLifetimeScrobbles, totalInRange)
          : Math.max(
              totalInRange,
              rawArtists.reduce((sum, a) => sum + Number(a.playcount || 0), 0)
            );

      const denom = totalScrobbles || 1;
      topArtists = rawArtists.slice(0, 10).map((a) => ({
        name: cleanText(a.name),
        playcount: Number(a.playcount || 0),
        mbid: a.mbid || undefined,
        imageUrl: pickBestImage(a.image),
        url: a.url,
        sharePercent: Math.max(1, Math.round((Number(a.playcount || 0) / denom) * 100)),
      }));

      topTracks = rawTracks.slice(0, 10).map((t) => ({
        name: cleanText(t.name),
        artist: cleanText(t.artist?.name ?? t.artist?.['#text']),
        playcount: Number(t.playcount || 0),
        durationSec: Number(t.duration) > 30 ? Number(t.duration) : undefined,
        imageUrl: pickBestImage(t.image),
        url: t.url,
      }));

      topAlbums = rawAlbums.slice(0, 8).map((al) => ({
        name: cleanText(al.name),
        artist: cleanText(al.artist?.name ?? al.artist?.['#text']),
        playcount: Number(al.playcount || 0),
        imageUrl: pickBestImage(al.image),
        url: al.url,
      }));

      for (const artist of topArtists) {
        const match = topTracks.find(
          (t) => t.artist.toLowerCase() === artist.name.toLowerCase()
        );
        if (match) artist.topTrackName = match.name;
      }
    }
  }

  // 2. Native genre tags (great on Last.fm; gracefully falls back on Libre.fm / GNU FM if sparse)
  let nativeGenres: GenreItem[] = [];
  if (service === 'lastfm') {
    onProgress({
      stage: 'Mapping your Audio Aura',
      detail: 'Analyzing genre DNA across your top artists...',
      percent: 70,
    });
    nativeGenres = await fetchNativeArtistTags(config, topArtists);
  }

  return finalizeWrappedData({
    service,
    serviceLabelOverride: service === 'gnufm' ? serviceName : undefined,
    timeframe,
    user: userProfile,
    totalScrobbles,
    uniqueArtists,
    uniqueTracks,
    uniqueAlbums,
    topArtists,
    topTracks,
    topAlbums,
    rawScrobbles,
    nativeGenres: nativeGenres.length >= 2 ? nativeGenres : undefined,
    onProgress,
  });
}
