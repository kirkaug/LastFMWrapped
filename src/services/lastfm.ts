import type { LoadProgress, TimeframeOption, WrappedData } from '../types/wrapped';
import { fetchAudioScrobblerWrapped } from './audioscrobbler';

/**
 * Convenience wrapper for Last.fm (delegates to the shared AudioScrobbler 2.0 adapter).
 */
export async function fetchLastFmWrapped(options: {
  username: string;
  apiKey: string;
  timeframe: TimeframeOption;
  onProgress: (p: LoadProgress) => void;
  shouldStopEarly: () => boolean;
}): Promise<WrappedData> {
  return fetchAudioScrobblerWrapped({
    service: 'lastfm',
    ...options,
  });
}
