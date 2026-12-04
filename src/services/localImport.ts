import type {
  LoadProgress,
  RawScrobble,
  TimeframeOption,
  UserProfile,
  WrappedData,
} from '../types/wrapped';
import {
  aggregateScrobblesToCharts,
  finalizeWrappedData,
  getDateBoundsForTimeframe,
} from './wrappedPipeline';

/**
 * RFC-4180 compliant CSV line parser (handles quoted commas and escaped quotes).
 */
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
}

function parseTimestampToUnixSec(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    // Handle milliseconds vs seconds
    return val > 1e11 ? Math.floor(val / 1000) : Math.floor(val);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return 0;
    if (/^\d{9,13}$/.test(trimmed)) {
      const n = Number(trimmed);
      return n > 1e11 ? Math.floor(n / 1000) : Math.floor(n);
    }
    // Spotify Account Data format "2024-06-14 21:32" -> treat as UTC/local safely
    const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed)
      ? trimmed.replace(' ', 'T')
      : trimmed;
    const ms = Date.parse(normalized);
    if (!Number.isNaN(ms)) {
      return Math.floor(ms / 1000);
    }
  }
  return 0;
}

function parseJsonRecord(obj: Record<string, unknown>): RawScrobble | null {
  // 1. Spotify Extended Streaming History (`Streaming_History_Audio_*.json`)
  if ('master_metadata_track_name' in obj || 'ms_played' in obj) {
    const track =
      typeof obj.master_metadata_track_name === 'string'
        ? obj.master_metadata_track_name.trim()
        : '';
    const artist =
      typeof obj.master_metadata_album_artist_name === 'string'
        ? obj.master_metadata_album_artist_name.trim()
        : '';
    const album =
      typeof obj.master_metadata_album_album_name === 'string'
        ? obj.master_metadata_album_album_name.trim()
        : '';
    const msPlayed = Number(obj.ms_played ?? 0);
    // Skip podcasts/null tracks and micro-skips under 15 seconds
    if (!track || !artist || (msPlayed > 0 && msPlayed < 15000)) return null;
    const ts = parseTimestampToUnixSec(obj.ts);
    return {
      track,
      artist,
      album,
      timestamp: ts,
      durationSec: msPlayed >= 15000 ? Math.round(msPlayed / 1000) : undefined,
    };
  }

  // 2. Spotify Account Data (`StreamingHistory_music_*.json`)
  if ('trackName' in obj && 'artistName' in obj) {
    const track = String(obj.trackName ?? '').trim();
    const artist = String(obj.artistName ?? '').trim();
    const msPlayed = Number(obj.msPlayed ?? 0);
    if (!track || !artist || (msPlayed > 0 && msPlayed < 15000)) return null;
    const ts = parseTimestampToUnixSec(obj.endTime);
    return {
      track,
      artist,
      album: '',
      timestamp: ts,
      durationSec: msPlayed >= 15000 ? Math.round(msPlayed / 1000) : undefined,
    };
  }

  // 3. ListenBrainz export record (`listened_at` + `track_metadata`)
  if ('track_metadata' in obj && typeof obj.track_metadata === 'object' && obj.track_metadata) {
    const meta = obj.track_metadata as Record<string, unknown>;
    const track = String(meta.track_name ?? '').trim();
    const artist = String(meta.artist_name ?? '').trim();
    const album = String(meta.release_name ?? '').trim();
    if (!track || !artist) return null;
    const ts = parseTimestampToUnixSec(obj.listened_at);
    const add = meta.additional_info as Record<string, unknown> | undefined;
    const durMs = Number(add?.duration_ms ?? 0);
    const durSec = durMs > 10000 ? Math.round(durMs / 1000) : Number(add?.duration ?? 0) || undefined;
    return {
      track,
      artist,
      album,
      timestamp: ts,
      durationSec: durSec,
    };
  }

  // 4. Generic JSON object ({ artist, track|name|song, album?, timestamp|uts|date|played_at })
  const rawArtist = obj.artist;
  const artist =
    typeof rawArtist === 'string'
      ? rawArtist.trim()
      : typeof rawArtist === 'object' && rawArtist !== null
        ? String(
            (rawArtist as Record<string, unknown>)['#text'] ??
              (rawArtist as Record<string, unknown>).name ??
              ''
          ).trim()
        : '';

  const track = String(obj.track ?? obj.track_name ?? obj.name ?? obj.song ?? '').trim();
  const rawAlbum = obj.album;
  const album =
    typeof rawAlbum === 'string'
      ? rawAlbum.trim()
      : typeof rawAlbum === 'object' && rawAlbum !== null
        ? String(
            (rawAlbum as Record<string, unknown>)['#text'] ??
              (rawAlbum as Record<string, unknown>).name ??
              ''
          ).trim()
        : '';

  if (!track || !artist) return null;

  const rawDate = obj.date;
  const tsCandidate =
    obj.timestamp ??
    obj.uts ??
    obj.listened_at ??
    obj.played_at ??
    obj.ts ??
    (typeof rawDate === 'object' && rawDate !== null
      ? (rawDate as Record<string, unknown>).uts ?? (rawDate as Record<string, unknown>)['#text']
      : rawDate);

  return {
    track,
    artist,
    album,
    timestamp: parseTimestampToUnixSec(tsCandidate),
  };
}

function parseJsonOrJsonl(text: string): { scrobbles: RawScrobble[]; format: string } {
  const trimmed = text.trim();
  if (!trimmed) return { scrobbles: [], format: 'Empty' };

  // Try standard JSON first
  try {
    const parsed: unknown = JSON.parse(trimmed);
    let items: unknown[] = [];
    let format = 'JSON';

    if (Array.isArray(parsed)) {
      items = parsed;
      const sample = items[0] as Record<string, unknown> | undefined;
      if (sample && 'master_metadata_track_name' in sample) {
        format = 'Spotify Extended History';
      } else if (sample && 'trackName' in sample && 'endTime' in sample) {
        format = 'Spotify Streaming History';
      } else if (sample && 'track_metadata' in sample) {
        format = 'ListenBrainz Export';
      }
    } else if (typeof parsed === 'object' && parsed !== null) {
      const root = parsed as Record<string, unknown>;
      if (
        root.payload &&
        typeof root.payload === 'object' &&
        Array.isArray((root.payload as Record<string, unknown>).listens)
      ) {
        items = (root.payload as Record<string, unknown>).listens as unknown[];
        format = 'ListenBrainz Export';
      } else if (Array.isArray(root.listens)) {
        items = root.listens;
        format = 'ListenBrainz Export';
      } else if (
        root.recenttracks &&
        typeof root.recenttracks === 'object' &&
        Array.isArray((root.recenttracks as Record<string, unknown>).track)
      ) {
        items = (root.recenttracks as Record<string, unknown>).track as unknown[];
        format = 'Last.fm JSON Export';
      } else if (Array.isArray(root.tracks)) {
        items = root.tracks;
      } else if (Array.isArray(root.scrobbles)) {
        items = root.scrobbles;
      } else {
        // Single-line JSONL file or single record JSON object
        items = [root];
        if ('track_metadata' in root) {
          format = 'ListenBrainz JSONL';
        }
      }
    }

    const scrobbles: RawScrobble[] = [];
    for (const item of items) {
      if (typeof item === 'object' && item !== null) {
        const rec = parseJsonRecord(item as Record<string, unknown>);
        if (rec) scrobbles.push(rec);
      }
    }
    return { scrobbles, format };
  } catch {
    // Fallback: JSON Lines (JSONL), e.g., ListenBrainz bulk export
    const lines = trimmed.split(/\r?\n/);
    const scrobbles: RawScrobble[] = [];
    for (const line of lines) {
      const l = line.trim();
      if (!l || !l.startsWith('{')) continue;
      try {
        const obj = JSON.parse(l) as Record<string, unknown>;
        const rec = parseJsonRecord(obj);
        if (rec) scrobbles.push(rec);
      } catch {
        // skip malformed line
      }
    }
    return { scrobbles, format: 'ListenBrainz JSONL' };
  }
}

function parseCsvText(text: string): { scrobbles: RawScrobble[]; format: string } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (!lines.length) return { scrobbles: [], format: 'CSV' };

  const firstCols = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
  const looksLikeHeader =
    firstCols.some((c) => ['artist', 'artist_name', 'artist name'].includes(c)) &&
    firstCols.some((c) => ['track', 'track_name', 'track name', 'song', 'name'].includes(c));

  let artistIdx = 0;
  let albumIdx = 1;
  let trackIdx = 2;
  let dateIdx = 3;
  let startRow = 0;

  if (looksLikeHeader) {
    startRow = 1;
    artistIdx = firstCols.findIndex((c) =>
      ['artist', 'artist_name', 'artist name', 'artistname'].includes(c)
    );
    trackIdx = firstCols.findIndex((c) =>
      ['track', 'track_name', 'track name', 'trackname', 'song', 'name'].includes(c)
    );
    albumIdx = firstCols.findIndex((c) =>
      ['album', 'album_name', 'album name', 'release', 'release_name'].includes(c)
    );
    dateIdx = firstCols.findIndex((c) =>
      ['uts', 'timestamp', 'date', 'date_utc', 'played_at', 'listened_at', 'time', 'utc_time'].includes(
        c
      )
    );
  }

  const scrobbles: RawScrobble[] = [];
  for (let i = startRow; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const artist = artistIdx >= 0 ? (cols[artistIdx] ?? '').trim() : '';
    const track = trackIdx >= 0 ? (cols[trackIdx] ?? '').trim() : '';
    const album = albumIdx >= 0 ? (cols[albumIdx] ?? '').trim() : '';
    const rawDate = dateIdx >= 0 ? cols[dateIdx] : '';

    if (!artist || !track) continue;

    scrobbles.push({
      artist,
      track,
      album,
      timestamp: parseTimestampToUnixSec(rawDate),
    });
  }

  return { scrobbles, format: 'CSV Export' };
}

export async function fetchLocalImportWrapped(options: {
  files: File[];
  displayName?: string;
  timeframe: TimeframeOption;
  onProgress: (p: LoadProgress) => void;
}): Promise<WrappedData> {
  const { files, displayName, timeframe, onProgress } = options;

  if (!files.length) {
    throw new Error('Please choose one or more listening history files (JSON, JSONL, or CSV).');
  }

  onProgress({
    stage: 'Reading local history files',
    detail: `Parsing ${files.length} file${files.length > 1 ? 's' : ''} locally in your browser...`,
    percent: 15,
  });

  const allScrobbles: RawScrobble[] = [];
  const detectedFormats = new Set<string>();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress({
      stage: 'Parsing listening history',
      detail: `Reading ${file.name} (${i + 1}/${files.length})...`,
      percent: 18 + Math.round((i / files.length) * 38),
    });

    const text = await file.text();
    const lowerName = file.name.toLowerCase();
    const looksJson =
      lowerName.endsWith('.json') ||
      lowerName.endsWith('.jsonl') ||
      text.trimStart().startsWith('[') ||
      text.trimStart().startsWith('{');

    const parsed = looksJson ? parseJsonOrJsonl(text) : parseCsvText(text);
    if (parsed.scrobbles.length > 0) {
      detectedFormats.add(parsed.format);
      allScrobbles.push(...parsed.scrobbles);
    }
  }

  if (!allScrobbles.length) {
    throw new Error(
      'Could not find any valid listening entries in the selected file(s). Supported formats: Spotify Extended Streaming History JSON, Spotify Account Data JSON, ListenBrainz JSON/JSONL, and Last.fm CSV.'
    );
  }

  onProgress({
    stage: 'Filtering timeframe & aggregating',
    detail: `Analyzing ${allScrobbles.length.toLocaleString()} imported plays...`,
    percent: 62,
  });

  const bounds = getDateBoundsForTimeframe(timeframe);
  let filtered = allScrobbles;

  if (bounds.from || bounds.to) {
    filtered = allScrobbles.filter((s) => {
      if (!s.timestamp) return false;
      if (bounds.from && s.timestamp < bounds.from) return false;
      if (bounds.to && s.timestamp > bounds.to) return false;
      return true;
    });

    if (!filtered.length) {
      const years = Array.from(
        new Set(
          allScrobbles
            .filter((s) => s.timestamp > 0)
            .map((s) => new Date(s.timestamp * 1000).getFullYear())
        )
      ).sort((a, b) => a - b);

      const yearHint = years.length
        ? ` Found data from ${years.join(', ')}. Try selecting one of those years or "ALL".`
        : ' Try selecting "ALL" to include all entries.';

      throw new Error(
        `No plays matched "${timeframe.label}" across ${allScrobbles.length.toLocaleString()} imported entries.${yearHint}`
      );
    }
  }

  const agg = aggregateScrobblesToCharts(filtered);

  const defaultName =
    files[0].name
      .replace(/\.(json|jsonl|csv|txt)$/i, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 24) || 'listener';

  const cleanDisplayName = displayName?.trim().replace(/^@/, '') || defaultName;
  const formatSummary = Array.from(detectedFormats)[0] ?? 'Local Import';

  const userProfile: UserProfile = {
    username: cleanDisplayName,
    totalLifetimeScrobbles: allScrobbles.length,
  };

  return finalizeWrappedData({
    service: 'local',
    serviceLabelOverride: formatSummary.startsWith('Spotify') ? 'Spotify Import' : 'Local Import',
    timeframe,
    user: userProfile,
    totalScrobbles: agg.totalScrobbles,
    uniqueArtists: agg.uniqueArtists,
    uniqueTracks: agg.uniqueTracks,
    uniqueAlbums: agg.uniqueAlbums,
    topArtists: agg.topArtists,
    topTracks: agg.topTracks,
    topAlbums: agg.topAlbums,
    rawScrobbles: filtered,
    exactTotalSeconds: agg.exactTotalSeconds,
    onProgress,
  });
}
