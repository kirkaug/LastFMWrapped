import type {
  AlbumItem,
  ArtistItem,
  GenreItem,
  LoadProgress,
  RawScrobble,
  TimeframeOption,
  TrackItem,
  UserProfile,
  WrappedData,
} from '../types/wrapped';
import {
  computeAudioAura,
  computePersonality,
  computeTimeAnalytics,
  getGenreColor,
  normalizeGenreName,
} from './analytics';
import {
  enrichAlbumMedia,
  enrichArtistMedia,
  enrichTrackMedia,
  isValidLastFmImage,
} from './mediaEnrichment';

const LASTFM_ENDPOINT = 'https://ws.audioscrobbler.com/2.0/';

interface LastFmImage {
  '#text': string;
  size: string;
}

function pickBestImage(images?: LastFmImage[]): string | undefined {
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

async function lastFmFetch<T>(
  method: string,
  params: Record<string, string | number>,
  apiKey: string
): Promise<T> {
  const query = new URLSearchParams({
    method,
    api_key: apiKey.trim(),
    format: 'json',
    ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
  });

  const res = await fetch(`${LASTFM_ENDPOINT}?${query.toString()}`);
  const data = await res.json();

  if (data.error) {
    const code = Number(data.error);
    if (code === 6) {
      throw new Error(`Last.fm user "${params.user ?? ''}" was not found. Double-check the spelling.`);
    }
    if (code === 10) {
      throw new Error('Invalid Last.fm API key. Check your key or create an API account at last.fm/api/account/create.');
    }
    if (code === 17) {
      throw new Error('This Last.fm profile has private listening history. Make recent tracks public in Last.fm privacy settings.');
    }
    if (code === 29) {
      throw new Error('Last.fm API rate limit reached. Wait a few seconds and try again.');
    }
    throw new Error(data.message || `Last.fm API error (${code})`);
  }

  return data as T;
}

function getDateBoundsForTimeframe(tf: TimeframeOption): { from?: number; to?: number } {
  const nowSec = Math.floor(Date.now() / 1000);
  if (tf.kind === 'year' && tf.year) {
    const from = Math.floor(new Date(tf.year, 0, 1, 0, 0, 0).getTime() / 1000);
    const endOfYear = Math.floor(new Date(tf.year, 11, 31, 23, 59, 59).getTime() / 1000);
    return { from, to: Math.min(endOfYear, nowSec) };
  }
  if (tf.lastfmPeriod === '12month') {
    return { from: nowSec - 365 * 24 * 3600, to: nowSec };
  }
  if (tf.lastfmPeriod === '6month') {
    return { from: nowSec - 183 * 24 * 3600, to: nowSec };
  }
  if (tf.lastfmPeriod === '3month') {
    return { from: nowSec - 92 * 24 * 3600, to: nowSec };
  }
  return {};
}

interface RecentTracksApiResponse {
  recenttracks?: {
    track?: Array<{
      name?: string;
      artist?: { '#text'?: string; name?: string };
      album?: { '#text'?: string };
      date?: { uts?: string };
      image?: LastFmImage[];
      '@attr'?: { nowplaying?: string };
    }>;
    '@attr'?: {
      page?: string;
      totalPages?: string;
      total?: string;
    };
  };
}

async function fetchScrobbleHistory(
  username: string,
  apiKey: string,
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

  const first = await lastFmFetch<RecentTracksApiResponse>('user.getrecenttracks', params, apiKey);
  const attr = first.recenttracks?.['@attr'];
  const totalInRange = Number(attr?.total ?? 0);
  const totalPages = Math.min(Number(attr?.totalPages ?? 1), maxPages);

  const parseTracks = (resp: RecentTracksApiResponse): RawScrobble[] => {
    const raw = resp.recenttracks?.track ?? [];
    const list = Array.isArray(raw) ? raw : [raw];
    const out: RawScrobble[] = [];
    for (const t of list) {
      if (t['@attr']?.nowplaying === 'true') continue;
      const uts = Number(t.date?.uts ?? 0);
      const trackName = t.name?.trim();
      const artistName = (t.artist?.['#text'] ?? t.artist?.name ?? '').trim();
      if (!trackName || !artistName || !uts) continue;
      out.push({
        track: trackName,
        artist: artistName,
        album: (t.album?.['#text'] ?? '').trim(),
        timestamp: uts,
        imageUrl: pickBestImage(t.image),
      });
    }
    return out;
  };

  const allScrobbles: RawScrobble[] = parseTracks(first);

  if (totalPages <= 1) {
    return { scrobbles: allScrobbles, totalInRange: Math.max(totalInRange, allScrobbles.length) };
  }

  // Fetch remaining pages in polite parallel batches of 3
  const BATCH_SIZE = 3;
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
        totalPages * 200
      ).toLocaleString()} scrobbles (page ${start}/${totalPages})`,
      percent: 18 + Math.round(((start - 1) / totalPages) * 45),
      canSkipDeepScan: allScrobbles.length >= 400,
    });

    const results = await Promise.allSettled(
      batchPages.map((page) =>
        lastFmFetch<RecentTracksApiResponse>(
          'user.getrecenttracks',
          { ...params, page },
          apiKey
        )
      )
    );

    for (const r of results) {
      if (r.status === 'fulfilled') {
        allScrobbles.push(...parseTracks(r.value));
      }
    }

    // Small polite delay to respect Last.fm rate limits
    await new Promise((res) => setTimeout(res, 110));
  }

  return { scrobbles: allScrobbles, totalInRange: Math.max(totalInRange, allScrobbles.length) };
}

async function fetchTopGenresFromArtists(
  artists: ArtistItem[],
  apiKey: string
): Promise<GenreItem[]> {
  const sample = artists.slice(0, 8);
  const tagWeights = new Map<string, number>();

  const responses = await Promise.allSettled(
    sample.map((artist) =>
      lastFmFetch<{
        toptags?: { tag?: Array<{ name: string; count: number }> };
      }>('artist.gettoptags', { artist: artist.name, autocorrect: 1 }, apiKey)
    )
  );

  responses.forEach((res, idx) => {
    if (res.status !== 'fulfilled') return;
    const artistWeight = Math.max(1, sample[idx].playcount);
    const tags = res.value.toptags?.tag ?? [];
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

  if (!sorted.length) {
    return [
      { name: 'Alternative', weight: 40, percentage: 40, color: '#ccff00' },
      { name: 'Indie', weight: 32, percentage: 32, color: '#ff4d8d' },
      { name: 'Electronic', weight: 28, percentage: 28, color: '#00f5d4' },
    ];
  }

  const totalWeight = sorted.reduce((sum, [, w]) => sum + w, 0) || 1;
  return sorted.map(([name, weight], idx) => ({
    name,
    weight,
    percentage: Math.max(4, Math.round((weight / totalWeight) * 100)),
    color: getGenreColor(name, idx),
  }));
}

export async function fetchLastFmWrapped(options: {
  username: string;
  apiKey: string;
  timeframe: TimeframeOption;
  onProgress: (p: LoadProgress) => void;
  shouldStopEarly: () => boolean;
}): Promise<WrappedData> {
  const { username, apiKey, timeframe, onProgress, shouldStopEarly } = options;
  const cleanUser = username.trim();

  onProgress({
    stage: 'Connecting to Last.fm',
    detail: `Loading profile for @${cleanUser}...`,
    percent: 8,
  });

  // 1. User info
  const userInfoRes = await lastFmFetch<{
    user: {
      name: string;
      realname?: string;
      image?: LastFmImage[];
      country?: string;
      playcount?: string;
      registered?: { unixtime?: string };
      url?: string;
    };
  }>('user.getinfo', { user: cleanUser }, apiKey);

  const u = userInfoRes.user;
  const userProfile: UserProfile = {
    username: u.name,
    realName: u.realname || undefined,
    avatarUrl: pickBestImage(u.image),
    country: u.country && u.country !== 'None' ? u.country : undefined,
    registeredYear: u.registered?.unixtime
      ? new Date(Number(u.registered.unixtime) * 1000).getFullYear()
      : undefined,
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
    // Full year mode: aggregate directly from paginated scrobble history (up to 45 pages = 9,000 scrobbles)
    const { scrobbles, totalInRange } = await fetchScrobbleHistory(
      cleanUser,
      apiKey,
      bounds,
      45,
      onProgress,
      shouldStopEarly
    );

    if (scrobbles.length === 0) {
      throw new Error(
        `No scrobbles found for @${cleanUser} in ${timeframe.shortLabel}. Try selecting a different year or timeframe.`
      );
    }

    rawScrobbles = scrobbles;
    totalScrobbles = totalInRange;

    const artistMap = new Map<string, { count: number; topTrackMap: Map<string, number> }>();
    const trackMap = new Map<
      string,
      { name: string; artist: string; album: string; count: number; imageUrl?: string; months: number[] }
    >();
    const albumMap = new Map<
      string,
      { name: string; artist: string; count: number; imageUrl?: string }
    >();

    for (const s of scrobbles) {
      // Artist
      let a = artistMap.get(s.artist);
      if (!a) {
        a = { count: 0, topTrackMap: new Map() };
        artistMap.set(s.artist, a);
      }
      a.count++;
      a.topTrackMap.set(s.track, (a.topTrackMap.get(s.track) ?? 0) + 1);

      // Track
      const tKey = `${s.artist.toLowerCase()}|||${s.track.toLowerCase()}`;
      let t = trackMap.get(tKey);
      if (!t) {
        t = {
          name: s.track,
          artist: s.artist,
          album: s.album,
          count: 0,
          imageUrl: s.imageUrl,
          months: new Array(12).fill(0),
        };
        trackMap.set(tKey, t);
      }
      t.count++;
      if (!t.imageUrl && s.imageUrl) t.imageUrl = s.imageUrl;
      if (!t.album && s.album) t.album = s.album;
      const m = new Date(s.timestamp * 1000).getMonth();
      t.months[m]++;

      // Album
      if (s.album) {
        const alKey = `${s.artist.toLowerCase()}|||${s.album.toLowerCase()}`;
        let al = albumMap.get(alKey);
        if (!al) {
          al = { name: s.album, artist: s.artist, count: 0, imageUrl: s.imageUrl };
          albumMap.set(alKey, al);
        }
        al.count++;
        if (!al.imageUrl && s.imageUrl) al.imageUrl = s.imageUrl;
      }
    }

    uniqueArtists = artistMap.size;
    uniqueTracks = trackMap.size;
    uniqueAlbums = albumMap.size;

    const sampleTotal = scrobbles.length || 1;
    // Scale counts proportionally if user had >9k scrobbles and we sampled
    const scaleFactor = totalScrobbles > sampleTotal ? totalScrobbles / sampleTotal : 1;

    topArtists = Array.from(artistMap.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 10)
      .map(([name, info]) => {
        const bestTrack = Array.from(info.topTrackMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
        const scaledCount = Math.round(info.count * scaleFactor);
        return {
          name,
          playcount: scaledCount,
          topTrackName: bestTrack,
          sharePercent: Math.max(1, Math.round((info.count / sampleTotal) * 100)),
        };
      });

    const MONTH_NAMES = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];

    topTracks = Array.from(trackMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
      .map((t) => {
        let bestM = 0;
        t.months.forEach((c, idx) => {
          if (c > t.months[bestM]) bestM = idx;
        });
        return {
          name: t.name,
          artist: t.artist,
          album: t.album || undefined,
          playcount: Math.round(t.count * scaleFactor),
          imageUrl: t.imageUrl,
          peakMonth: MONTH_NAMES[bestM],
        };
      });

    topAlbums = Array.from(albumMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
      .map((al) => ({
        name: al.name,
        artist: al.artist,
        playcount: Math.round(al.count * scaleFactor),
        imageUrl: al.imageUrl,
      }));
  } else {
    // Preset period mode: fetch exact Last.fm top charts + recent scrobbles for rhythm/streak analytics
    const period = timeframe.lastfmPeriod ?? '12month';
    onProgress({
      stage: 'Fetching your top charts',
      detail: 'Pulling Top Artists, Top Tracks, and Top Albums...',
      percent: 20,
    });

    const [artistsRes, tracksRes, albumsRes] = await Promise.all([
      lastFmFetch<{
        topartists?: {
          artist?: Array<{ name: string; playcount: string; url?: string; image?: LastFmImage[] }>;
          '@attr'?: { total?: string };
        };
      }>('user.gettopartists', { user: cleanUser, period, limit: 15 }, apiKey),
      lastFmFetch<{
        toptracks?: {
          track?: Array<{
            name: string;
            playcount: string;
            duration?: string;
            url?: string;
            artist: { name: string };
            image?: LastFmImage[];
          }>;
          '@attr'?: { total?: string };
        };
      }>('user.gettoptracks', { user: cleanUser, period, limit: 15 }, apiKey),
      lastFmFetch<{
        topalbums?: {
          album?: Array<{
            name: string;
            playcount: string;
            url?: string;
            artist: { name: string };
            image?: LastFmImage[];
          }>;
          '@attr'?: { total?: string };
        };
      }>('user.gettopalbums', { user: cleanUser, period, limit: 10 }, apiKey),
    ]);

    const rawArtists = artistsRes.topartists?.artist ?? [];
    const rawTracks = tracksRes.toptracks?.track ?? [];
    const rawAlbums = albumsRes.topalbums?.album ?? [];

    if (!rawArtists.length && !rawTracks.length) {
      throw new Error(
        `No listening data found for @${cleanUser} in "${timeframe.label}". Try another timeframe.`
      );
    }

    uniqueArtists = Number(artistsRes.topartists?.['@attr']?.total ?? rawArtists.length);
    uniqueTracks = Number(tracksRes.toptracks?.['@attr']?.total ?? rawTracks.length);
    uniqueAlbums = Number(albumsRes.topalbums?.['@attr']?.total ?? rawAlbums.length);

    // Fetch recent scrobbles for streak & listening clock (up to 15 pages = 3,000 scrobbles)
    const { scrobbles, totalInRange } = await fetchScrobbleHistory(
      cleanUser,
      apiKey,
      bounds,
      15,
      onProgress,
      shouldStopEarly
    );
    rawScrobbles = scrobbles;

    totalScrobbles =
      period === 'overall'
        ? Math.max(userProfile.totalLifetimeScrobbles, totalInRange)
        : Math.max(
            totalInRange,
            rawArtists.reduce((sum, a) => sum + Number(a.playcount || 0), 0)
          );

    const denom = totalScrobbles || 1;
    topArtists = rawArtists.slice(0, 10).map((a) => ({
      name: a.name,
      playcount: Number(a.playcount || 0),
      imageUrl: pickBestImage(a.image),
      url: a.url,
      sharePercent: Math.max(1, Math.round((Number(a.playcount || 0) / denom) * 100)),
    }));

    topTracks = rawTracks.slice(0, 10).map((t) => ({
      name: t.name,
      artist: t.artist.name,
      playcount: Number(t.playcount || 0),
      durationSec: Number(t.duration) > 30 ? Number(t.duration) : undefined,
      imageUrl: pickBestImage(t.image),
      url: t.url,
    }));

    topAlbums = rawAlbums.slice(0, 8).map((al) => ({
      name: al.name,
      artist: al.artist.name,
      playcount: Number(al.playcount || 0),
      imageUrl: pickBestImage(al.image),
      url: al.url,
    }));

    // Link each top artist's top track from topTracks if present
    for (const artist of topArtists) {
      const match = topTracks.find(
        (t) => t.artist.toLowerCase() === artist.name.toLowerCase()
      );
      if (match) artist.topTrackName = match.name;
    }
  }

  // 2. Fetch genre tags for top artists
  onProgress({
    stage: 'Mapping your Audio Aura',
    detail: 'Analyzing genre DNA across your top artists...',
    percent: 72,
  });

  const topGenres = await fetchTopGenresFromArtists(topArtists, apiKey);

  // 3. Enrich top 5 artists, top 5 tracks, and top 5 albums with real artwork & 30s audio previews
  onProgress({
    stage: 'Cueing 30-second audio previews',
    detail: 'Fetching high-res artwork & soundtracks...',
    percent: 84,
  });

  await Promise.all([
    ...topTracks.slice(0, 6).map(async (track) => {
      const media = await enrichTrackMedia(track.artist, track.name);
      if (media.imageUrl) track.imageUrl = media.imageUrl;
      if (media.previewUrl) track.previewUrl = media.previewUrl;
      if (media.durationSec && !track.durationSec) track.durationSec = media.durationSec;
    }),
    ...topArtists.slice(0, 6).map(async (artist) => {
      const media = artist.topTrackName
        ? await enrichTrackMedia(artist.name, artist.topTrackName)
        : await enrichArtistMedia(artist.name);
      if (media.imageUrl) artist.imageUrl = media.imageUrl;
      if (media.previewUrl) {
        artist.previewUrl = media.previewUrl;
        artist.previewTrackName =
          artist.topTrackName ?? ('previewTrackName' in media ? media.previewTrackName : undefined);
      }
      // Fallback if specific track lookup missed
      if (!artist.previewUrl || !artist.imageUrl) {
        const fallback = await enrichArtistMedia(artist.name);
        if (!artist.imageUrl && fallback.imageUrl) artist.imageUrl = fallback.imageUrl;
        if (!artist.previewUrl && fallback.previewUrl) {
          artist.previewUrl = fallback.previewUrl;
          artist.previewTrackName = fallback.previewTrackName;
        }
      }
    }),
    ...topAlbums.slice(0, 5).map(async (album) => {
      if (!album.imageUrl) {
        const media = await enrichAlbumMedia(album.artist, album.name);
        if (media.imageUrl) album.imageUrl = media.imageUrl;
      }
    }),
  ]);

  // 4. Compute listening time, rhythm, streaks, aura, and personality
  onProgress({
    stage: 'Finalizing your Wrapped story',
    detail: 'Calculating streaks, listening clock & personality...',
    percent: 95,
  });

  // Weighted average track length from enriched top tracks, falling back to 212s (3m 32s)
  const knownDurations = topTracks
    .map((t) => t.durationSec)
    .filter((d): d is number => typeof d === 'number' && d >= 60 && d <= 600);
  const avgTrackSec = knownDurations.length
    ? knownDurations.reduce((a, b) => a + b, 0) / knownDurations.length
    : 212;

  const totalMinutes = Math.max(1, Math.round((totalScrobbles * avgTrackSec) / 60));
  const totalHours = Math.round(totalMinutes / 60);
  const totalDays = Number((totalHours / 24).toFixed(1));

  const timeAnalytics = computeTimeAnalytics(rawScrobbles, totalScrobbles);
  const aura = computeAudioAura(topGenres);

  const top5Share = topArtists.slice(0, 5).reduce((s, a) => s + a.sharePercent, 0);
  const personality = computePersonality({
    totalScrobbles,
    uniqueArtists,
    topArtistShare: topArtists[0]?.sharePercent ?? 10,
    top5ArtistShare: top5Share,
    hourlyCounts: timeAnalytics.hourlyCounts,
    longestStreakDays: timeAnalytics.longestStreak.days,
    topAlbumPlays: topAlbums[0]?.playcount ?? 0,
    topTrackPlays: topTracks[0]?.playcount ?? 0,
    genreCount: topGenres.length,
  });

  onProgress({
    stage: 'Ready!',
    detail: 'Cue the lights...',
    percent: 100,
  });

  return {
    isDemo: false,
    timeframe,
    user: userProfile,
    totalScrobbles,
    totalMinutes,
    totalHours,
    totalDays,
    uniqueArtists,
    uniqueTracks,
    uniqueAlbums,
    topArtists,
    topTracks,
    topAlbums,
    topGenres,
    timeAnalytics,
    aura,
    personality,
  };
}
