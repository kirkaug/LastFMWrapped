export type ServiceProviderId =
  | 'lastfm'
  | 'listenbrainz'
  | 'librefm'
  | 'gnufm'
  | 'local';

export interface ServiceProviderMeta {
  id: ServiceProviderId;
  name: string;
  shortName: string;
  cardTitle: string;
  unitSingular: string;
  unitPlural: string;
  requiresApiKey: boolean;
  supportsOptionalApiKey: boolean;
  supportsCustomUrl: boolean;
  isFileImport: boolean;
  placeholderUser: string;
  helperBadge: string;
  genreSourceLabel: string;
  accentColor: string;
}

export const SERVICE_PROVIDERS: ServiceProviderMeta[] = [
  {
    id: 'lastfm',
    name: 'Last.fm',
    shortName: 'Last.fm',
    cardTitle: 'Last.fm',
    unitSingular: 'scrobble',
    unitPlural: 'scrobbles',
    requiresApiKey: true,
    supportsOptionalApiKey: false,
    supportsCustomUrl: false,
    isFileImport: false,
    placeholderUser: 'e.g. rj or your Last.fm handle',
    helperBadge: 'Official AudioScrobbler 2.0 API',
    genreSourceLabel: 'Synthesized from Last.fm community genre tags across your top artists',
    accentColor: '#ccff00',
  },
  {
    id: 'listenbrainz',
    name: 'ListenBrainz',
    shortName: 'ListenBrainz',
    cardTitle: 'ListenBrainz',
    unitSingular: 'listen',
    unitPlural: 'listens',
    requiresApiKey: false,
    supportsOptionalApiKey: false,
    supportsCustomUrl: false,
    isFileImport: false,
    placeholderUser: 'e.g. iliekcomputers or your ListenBrainz handle',
    helperBadge: 'No API key required • Public ListenBrainz API',
    genreSourceLabel: 'Synthesized from ListenBrainz & MusicBrainz genre metadata',
    accentColor: '#ff9f1c',
  },
  {
    id: 'librefm',
    name: 'Libre.fm',
    shortName: 'Libre.fm',
    cardTitle: 'Libre.fm',
    unitSingular: 'scrobble',
    unitPlural: 'scrobbles',
    requiresApiKey: false,
    supportsOptionalApiKey: false,
    supportsCustomUrl: false,
    isFileImport: false,
    placeholderUser: 'e.g. mattl or your Libre.fm handle',
    helperBadge: 'No API key required • Public Libre.fm 2.0 API',
    genreSourceLabel: 'Synthesized from Libre.fm & iTunes genre metadata across your top artists',
    accentColor: '#00f5d4',
  },
  {
    id: 'gnufm',
    name: 'Custom GNU FM',
    shortName: 'GNU FM',
    cardTitle: 'GNU FM',
    unitSingular: 'scrobble',
    unitPlural: 'scrobbles',
    requiresApiKey: false,
    supportsOptionalApiKey: true,
    supportsCustomUrl: true,
    isFileImport: false,
    placeholderUser: 'Your username on this server',
    helperBadge: 'Any AudioScrobbler 2.0 compatible endpoint with CORS enabled',
    genreSourceLabel: 'Synthesized from server & iTunes genre metadata across your top artists',
    accentColor: '#c77dff',
  },
  {
    id: 'local',
    name: 'Local File',
    shortName: 'Import File',
    cardTitle: 'Listening',
    unitSingular: 'play',
    unitPlural: 'plays',
    requiresApiKey: false,
    supportsOptionalApiKey: false,
    supportsCustomUrl: false,
    isFileImport: true,
    placeholderUser: 'Display name (optional, defaults to filename)',
    helperBadge: '100% local in browser • Spotify JSON, ListenBrainz JSON/JSONL, Last.fm CSV',
    genreSourceLabel: 'Synthesized from iTunes genre metadata across your top artists',
    accentColor: '#ff4d8d',
  },
];

export function getServiceProviderMeta(id: ServiceProviderId): ServiceProviderMeta {
  return SERVICE_PROVIDERS.find((p) => p.id === id) ?? SERVICE_PROVIDERS[0];
}

export type TimeframeType =
  | 'year-2026'
  | 'year-2025'
  | 'year-2024'
  | 'year-2023'
  | '12month'
  | '6month'
  | '3month'
  | 'overall';

export interface TimeframeOption {
  id: TimeframeType;
  label: string;
  shortLabel: string;
  description: string;
  kind: 'year' | 'period';
  year?: number;
  lastfmPeriod?: '12month' | '6month' | '3month' | 'overall';
}

export const TIMEFRAME_OPTIONS: TimeframeOption[] = [
  {
    id: 'year-2026',
    label: '2026 Wrapped',
    shortLabel: '2026',
    description: 'Full 2026 listening history',
    kind: 'year',
    year: 2026,
  },
  {
    id: 'year-2025',
    label: '2025 Wrapped',
    shortLabel: '2025',
    description: 'Full 2025 listening history',
    kind: 'year',
    year: 2025,
  },
  {
    id: 'year-2024',
    label: '2024 Wrapped',
    shortLabel: '2024',
    description: 'Full 2024 listening history',
    kind: 'year',
    year: 2024,
  },
  {
    id: 'year-2023',
    label: '2023 Wrapped',
    shortLabel: '2023',
    description: 'Full 2023 listening history',
    kind: 'year',
    year: 2023,
  },
  {
    id: '12month',
    label: 'Last 12 Months',
    shortLabel: '12M',
    description: 'Rolling past year',
    kind: 'period',
    lastfmPeriod: '12month',
  },
  {
    id: '6month',
    label: 'Last 6 Months',
    shortLabel: '6M',
    description: 'Recent half-year',
    kind: 'period',
    lastfmPeriod: '6month',
  },
  {
    id: '3month',
    label: 'Last 90 Days',
    shortLabel: '3M',
    description: 'Your current season',
    kind: 'period',
    lastfmPeriod: '3month',
  },
  {
    id: 'overall',
    label: 'All Time',
    shortLabel: 'ALL',
    description: 'Lifetime listening legacy',
    kind: 'period',
    lastfmPeriod: 'overall',
  },
];

export interface UserProfile {
  username: string;
  realName?: string;
  avatarUrl?: string;
  country?: string;
  registeredYear?: number;
  totalLifetimeScrobbles: number;
  url?: string;
}

export interface ArtistItem {
  name: string;
  playcount: number;
  imageUrl?: string;
  url?: string;
  mbid?: string;
  topTrackName?: string;
  previewUrl?: string;
  previewTrackName?: string;
  sharePercent: number;
}

export interface TrackItem {
  name: string;
  artist: string;
  album?: string;
  playcount: number;
  durationSec?: number;
  imageUrl?: string;
  previewUrl?: string;
  url?: string;
  peakMonth?: string;
}

export interface AlbumItem {
  name: string;
  artist: string;
  playcount: number;
  imageUrl?: string;
  url?: string;
}

export interface GenreItem {
  name: string;
  weight: number;
  percentage: number;
  color: string;
}

export interface ListeningStreak {
  days: number;
  startDate: string; // e.g. "Mar 12"
  endDate: string;   // e.g. "Apr 08"
}

export interface PeakDay {
  dateLabel: string; // e.g. "Oct 18, 2026"
  scrobbles: number;
}

export interface AudioAura {
  colors: [string, string, string];
  moods: [string, string];
  title: string;
  description: string;
}

export interface ListeningPersonality {
  code: string; // e.g. "ENVL"
  archetype: string; // e.g. "The Midnight Deep Diver"
  tagline: string;
  description: string;
  traits: {
    label: string;
    score: number; // 0-100
    opposite: string;
  }[];
  accentColor: string;
}

export interface TimeAnalytics {
  hourlyCounts: number[]; // 24 items, index 0 = 12am
  weekdayCounts: number[]; // 7 items, index 0 = Sun
  monthlyCounts: { label: string; count: number }[]; // up to 12 months
  peakHour: number; // 0-23
  peakHourLabel: string; // e.g. "11 PM"
  timePersona: string; // e.g. "Midnight Marauder"
  timePersonaDesc: string;
  peakWeekday: string; // e.g. "Friday"
  peakMonth: string; // e.g. "October"
  longestStreak: ListeningStreak;
  peakDay: PeakDay;
  analyzedScrobbles: number;
  isSampled: boolean;
}

export interface WrappedData {
  isDemo: boolean;
  service: ServiceProviderId;
  serviceLabel: string;
  playUnit: string;
  genreSourceLabel: string;
  timeframe: TimeframeOption;
  user: UserProfile;
  totalScrobbles: number;
  totalMinutes: number;
  totalHours: number;
  totalDays: number;
  uniqueArtists: number;
  uniqueTracks: number;
  uniqueAlbums: number;
  topArtists: ArtistItem[];
  topTracks: TrackItem[];
  topAlbums: AlbumItem[];
  topGenres: GenreItem[];
  timeAnalytics: TimeAnalytics;
  aura: AudioAura;
  personality: ListeningPersonality;
}

export interface LoadProgress {
  stage: string;
  detail: string;
  percent: number;
  canSkipDeepScan?: boolean;
}

export interface RawScrobble {
  track: string;
  artist: string;
  album: string;
  timestamp: number; // unix seconds
  imageUrl?: string;
  durationSec?: number;
  artistMbid?: string;
}
