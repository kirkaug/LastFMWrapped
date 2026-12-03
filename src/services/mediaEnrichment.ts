/**
 * Enriches Last.fm artists, tracks, and albums with real high-resolution artwork
 * and 30-second audio previews using the public iTunes Search API.
 * Uses direct fetch with seamless JSONP fallback so it works on any static host without CORS issues.
 */

interface ITunesResult {
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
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
): Promise<{ imageUrl?: string; previewUrl?: string; durationSec?: number }> {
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
  };
}

export async function enrichArtistMedia(
  artist: string
): Promise<{ imageUrl?: string; previewUrl?: string; previewTrackName?: string }> {
  const results = await queryITunes(artist, 'song', 6);
  if (!results.length) return {};

  const matched = results.find((r) => looseMatch(r.artistName, artist)) ?? results[0];
  return {
    imageUrl: upgradeArtwork(matched.artworkUrl100),
    previewUrl: matched.previewUrl,
    previewTrackName: matched.trackName,
  };
}

export async function enrichAlbumMedia(
  artist: string,
  album: string
): Promise<{ imageUrl?: string }> {
  const results = await queryITunes(`${artist} ${album}`, 'album', 5);
  if (!results.length) return {};

  const matched =
    results.find((r) => looseMatch(r.artistName, artist) && looseMatch(r.collectionName, album)) ??
    results.find((r) => looseMatch(r.artistName, artist)) ??
    results[0];

  return {
    imageUrl: upgradeArtwork(matched.artworkUrl100),
  };
}

export function isValidLastFmImage(url?: string): boolean {
  if (!url) return false;
  // Last.fm placeholder gray star hash
  if (url.includes('2a96cbd8b46e442fc41c2b86b821562f')) return false;
  return url.startsWith('http');
}
