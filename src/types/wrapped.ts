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
    description: 'Full 2026 scrobble history',
    kind: 'year',
    year: 2026,
  },
  {
    id: 'year-2025',
    label: '2025 Wrapped',
    shortLabel: '2025',
    description: 'Full 2025 scrobble history',
    kind: 'year',
    year: 2025,
  },
  {
    id: 'year-2024',
    label: '2024 Wrapped',
    shortLabel: '2024',
    description: 'Full 2024 scrobble history',
    kind: 'year',
    year: 2024,
  },
  {
    id: 'year-2023',
    label: '2023 Wrapped',
    shortLabel: '2023',
    description: 'Full 2023 scrobble history',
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
    description: 'Lifetime Last.fm legacy',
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
}
