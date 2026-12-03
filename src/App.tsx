import { useRef, useState } from 'react';
import {
  TIMEFRAME_OPTIONS,
  type LoadProgress,
  type TimeframeOption,
  type WrappedData,
} from './types/wrapped';
import { fetchLastFmWrapped } from './services/lastfm';
import { loadDemoWrapped } from './data/demoData';
import { LandingScreen } from './components/LandingScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { WrappedStory } from './components/WrappedStory';

const STORAGE_KEY_API = 'lastfm_wrapped_api_key';
const STORAGE_KEY_USER = 'lastfm_wrapped_username';
const ENV_API_KEY = (import.meta.env.VITE_LASTFM_API_KEY as string | undefined)?.trim() ?? '';

type AppView = 'landing' | 'loading' | 'story';

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [selectedTimeframe, setSelectedTimeframe] = useState<TimeframeOption>(
    TIMEFRAME_OPTIONS[0]
  );
  const [savedUsername, setSavedUsername] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY_USER) ?? ''
  );
  const [savedApiKey, setSavedApiKey] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY_API) ?? ''
  );
  const [activeUsername, setActiveUsername] = useState('');
  const [wrappedData, setWrappedData] = useState<WrappedData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<LoadProgress>({
    stage: 'Connecting...',
    detail: 'Starting up...',
    percent: 5,
  });

  const stopEarlyRef = useRef(false);

  const handleStartLive = async (
    username: string,
    enteredKey: string,
    timeframe: TimeframeOption
  ) => {
    const effectiveKey = enteredKey.trim() || ENV_API_KEY || savedApiKey;
    if (!effectiveKey) {
      setError('Please enter your free Last.fm API key (or try Preview Demo!).');
      return;
    }

    localStorage.setItem(STORAGE_KEY_USER, username);
    if (enteredKey.trim()) {
      localStorage.setItem(STORAGE_KEY_API, enteredKey.trim());
      setSavedApiKey(enteredKey.trim());
    }
    setSavedUsername(username);
    setActiveUsername(username);
    setError(null);
    stopEarlyRef.current = false;
    setProgress({
      stage: 'Connecting to Last.fm',
      detail: `Loading @${username}...`,
      percent: 8,
    });
    setView('loading');

    try {
      const data = await fetchLastFmWrapped({
        username,
        apiKey: effectiveKey,
        timeframe,
        onProgress: setProgress,
        shouldStopEarly: () => stopEarlyRef.current,
      });
      setWrappedData(data);
      setView('story');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong loading Last.fm data.';
      setError(msg);
      setView('landing');
    }
  };

  const handleStartDemo = async (timeframe: TimeframeOption) => {
    setError(null);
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
    return (
      <LoadingScreen
        username={activeUsername}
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
      initialUsername={savedUsername}
      initialApiKey={savedApiKey}
      hasEnvApiKey={Boolean(ENV_API_KEY)}
      selectedTimeframe={selectedTimeframe}
      onSelectTimeframe={setSelectedTimeframe}
      onStartLive={handleStartLive}
      onStartDemo={handleStartDemo}
      error={error}
    />
  );
}
