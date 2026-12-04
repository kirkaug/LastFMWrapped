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
import { getGenreColor, normalizeGenreName } from './analytics';
import { coverArtArchiveUrl } from './mediaEnrichment';
import {
  aggregateScrobblesToCharts,
  finalizeWrappedData,
  getDateBoundsForTimeframe,
} from './wrappedPipeline';

const LB_API = 'https://api.listenbrainz.org/1';

async function lbFetch<T>(path: string, allowNoContent = true): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${LB_API}${path}`, {
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new Error('Network error while connecting to ListenBrainz. Please try again.');
  }

  if (res.status === 204 && allowNoContent) {
    return null;
  }

  if (res.status === 404) {
    return null;
  }

  if (res.status === 429) {
    const resetIn = Number(res.headers.get('X-RateLimit-Reset-In') ?? 2);
    await new Promise((r) => setTimeout(r, Math.min(4000, Math.max(1000, resetIn * 1000))));
    const retry = await fetch(`${LB_API}${path}`, {
      headers: { Accept: 'application/json' },
    });
    if (retry.status === 204 && allowNoContent) return null;
    if (retry.status === 404) return null;
    if (!retry.ok) {
      throw new Error('ListenBrainz rate limit reached. Wait a few seconds and try again.');
    }
    return (await retry.json()) as T;
  }

  if (!res.ok) {
    let detail = '';
    try {
      const errJson = (await res.json()) as { error?: string };
      detail = errJson.error ?? '';
    } catch {
      // ignore
    }
    throw new Error(detail || `ListenBrainz API error (HTTP ${res.status})`);
  }

  // Respect remaining rate-limit budget gently
  const remaining = Number(res.headers.get('X-RateLimit-Remaining') ?? 10);
  if (!Number.isNaN(remaining) && remaining <= 2) {
    await new Promise((r) => setTimeout(r, 600));
  }

  return (await res.json()) as T;
}

interface LbListenItem {
  listened_at?: number;
  track_metadata?: {
    track_name?: string;
    artist_name?: string;
    release_name?: string;
    additional_info?: {
      duration_ms?: number;
      duration?: number;
      artist_mbids?: string[];
      release_mbid?: string;
    };
    mbid_mapping?: {
      artist_mbids?: string[] | string;
      caa_release_mbid?: string;
      release_mbid?: string;
    };
  };
}

interface LbListensResponse {
  payload?: {
    count?: number;
    latest_listen_ts?: number;
    oldest_listen_ts?: number;
    listens?: LbListenItem[];
  };
}

function parseLbListens(
  items: LbListenItem[],
  bounds: { from?: number; to?: number }
): { parsed: RawScrobble[]; reachedBeforeFrom: boolean; oldestTs: number | null } {
  const parsed: RawScrobble[] = [];
  let reachedBeforeFrom = false;
  let oldestTs: number | null = null;

  for (const item of items) {
    const ts = Number(item.listened_at ?? 0);
    if (!ts) continue;
    if (oldestTs === null || ts < oldestTs) oldestTs = ts;

    if (bounds.from && ts < bounds.from) {
      reachedBeforeFrom = true;
      continue;
    }
    if (bounds.to && ts > bounds.to) {
      continue;
    }

    const meta = item.track_metadata;
    const track = meta?.track_name?.trim();
    const artist = meta?.artist_name?.trim();
    if (!track || !artist) continue;

    const add = meta?.additional_info;
    const map = meta?.mbid_mapping;
    const durationSec = add?.duration_ms
      ? Math.round(add.duration_ms / 1000)
      : add?.duration
        ? Math.round(add.duration)
        : undefined;

    let artistMbid: string | undefined;
    if (Array.isArray(map?.artist_mbids) && map.artist_mbids[0]) {
      artistMbid = map.artist_mbids[0];
    } else if (typeof map?.artist_mbids === 'string' && map.artist_mbids.trim()) {
      artistMbid = map.artist_mbids.trim().split(/\s+/)[0];
    } else if (Array.isArray(add?.artist_mbids) && add.artist_mbids[0]) {
      artistMbid = add.artist_mbids[0];
    }

    const caaRelease = map?.caa_release_mbid || map?.release_mbid || add?.release_mbid;

    parsed.push({
      track,
      artist,
      album: meta?.release_name?.trim() ?? '',
      timestamp: ts,
      durationSec: durationSec && durationSec > 10 && durationSec < 3600 ? durationSec : undefined,
      artistMbid,
      imageUrl: coverArtArchiveUrl(caaRelease),
    });
  }

  return { parsed, reachedBeforeFrom, oldestTs };
}

async function fetchListenBrainzHistory(
  username: string,
  bounds: { from?: number; to?: number },
  maxBatches: number,
  onProgress: (p: LoadProgress) => void,
  shouldStopEarly: () => boolean
): Promise<RawScrobble[]> {
  const all: RawScrobble[] = [];
  let cursorMaxTs = bounds.to ? bounds.to + 1 : undefined;
  const encodedUser = encodeURIComponent(username);

  for (let batch = 1; batch <= maxBatches; batch++) {
    if (shouldStopEarly()) break;

    const qs = new URLSearchParams({ count: '1000' });
    if (cursorMaxTs) qs.set('max_ts', String(cursorMaxTs));

    onProgress({
      stage: 'Scanning ListenBrainz history',
      detail: `Loaded ${all.length.toLocaleString()} listens (batch ${batch}/${maxBatches})`,
      percent: 22 + Math.round(((batch - 1) / maxBatches) * 44),
      canSkipDeepScan: all.length >= 500,
    });

    const resp = await lbFetch<LbListensResponse>(`/user/${encodedUser}/listens?${qs.toString()}`);
    const listens = resp?.payload?.listens ?? [];
    if (!listens.length) break;

    const { parsed, reachedBeforeFrom, oldestTs } = parseLbListens(listens, bounds);
    all.push(...parsed);

    if (reachedBeforeFrom || listens.length < 1000 || oldestTs === null) {
      break;
    }

    // Move cursor strictly older than the oldest listen in this batch
    if (cursorMaxTs !== undefined && oldestTs >= cursorMaxTs) {
      break;
    }
    cursorMaxTs = oldestTs;

    await new Promise((r) => setTimeout(r, 160));
  }

  return all;
}

interface LbYimData {
  total_listen_count?: number;
  total_listening_time?: number; // seconds
  total_artists_count?: number;
  total_recordings_count?: number;
  total_release_groups_count?: number;
  top_artists?: Array<{
    artist_name: string;
    artist_mbid?: string;
    listen_count: number;
  }>;
  top_recordings?: Array<{
    track_name: string;
    artist_name: string;
    release_name?: string;
    listen_count: number;
    caa_release_mbid?: string;
    release_mbid?: string;
  }>;
  top_release_groups?: Array<{
    release_group_name: string;
    artist_name: string;
    listen_count: number;
    caa_release_mbid?: string;
  }>;
  top_genres?: Array<{
    genre: string;
    genre_count: number;
    genre_count_percent?: number;
  }>;
}

interface LbStatsArtistsResp {
  payload?: {
    total_artist_count?: number;
    artists?: Array<{
      artist_name: string;
      artist_mbid?: string;
      listen_count: number;
    }>;
  };
}

interface LbStatsRecordingsResp {
  payload?: {
    total_recording_count?: number;
    recordings?: Array<{
      track_name: string;
      artist_name: string;
      release_name?: string;
      listen_count: number;
      caa_release_mbid?: string;
      release_mbid?: string;
    }>;
  };
}

interface LbStatsReleasesResp {
  payload?: {
    total_release_count?: number;
    releases?: Array<{
      release_name: string;
      artist_name: string;
      listen_count: number;
      caa_release_mbid?: string;
      release_mbid?: string;
    }>;
  };
}

function mapPeriodToLbRange(period?: TimeframeOption['lastfmPeriod']): string {
  switch (period) {
    case '3month':
      return 'quarter';
    case '6month':
      return 'half_yearly';
    case '12month':
      return 'year';
    case 'overall':
    default:
      return 'all_time';
  }
}

function mapLbYimGenres(raw?: LbYimData['top_genres']): GenreItem[] {
  if (!raw || !raw.length) return [];
  const merged = new Map<string, number>();
  for (const g of raw) {
    const norm = normalizeGenreName(g.genre);
    if (!norm) continue;
    merged.set(norm, (merged.get(norm) ?? 0) + (g.genre_count || 1));
  }
  const sorted = Array.from(merged.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  if (sorted.length < 2) return [];
  const total = sorted.reduce((s, [, w]) => s + w, 0) || 1;
  return sorted.map(([name, weight], idx) => ({
    name,
    weight,
    percentage: Math.max(4, Math.round((weight / total) * 100)),
    color: getGenreColor(name, idx),
  }));
}

export async function fetchListenBrainzWrapped(options: {
  username: string;
  timeframe: TimeframeOption;
  onProgress: (p: LoadProgress) => void;
  shouldStopEarly: () => boolean;
}): Promise<WrappedData> {
  const { username, timeframe, onProgress, shouldStopEarly } = options;
  const cleanUser = username.trim();
  const encodedUser = encodeURIComponent(cleanUser);

  onProgress({
    stage: 'Connecting to ListenBrainz',
    detail: `Checking profile @${cleanUser}...`,
    percent: 8,
  });

  // 1. Verify user exists & get lifetime listen count
  const countResp = await lbFetch<{ payload?: { count?: number } }>(
    `/user/${encodedUser}/listen-count`,
    false
  );
  if (!countResp?.payload || typeof countResp.payload.count !== 'number') {
    throw new Error(
      `ListenBrainz user "${cleanUser}" was not found. Double-check the username spelling.`
    );
  }

  const lifetimeCount = countResp.payload.count;
  if (lifetimeCount === 0) {
    throw new Error(`ListenBrainz user @${cleanUser} has no recorded listens yet.`);
  }

  const userProfile: UserProfile = {
    username: cleanUser,
    totalLifetimeScrobbles: lifetimeCount,
    url: `https://listenbrainz.org/user/${encodedUser}/`,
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
  let nativeGenres: GenreItem[] | undefined;
  let exactTotalSeconds: number | undefined;

  if (timeframe.kind === 'year' && timeframe.year) {
    // First try ListenBrainz precomputed Year in Music endpoint!
    onProgress({
      stage: `Checking ${timeframe.year} Year in Music`,
      detail: 'Looking up precomputed ListenBrainz yearly stats...',
      percent: 16,
    });

    const yimResp = await lbFetch<{ payload?: { data?: LbYimData } }>(
      `/stats/user/${encodedUser}/year-in-music/${timeframe.year}`
    );
    const yim = yimResp?.payload?.data;

    if (yim && yim.top_artists?.length && (yim.total_listen_count ?? 0) > 0) {
      totalScrobbles = yim.total_listen_count ?? 0;
      exactTotalSeconds =
        yim.total_listening_time && yim.total_listening_time > 0
          ? Math.round(yim.total_listening_time)
          : undefined;
      uniqueArtists = yim.total_artists_count ?? yim.top_artists.length;
      uniqueTracks = yim.total_recordings_count ?? yim.top_recordings?.length ?? 0;
      uniqueAlbums = yim.total_release_groups_count ?? yim.top_release_groups?.length ?? 0;

      const denom = totalScrobbles || 1;
      topArtists = yim.top_artists.slice(0, 10).map((a) => ({
        name: a.artist_name,
        playcount: a.listen_count,
        mbid: a.artist_mbid || undefined,
        sharePercent: Math.max(1, Math.round((a.listen_count / denom) * 100)),
      }));

      topTracks = (yim.top_recordings ?? []).slice(0, 10).map((t) => ({
        name: t.track_name,
        artist: t.artist_name,
        album: t.release_name || undefined,
        playcount: t.listen_count,
        imageUrl: coverArtArchiveUrl(t.caa_release_mbid || t.release_mbid),
      }));

      topAlbums = (yim.top_release_groups ?? []).slice(0, 8).map((al) => ({
        name: al.release_group_name,
        artist: al.artist_name,
        playcount: al.listen_count,
        imageUrl: coverArtArchiveUrl(al.caa_release_mbid),
      }));

      for (const artist of topArtists) {
        const match = topTracks.find(
          (t) => t.artist.toLowerCase() === artist.name.toLowerCase()
        );
        if (match) artist.topTrackName = match.name;
      }

      const parsedYimGenres = mapLbYimGenres(yim.top_genres);
      if (parsedYimGenres.length >= 2) {
        nativeGenres = parsedYimGenres;
      }

      // Fetch listens within the year for 24-hour clock & streaks (up to 5,000 listens)
      rawScrobbles = await fetchListenBrainzHistory(
        cleanUser,
        bounds,
        5,
        onProgress,
        shouldStopEarly
      );
    } else {
      // Fallback: paginate listens within the selected calendar year (up to 10,000 listens)
      rawScrobbles = await fetchListenBrainzHistory(
        cleanUser,
        bounds,
        10,
        onProgress,
        shouldStopEarly
      );

      if (!rawScrobbles.length) {
        throw new Error(
          `No listens found for @${cleanUser} on ListenBrainz in ${timeframe.shortLabel}. Try another year or "All Time".`
        );
      }

      const agg = aggregateScrobblesToCharts(rawScrobbles);
      topArtists = agg.topArtists;
      topTracks = agg.topTracks;
      topAlbums = agg.topAlbums;
      uniqueArtists = agg.uniqueArtists;
      uniqueTracks = agg.uniqueTracks;
      uniqueAlbums = agg.uniqueAlbums;
      totalScrobbles = agg.totalScrobbles;
      exactTotalSeconds = agg.exactTotalSeconds;
    }
  } else {
    // Rolling / All-time preset mode: query ListenBrainz Spark stats in parallel
    const range = mapPeriodToLbRange(timeframe.lastfmPeriod);
    onProgress({
      stage: 'Fetching ListenBrainz charts',
      detail: 'Pulling Top Artists, Recordings & Releases...',
      percent: 18,
    });

    const [artistsResp, recordingsResp, releasesResp] = await Promise.all([
      lbFetch<LbStatsArtistsResp>(`/stats/user/${encodedUser}/artists?range=${range}&count=15`),
      lbFetch<LbStatsRecordingsResp>(
        `/stats/user/${encodedUser}/recordings?range=${range}&count=15`
      ),
      lbFetch<LbStatsReleasesResp>(`/stats/user/${encodedUser}/releases?range=${range}&count=10`),
    ]);

    const lbArtists = artistsResp?.payload?.artists ?? [];
    const lbRecordings = recordingsResp?.payload?.recordings ?? [];
    const lbReleases = releasesResp?.payload?.releases ?? [];

    // Fetch recent listens inside range for 24-hour clock & streaks
    rawScrobbles = await fetchListenBrainzHistory(
      cleanUser,
      bounds,
      lbArtists.length ? 4 : 8,
      onProgress,
      shouldStopEarly
    );

    if (!lbArtists.length && !lbRecordings.length) {
      if (!rawScrobbles.length) {
        throw new Error(
          `No listening data found for @${cleanUser} on ListenBrainz in "${timeframe.label}". Try "All Time" or another timeframe.`
        );
      }
      const agg = aggregateScrobblesToCharts(rawScrobbles);
      topArtists = agg.topArtists;
      topTracks = agg.topTracks;
      topAlbums = agg.topAlbums;
      uniqueArtists = agg.uniqueArtists;
      uniqueTracks = agg.uniqueTracks;
      uniqueAlbums = agg.uniqueAlbums;
      totalScrobbles = agg.totalScrobbles;
      exactTotalSeconds = agg.exactTotalSeconds;
    } else {
      uniqueArtists = artistsResp?.payload?.total_artist_count ?? lbArtists.length;
      uniqueTracks = recordingsResp?.payload?.total_recording_count ?? lbRecordings.length;
      uniqueAlbums = releasesResp?.payload?.total_release_count ?? lbReleases.length;

      const sumTopArtists = lbArtists.reduce((s, a) => s + a.listen_count, 0);
      totalScrobbles =
        range === 'all_time'
          ? Math.max(lifetimeCount, rawScrobbles.length, sumTopArtists)
          : Math.max(rawScrobbles.length, sumTopArtists);

      const denom = totalScrobbles || 1;
      topArtists = lbArtists.slice(0, 10).map((a) => ({
        name: a.artist_name,
        playcount: a.listen_count,
        mbid: a.artist_mbid || undefined,
        sharePercent: Math.max(1, Math.round((a.listen_count / denom) * 100)),
      }));

      topTracks = lbRecordings.slice(0, 10).map((t) => ({
        name: t.track_name,
        artist: t.artist_name,
        album: t.release_name || undefined,
        playcount: t.listen_count,
        imageUrl: coverArtArchiveUrl(t.caa_release_mbid || t.release_mbid),
      }));

      topAlbums = lbReleases.slice(0, 8).map((al) => ({
        name: al.release_name,
        artist: al.artist_name,
        playcount: al.listen_count,
        imageUrl: coverArtArchiveUrl(al.caa_release_mbid || al.release_mbid),
      }));

      for (const artist of topArtists) {
        const match = topTracks.find(
          (t) => t.artist.toLowerCase() === artist.name.toLowerCase()
        );
        if (match) artist.topTrackName = match.name;
      }
    }
  }

  return finalizeWrappedData({
    service: 'listenbrainz',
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
    nativeGenres,
    exactTotalSeconds,
    onProgress,
  });
}
