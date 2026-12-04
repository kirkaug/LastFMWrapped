import type {
  LoadProgress,
  ServiceProviderId,
  TimeframeOption,
  WrappedData,
} from '../types/wrapped';
import { fetchAudioScrobblerWrapped } from './audioscrobbler';
import { fetchListenBrainzWrapped } from './listenbrainz';
import { fetchLocalImportWrapped } from './localImport';

export interface WrappedRequest {
  service: ServiceProviderId;
  username: string;
  apiKey?: string;
  customEndpoint?: string;
  files?: File[];
  timeframe: TimeframeOption;
  onProgress: (p: LoadProgress) => void;
  shouldStopEarly: () => boolean;
}

export async function fetchWrappedData(request: WrappedRequest): Promise<WrappedData> {
  switch (request.service) {
    case 'lastfm':
    case 'librefm':
    case 'gnufm':
      return fetchAudioScrobblerWrapped({
        service: request.service,
        username: request.username,
        apiKey: request.apiKey,
        customEndpoint: request.customEndpoint,
        timeframe: request.timeframe,
        onProgress: request.onProgress,
        shouldStopEarly: request.shouldStopEarly,
      });

    case 'listenbrainz':
      return fetchListenBrainzWrapped({
        username: request.username,
        timeframe: request.timeframe,
        onProgress: request.onProgress,
        shouldStopEarly: request.shouldStopEarly,
      });

    case 'local':
      return fetchLocalImportWrapped({
        files: request.files ?? [],
        displayName: request.username,
        timeframe: request.timeframe,
        onProgress: request.onProgress,
      });
  }
}
