import { useRef, useState } from 'react';
import {
  getServiceProviderMeta,
  TIMEFRAME_OPTIONS,
  type LoadProgress,
  type ServiceProviderId,
  type TimeframeOption,
  type WrappedData,
} from './types/wrapped';
import { fetchWrappedData } from './services/wrappedService';
import { loadDemoWrapped } from './data/demoData';
import { LandingScreen, type StartLivePayload } from './components/LandingScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { WrappedStory } from './components/WrappedStory';

const STORAGE_KEY_SERVICE = 'wrapped_selected_service';
const STORAGE_KEY_API = 'lastfm_wrapped_api_key';
const STORAGE_KEY_GNUF_URL = 'wrapped_gnufm_endpoint';
const STORAGE_KEY_USERS_MAP = 'wrapped_usernames_by_service';
const LEGACY_STORAGE_KEY_USER = 'lastfm_wrapped_username';
const ENV_API_KEY = (import.meta.env.VITE_LASTFM_API_KEY as string | undefined)?.trim() ?? '';

type AppView = 'landing' | 'loading' | 'story';

function loadSavedService(): ServiceProviderId {
  const raw = localStorage.getItem(STORAGE_KEY_SERVICE);
  if (
    raw === 'lastfm' ||
    raw === 'listenbrainz' ||
    raw === 'librefm' ||
    raw === 'gnufm' ||
    raw === 'local'
  ) {
    return raw;
  }
  return 'lastfm';
}

function loadSavedUsernames(): Record<ServiceProviderId, string> {
  const base: Record<ServiceProviderId, string> = {
    lastfm: localStorage.getItem(LEGACY_STORAGE_KEY_USER) ?? '',
    listenbrainz: '',
    librefm: '',
    gnufm: '',
    local: '',
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USERS_MAP);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<ServiceProviderId, string>>;
      return { ...base, ...parsed };
    }
  } catch {
    // ignore invalid json
  }
  return base;
}

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [selectedService, setSelectedService] = useState<ServiceProviderId>(loadSavedService);
  const [selectedTimeframe, setSelectedTimeframe] = useState<TimeframeOption>(
    TIMEFRAME_OPTIONS[0]
  );
  const [savedUsernames, setSavedUsernames] = useState<Record<ServiceProviderId, string>>(
    loadSavedUsernames
  );
  const [savedApiKey, setSavedApiKey] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY_API) ?? ''
  );
  const [savedGnuFmUrl, setSavedGnuFmUrl] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY_GNUF_URL) ?? ''
  );
  const [activeUsername, setActiveUsername] = useState('');
  const [activeService, setActiveService] = useState<ServiceProviderId>('lastfm');
  const [wrappedData, setWrappedData] = useState<WrappedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<LoadProgress>({
    stage: 'Connecting...',
    detail: 'Starting up...',
    percent: 5,
  });

  const stopEarlyRef = useRef(false);

  const handleSelectService = (svc: ServiceProviderId) => {
    setSelectedService(svc);
    localStorage.setItem(STORAGE_KEY_SERVICE, svc);
    setError(null);
  };

  const handleStartLive = async (payload: StartLivePayload) => {
    const { service, username, apiKey, customEndpoint, files, timeframe } = payload;
    const meta = getServiceProviderMeta(service);

    const effectiveKey =
      service === 'lastfm' ? apiKey.trim() || ENV_API_KEY || savedApiKey : apiKey.trim();

    if (service === 'lastfm' && !effectiveKey) {
      setError('Please enter your Last.fm API key (or try ListenBrainz / Libre.fm / Preview Demo!).');
      return;
    }

    if (service === 'gnufm' && !customEndpoint.trim()) {
      setError('Please enter your GNU FM / AudioScrobbler server URL.');
      return;
    }

    if (service === 'local' && (!files || files.length === 0)) {
      setError('Please select one or more history export files to import.');
      return;
    }

    // Persist preferences
    localStorage.setItem(STORAGE_KEY_SERVICE, service);
    if (username.trim()) {
      const nextUsers = { ...savedUsernames, [service]: username.trim() };
      setSavedUsernames(nextUsers);
      localStorage.setItem(STORAGE_KEY_USERS_MAP, JSON.stringify(nextUsers));
      if (service === 'lastfm') {
        localStorage.setItem(LEGACY_STORAGE_KEY_USER, username.trim());
      }
    }
    if (service === 'lastfm' && apiKey.trim()) {
      localStorage.setItem(STORAGE_KEY_API, apiKey.trim());
      setSavedApiKey(apiKey.trim());
    }
    if (service === 'gnufm' && customEndpoint.trim()) {
      localStorage.setItem(STORAGE_KEY_GNUF_URL, customEndpoint.trim());
      setSavedGnuFmUrl(customEndpoint.trim());
    }

    const displayLabel =
      service === 'local'
        ? username.trim() || files[0]?.name.replace(/\.(json|jsonl|csv|txt)$/i, '') || 'your_history'
        : username.trim();

    setActiveService(service);
    setActiveUsername(displayLabel);
    setError(null);
    stopEarlyRef.current = false;
    setProgress({
      stage: service === 'local' ? 'Reading local history files' : `Connecting to ${meta.name}`,
      detail:
        service === 'local'
          ? `Preparing ${files.length} file${files.length > 1 ? 's' : ''}...`
          : `Loading @${displayLabel}...`,
      percent: 8,
    });
    setView('loading');

    try {
      const data = await fetchWrappedData({
        service,
        username: username.trim(),
        apiKey: effectiveKey || undefined,
        customEndpoint: customEndpoint.trim() || undefined,
        files,
        timeframe,
        onProgress: setProgress,
        shouldStopEarly: () => stopEarlyRef.current,
      });
      setWrappedData(data);
      setView('story');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : `Something went wrong loading ${meta.name} data.`;
      setError(msg);
      setView('landing');
    }
  };

  const handleStartDemo = async (timeframe: TimeframeOption) => {
    setError(null);
    setActiveService('lastfm');
    setActiveUsername('aurora_waves');
    setProgress({
      stage: 'Preparing Demo Wrapped',
      detail: 'Loading real 30-second audio previews & high-res artwork...',
      percent: 45,
    });
    setView('loading');

    try {
      const data = await loadDemoWrapped(timeframe);
      setProgress({
        stage: 'Ready!',
        detail: 'Cue the lights...',
        percent: 100,
      });
      setWrappedData(data);
      setView('story');
    } catch {
      setError('Could not initialize demo mode. Please try again.');
      setView('landing');
    }
  };

  if (view === 'loading') {
    const activeMeta = getServiceProviderMeta(activeService);
    return (
      <LoadingScreen
        username={activeUsername}
        serviceName={activeMeta.name}
        playUnit={activeMeta.unitPlural}
        timeframeLabel={selectedTimeframe.label}
        progress={progress}
        onSkipDeepScan={() => {
          stopEarlyRef.current = true;
        }}
      />
    );
  }

  if (view === 'story' && wrappedData) {
    return (
      <WrappedStory
        data={wrappedData}
        onExit={() => {
          setView('landing');
        }}
      />
    );
  }

  return (
    <LandingScreen
      selectedService={selectedService}
      onSelectService={handleSelectService}
      savedUsernames={savedUsernames}
      initialApiKey={savedApiKey}
      initialGnuFmUrl={savedGnuFmUrl}
      hasEnvApiKey={Boolean(ENV_API_KEY)}
      selectedTimeframe={selectedTimeframe}
      onSelectTimeframe={setSelectedTimeframe}
      onStartLive={handleStartLive}
      onStartDemo={handleStartDemo}
      error={error}
    />
  );
}
