import {
  getServiceProviderMeta,
  type AlbumItem,
  type ArtistItem,
  type GenreItem,
  type LoadProgress,
  type RawScrobble,
  type ServiceProviderId,
  type TimeframeOption,
  type TrackItem,
  type UserProfile,
  type WrappedData,
} from '../types/wrapped';
import { computeAudioAura, computePersonality, computeTimeAnalytics } from './analytics';
import {
  enrichAlbumMedia,
  enrichArtistMedia,
  enrichTrackMedia,
  fetchFallbackGenres,
} from './mediaEnrichment';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function getDateBoundsForTimeframe(tf: TimeframeOption): { from?: number; to?: number } {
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

export interface AggregatedCharts {
  topArtists: ArtistItem[];
  topTracks: TrackItem[];
  topAlbums: AlbumItem[];
  uniqueArtists: number;
  uniqueTracks: number;
  uniqueAlbums: number;
  totalScrobbles: number;
  exactTotalSeconds?: number;
}

/**
 * Aggregates raw listening history into Top Artists, Top Tracks, Top Albums,
 * and unique counts. Optionally scales playcounts proportionally if the history
 * was sampled from a larger known total.
 */
export function aggregateScrobblesToCharts(
  scrobbles: RawScrobble[],
  knownTotalInRange?: number
): AggregatedCharts {
  const totalScrobbles = Math.max(knownTotalInRange ?? 0, scrobbles.length);

  const artistMap = new Map<
    string,
    { displayName: string; count: number; mbid?: string; topTrackMap: Map<string, number> }
  >();
  const trackMap = new Map<
    string,
    {
      name: string;
      artist: string;
      album: string;
      count: number;
      imageUrl?: string;
      durationSum: number;
      durationCount: number;
      months: number[];
    }
  >();
  const albumMap = new Map<
    string,
    { name: string; artist: string; count: number; imageUrl?: string }
  >();

  let exactDurationSum = 0;
  let exactDurationCount = 0;

  for (const s of scrobbles) {
    // Artist (case-insensitive dedup, preserving first seen casing)
    const aKey = s.artist.toLowerCase();
    let a = artistMap.get(aKey);
    if (!a) {
      a = { displayName: s.artist, count: 0, mbid: s.artistMbid, topTrackMap: new Map() };
      artistMap.set(aKey, a);
    }
    a.count++;
    if (!a.mbid && s.artistMbid) a.mbid = s.artistMbid;
    a.topTrackMap.set(s.track, (a.topTrackMap.get(s.track) ?? 0) + 1);

    // Track
    const tKey = `${aKey}|||${s.track.toLowerCase()}`;
    let t = trackMap.get(tKey);
    if (!t) {
      t = {
        name: s.track,
        artist: s.artist,
        album: s.album,
        count: 0,
        imageUrl: s.imageUrl,
        durationSum: 0,
        durationCount: 0,
        months: new Array(12).fill(0),
      };
      trackMap.set(tKey, t);
    }
    t.count++;
    if (!t.imageUrl && s.imageUrl) t.imageUrl = s.imageUrl;
    if (!t.album && s.album) t.album = s.album;
    if (s.durationSec && s.durationSec > 0) {
      t.durationSum += s.durationSec;
      t.durationCount++;
      exactDurationSum += s.durationSec;
      exactDurationCount++;
    }
    if (s.timestamp > 0) {
      const m = new Date(s.timestamp * 1000).getMonth();
      t.months[m]++;
    }

    // Album
    if (s.album) {
      const alKey = `${aKey}|||${s.album.toLowerCase()}`;
      let al = albumMap.get(alKey);
      if (!al) {
        al = { name: s.album, artist: s.artist, count: 0, imageUrl: s.imageUrl };
        albumMap.set(alKey, al);
      }
      al.count++;
      if (!al.imageUrl && s.imageUrl) al.imageUrl = s.imageUrl;
    }
  }

  const sampleTotal = scrobbles.length || 1;
  const scaleFactor = totalScrobbles > sampleTotal ? totalScrobbles / sampleTotal : 1;

  const topArtists: ArtistItem[] = Array.from(artistMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .map((info) => {
      const bestTrack = Array.from(info.topTrackMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
      return {
        name: info.displayName,
        playcount: Math.round(info.count * scaleFactor),
        mbid: info.mbid,
        topTrackName: bestTrack,
        sharePercent: Math.max(1, Math.round((info.count / sampleTotal) * 100)),
      };
    });

  const topTracks: TrackItem[] = Array.from(trackMap.values())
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
        durationSec:
          t.durationCount > 0 ? Math.round(t.durationSum / t.durationCount) : undefined,
        imageUrl: t.imageUrl,
        peakMonth: t.months[bestM] > 0 ? MONTH_NAMES[bestM] : undefined,
      };
    });

  const topAlbums: AlbumItem[] = Array.from(albumMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
    .map((al) => ({
      name: al.name,
      artist: al.artist,
      playcount: Math.round(al.count * scaleFactor),
      imageUrl: al.imageUrl,
    }));

  // Only treat exactTotalSeconds as authoritative if >80% of plays had real duration data
  const exactTotalSeconds =
    exactDurationCount >= scrobbles.length * 0.8 && exactDurationSum > 0
      ? Math.round(exactDurationSum * scaleFactor)
      : undefined;

  return {
    topArtists,
    topTracks,
    topAlbums,
    uniqueArtists: artistMap.size,
    uniqueTracks: trackMap.size,
    uniqueAlbums: albumMap.size,
    totalScrobbles,
    exactTotalSeconds,
  };
}

export interface FinalizeWrappedInput {
  service: ServiceProviderId;
  serviceLabelOverride?: string;
  genreSourceLabelOverride?: string;
  timeframe: TimeframeOption;
  user: UserProfile;
  totalScrobbles: number;
  uniqueArtists: number;
  uniqueTracks: number;
  uniqueAlbums: number;
  topArtists: ArtistItem[];
  topTracks: TrackItem[];
  topAlbums: AlbumItem[];
  rawScrobbles: RawScrobble[];
  /** Optional pre-fetched genres from native service (e.g. Last.fm tags or ListenBrainz YIM) */
  nativeGenres?: GenreItem[];
  /** Optional exact total listening time in seconds (e.g. Spotify ms_played or ListenBrainz YIM) */
  exactTotalSeconds?: number;
  onProgress: (p: LoadProgress) => void;
}

/**
 * Shared finalization pipeline across all services:
 * 1. Enriches top tracks/artists/albums with HD artwork & 30s audio previews via iTunes
 * 2. Resolves genres (using native genres if available, otherwise MusicBrainz + iTunes fallback)
 * 3. Computes listening time, rhythm analytics, Audio Aura, and personality archetype
 */
export async function finalizeWrappedData(input: FinalizeWrappedInput): Promise<WrappedData> {
  const {
    service,
    serviceLabelOverride,
    genreSourceLabelOverride,
    timeframe,
    user,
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
  } = input;

  const meta = getServiceProviderMeta(service);

  // 1. Enrich top tracks, artists, and albums with real artwork & 30s audio previews
  onProgress({
    stage: 'Cueing 30-second audio previews',
    detail: 'Fetching high-res artwork & soundtracks...',
    percent: 78,
  });

  const collectedITunesGenres = new Map<string, number>();

  await Promise.all([
    ...topTracks.slice(0, 6).map(async (track) => {
      const media = await enrichTrackMedia(track.artist, track.name);
      if (media.imageUrl) track.imageUrl = media.imageUrl;
      if (media.previewUrl) track.previewUrl = media.previewUrl;
      if (media.durationSec && !track.durationSec) track.durationSec = media.durationSec;
      if (media.genre) {
        collectedITunesGenres.set(
          media.genre,
          (collectedITunesGenres.get(media.genre) ?? 0) + Math.max(1, track.playcount)
        );
      }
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
      if (media.genre) {
        collectedITunesGenres.set(
          media.genre,
          (collectedITunesGenres.get(media.genre) ?? 0) + Math.max(1, artist.playcount)
        );
      }
      // Fallback if specific track lookup missed
      if (!artist.previewUrl || !artist.imageUrl) {
        const fallback = await enrichArtistMedia(artist.name);
        if (!artist.imageUrl && fallback.imageUrl) artist.imageUrl = fallback.imageUrl;
        if (!artist.previewUrl && fallback.previewUrl) {
          artist.previewUrl = fallback.previewUrl;
          artist.previewTrackName = fallback.previewTrackName;
        }
        if (fallback.genre) {
          collectedITunesGenres.set(
            fallback.genre,
            (collectedITunesGenres.get(fallback.genre) ?? 0) + Math.max(1, artist.playcount) * 0.5
          );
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

  // 2. Resolve top genres (native first, else MusicBrainz + iTunes fallback)
  let topGenres: GenreItem[];
  if (nativeGenres && nativeGenres.length >= 2) {
    topGenres = nativeGenres;
  } else {
    onProgress({
      stage: 'Mapping your Audio Aura',
      detail: 'Analyzing genre DNA across your top artists...',
      percent: 88,
    });
    topGenres = await fetchFallbackGenres(topArtists, collectedITunesGenres);
  }

  // 3. Compute listening time, rhythm, streaks, aura, and personality
  onProgress({
    stage: 'Finalizing your Wrapped story',
    detail: 'Calculating streaks, listening clock & personality...',
    percent: 95,
  });

  let totalMinutes: number;
  if (exactTotalSeconds && exactTotalSeconds > 0) {
    totalMinutes = Math.max(1, Math.round(exactTotalSeconds / 60));
  } else {
    // Weighted average track length from enriched top tracks, falling back to 212s (3m 32s)
    const knownDurations = topTracks
      .map((t) => t.durationSec)
      .filter((d): d is number => typeof d === 'number' && d >= 60 && d <= 600);
    const avgTrackSec = knownDurations.length
      ? knownDurations.reduce((a, b) => a + b, 0) / knownDurations.length
      : 212;
    totalMinutes = Math.max(1, Math.round((totalScrobbles * avgTrackSec) / 60));
  }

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
    service,
    serviceLabel: serviceLabelOverride ?? meta.cardTitle,
    playUnit: meta.unitPlural,
    genreSourceLabel: genreSourceLabelOverride ?? meta.genreSourceLabel,
    timeframe,
    user,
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
