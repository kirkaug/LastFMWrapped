/**
 * Enriches artists, tracks, and albums with real high-resolution artwork,
 * 30-second audio previews, and genre metadata using the public iTunes Search API
 * (with seamless JSONP fallback) plus MusicBrainz artist genre lookups.
 */

import type { ArtistItem, GenreItem } from '../types/wrapped';
import { getGenreColor, normalizeGenreName } from './analytics';

interface ITunesResult {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
}

interface ITunesResponse {
  resultCount: number;
  results: ITunesResult[];
}

const searchCache = new Map<string, ITunesResult[]>();

function upgradeArtwork(url?: string): string | undefined {
  if (!url) return undefined;
  return url.replace(/\/\d+x\d+bb\./, '/600x600bb.');
}

function fetchITunesJsonp(url: string): Promise<ITunesResponse> {
  return new Promise((resolve, reject) => {
    const callbackName = `__itunesCb_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const script = document.createElement('script');
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error('iTunes JSONP timeout'));
    }, 6500);

    const cleanup = () => {
      window.clearTimeout(timeout);
      delete (window as unknown as Record<string, unknown>)[callbackName];
      script.remove();
    };

    (window as unknown as Record<string, unknown>)[callbackName] = (data: ITunesResponse) => {
      cleanup();
      resolve(data);
    };

    script.src = `${url}&callback=${callbackName}`;
    script.async = true;
    script.onerror = () => {
      cleanup();
      reject(new Error('iTunes JSONP network error'));
    };
    document.head.appendChild(script);
  });
}

async function queryITunes(term: string, entity: 'song' | 'album', limit = 5): Promise<ITunesResult[]> {
  const key = `${entity}:${term.toLowerCase()}`;
  const cached = searchCache.get(key);
  if (cached) return cached;

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    term
  )}&media=music&entity=${entity}&limit=${limit}`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP error');
    const data = (await res.json()) as ITunesResponse;
    const results = data.results ?? [];
    searchCache.set(key, results);
    return results;
  } catch {
    try {
      const data = await fetchITunesJsonp(url);
      const results = data.results ?? [];
      searchCache.set(key, results);
      return results;
    } catch {
      return [];
    }
  }
}

function looseMatch(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const na = a.toLowerCase().replace(/[^a-z0-9]/g, '');
  const nb = b.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!na || !nb) return false;
  return na.includes(nb) || nb.includes(na);
}

export async function enrichTrackMedia(
  artist: string,
  track: string
): Promise<{ imageUrl?: string; previewUrl?: string; durationSec?: number; genre?: string }> {
  const results = await queryITunes(`${artist} ${track}`, 'song', 6);
  if (!results.length) return {};

  const best =
    results.find((r) => looseMatch(r.artistName, artist) && looseMatch(r.trackName, track)) ??
    results.find((r) => looseMatch(r.artistName, artist)) ??
    results[0];

  return {
    imageUrl: upgradeArtwork(best.artworkUrl100),
    previewUrl: best.previewUrl,
    durationSec: best.trackTimeMillis ? Math.round(best.trackTimeMillis / 1000) : undefined,
    genre: best.primaryGenreName,
  };
}

export async function enrichArtistMedia(
  artist: string
): Promise<{ imageUrl?: string; previewUrl?: string; previewTrackName?: string; genre?: string }> {
  const results = await queryITunes(artist, 'song', 6);
  if (!results.length) return {};

  const matched = results.find((r) => looseMatch(r.artistName, artist)) ?? results[0];
  return {
    imageUrl: upgradeArtwork(matched.artworkUrl100),
    previewUrl: matched.previewUrl,
    previewTrackName: matched.trackName,
    genre: matched.primaryGenreName,
  };
}

export async function enrichAlbumMedia(
  artist: string,
  album: string
): Promise<{ imageUrl?: string; genre?: string }> {
  const results = await queryITunes(`${artist} ${album}`, 'album', 5);
  if (!results.length) return {};

  const matched =
    results.find((r) => looseMatch(r.artistName, artist) && looseMatch(r.collectionName, album)) ??
    results.find((r) => looseMatch(r.artistName, artist)) ??
    results[0];

  return {
    imageUrl: upgradeArtwork(matched.artworkUrl100),
    genre: matched.primaryGenreName,
  };
}

export function isValidLastFmImage(url?: string): boolean {
  if (!url) return false;
  // Last.fm placeholder gray star hash
  if (url.includes('2a96cbd8b46e442fc41c2b86b821562f')) return false;
  return url.startsWith('http');
}

export function coverArtArchiveUrl(releaseMbid?: string): string | undefined {
  if (!releaseMbid) return undefined;
  return `https://coverartarchive.org/release/${releaseMbid}/front-500`;
}

/**
 * Fetches genres for artists via MusicBrainz (when MBIDs are available)
 * and iTunes Search `primaryGenreName` (works for any service, no API key needed).
 */
export async function fetchFallbackGenres(
  artists: ArtistItem[],
  collectedITunesGenres?: Map<string, number>
): Promise<GenreItem[]> {
  const tagWeights = new Map<string, number>();

  const addGenreWeight = (rawName: string | undefined, weight: number) => {
    if (!rawName) return;
    const normalized = normalizeGenreName(rawName);
    if (!normalized) return;
    tagWeights.set(normalized, (tagWeights.get(normalized) ?? 0) + weight);
  };

  // 1. Seed with any iTunes genres already gathered during media enrichment
  if (collectedITunesGenres) {
    for (const [raw, w] of collectedITunesGenres.entries()) {
      addGenreWeight(raw, w);
    }
  }

  // 2. If artists have MusicBrainz IDs (e.g. ListenBrainz / Libre.fm), query MusicBrainz genres
  const mbArtists = artists.filter((a) => a.mbid).slice(0, 4);
  for (const artist of mbArtists) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3200);
      const res = await fetch(
        `https://musicbrainz.org/ws/2/artist/${encodeURIComponent(artist.mbid!)}?inc=genres+tags&fmt=json`,
        {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        }
      );
      window.clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as {
          genres?: Array<{ name: string; count?: number }>;
          tags?: Array<{ name: string; count?: number }>;
        };
        const list = (data.genres?.length ? data.genres : data.tags) ?? [];
        const sortedTags = [...list].sort((a, b) => (b.count ?? 1) - (a.count ?? 1)).slice(0, 4);
        const artistWeight = Math.max(1, artist.playcount);
        for (const t of sortedTags) {
          addGenreWeight(t.name, Math.max(1, t.count ?? 1) * artistWeight * 0.2);
        }
      }
    } catch {
      // ignore timeout/rate-limit errors gracefully
    }
    // Polite spacing for MusicBrainz 1 req/sec guideline
    if (mbArtists.length > 1) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  // 3. Query iTunes primaryGenreName for any remaining top artists if we still have few genres
  if (tagWeights.size < 3) {
    const sample = artists.slice(0, 8);
    const results = await Promise.allSettled(
      sample.map((artist) => enrichArtistMedia(artist.name))
    );
    results.forEach((res, idx) => {
      if (res.status !== 'fulfilled') return;
      if (res.value.genre) {
        addGenreWeight(res.value.genre, Math.max(1, sample[idx].playcount));
      }
    });
  }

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
