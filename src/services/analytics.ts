import type {
  AudioAura,
  GenreItem,
  ListeningPersonality,
  ListeningStreak,
  PeakDay,
  RawScrobble,
  TimeAnalytics,
} from '../types/wrapped';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const GENRE_COLORS: Record<string, string> = {
  'indie': '#ff5e5b',
  'indie rock': '#ff5e5b',
  'indie pop': '#ff70a6',
  'electronic': '#00f5d4',
  'synthpop': '#c77dff',
  'synth-pop': '#c77dff',
  'dream pop': '#a29bfe',
  'shoegaze': '#9b5de5',
  'hip-hop': '#ffd60a',
  'hip hop': '#ffd60a',
  'rap': '#ffbe0b',
  'rnb': '#f15bb5',
  'r&b': '#f15bb5',
  'soul': '#ff9f1c',
  'pop': '#ff4d8d',
  'rock': '#ff3b30',
  'alternative': '#fb5607',
  'alternative rock': '#fb5607',
  'metal': '#e63946',
  'punk': '#ff006e',
  'jazz': '#f4a261',
  'ambient': '#4cc9f0',
  'house': '#00bbf9',
  'techno': '#3a86ff',
  'folk': '#90be6d',
  'classical': '#e9c46a',
  'psychedelic': '#ccff00',
  'psychedelic rock': '#ccff00',
  'psychedelic pop': '#b5e48c',
  'post-punk': '#ef476f',
  'lo-fi': '#72efdd',
  'k-pop': '#ff69b4',
  'funk': '#ff922b',
  'disco': '#ffd166',
  'experimental': '#7400b8',
};

const FALLBACK_PALETTE = ['#ccff00', '#ff4d8d', '#00f5d4', '#ff9f1c', '#9b5de5', '#3a86ff'];

const IGNORED_TAGS = new Set([
  'seen live',
  'favorites',
  'favourite',
  'favourites',
  'favorite',
  'albums i own',
  'spotify',
  'awesome',
  'love',
  'great',
  'amazing',
  'my music',
  'best',
  'beautiful',
  'male vocalists',
  'female vocalists',
  'american',
  'british',
  'uk',
  'usa',
  'canadian',
  'australian',
  'french',
  'swedish',
  'german',
  'japanese',
  '00s',
  '10s',
  '20s',
  '90s',
  '80s',
  '70s',
  '60s',
  '2020s',
  '2010s',
  '2000s',
  'under 2000 listeners',
  'all',
  'music',
]);

export function normalizeGenreName(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 26) return null;
  if (IGNORED_TAGS.has(cleaned)) return null;
  if (/^\d{4}s?$/.test(cleaned)) return null;

  // Canonicalize a few common variants
  if (cleaned === 'hip hop' || cleaned === 'hiphop') return 'Hip-Hop';
  if (cleaned === 'rnb' || cleaned === 'r&b' || cleaned === 'r and b') return 'R&B';
  if (cleaned === 'kpop' || cleaned === 'k-pop') return 'K-Pop';
  if (cleaned === 'lofi' || cleaned === 'lo-fi') return 'Lo-Fi';
  if (cleaned === 'synthpop' || cleaned === 'synth-pop') return 'Synth-Pop';
  if (cleaned === 'post punk' || cleaned === 'post-punk') return 'Post-Punk';
  if (cleaned === 'alt rock' || cleaned === 'alternative rock') return 'Alt-Rock';
  if (cleaned === 'edm') return 'EDM';

  return cleaned
    .split(/[\s-]+/)
    .map((w) => {
      if (w === 'r&b') return 'R&B';
      if (w === 'edm' || w === 'idm' || w === 'ebm' || w === 'dnb') return w.toUpperCase();
      return w.length ? w[0].toUpperCase() + w.slice(1) : w;
    })
    .join(cleaned.includes('-') ? '-' : ' ');
}

export function getGenreColor(genre: string, idx: number): string {
  const lower = genre.toLowerCase();
  if (GENRE_COLORS[lower]) return GENRE_COLORS[lower];
  for (const [key, color] of Object.entries(GENRE_COLORS)) {
    if (lower.includes(key)) return color;
  }
  return FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length];
}

export function formatHourLabel(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour < 12) return `${hour} AM`;
  if (hour === 12) return '12 PM';
  return `${hour - 12} PM`;
}

function getTimePersona(peakHour: number): { title: string; desc: string } {
  if (peakHour >= 22 || peakHour <= 3) {
    return {
      title: 'Midnight Marauder',
      desc: 'Your headphones truly come alive after dark, when the world goes quiet and the bass hits deeper.',
    };
  }
  if (peakHour >= 4 && peakHour <= 8) {
    return {
      title: 'Dawn Ritualist',
      desc: 'You soundtrack the sunrise—starting the day with crisp momentum before everyone else wakes up.',
    };
  }
  if (peakHour >= 9 && peakHour <= 12) {
    return {
      title: 'Morning Momentum',
      desc: 'Late mornings are your sweet spot—fueling focus, coffee, and creative flow with steady rotation.',
    };
  }
  if (peakHour >= 13 && peakHour <= 17) {
    return {
      title: 'Afternoon Drifter',
      desc: 'You ride the afternoon wave, turning mid-day hours into an uninterrupted personal listening session.',
    };
  }
  return {
    title: 'Golden Hour Devotee',
    desc: 'Your listening peaks as day turns to dusk—soundtracking commutes, unwinds, and evening energy.',
  };
}

function formatShortDate(date: Date): string {
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

function formatFullDate(date: Date): string {
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function computeTimeAnalytics(
  scrobbles: RawScrobble[],
  totalScrobblesInPeriod: number
): TimeAnalytics {
  const hourlyCounts = new Array<number>(24).fill(0);
  const weekdayCounts = new Array<number>(7).fill(0);
  const monthBuckets = new Array<number>(12).fill(0);
  const dayCounts = new Map<string, { count: number; date: Date }>();

  for (const s of scrobbles) {
    if (!s.timestamp) continue;
    const d = new Date(s.timestamp * 1000);
    hourlyCounts[d.getHours()]++;
    weekdayCounts[d.getDay()]++;
    monthBuckets[d.getMonth()]++;

    const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const existing = dayCounts.get(dayKey);
    if (existing) {
      existing.count++;
    } else {
      dayCounts.set(dayKey, {
        count: 1,
        date: new Date(d.getFullYear(), d.getMonth(), d.getDate()),
      });
    }
  }

  // Peak hour
  let peakHour = 21;
  let maxHourCount = -1;
  hourlyCounts.forEach((c, h) => {
    if (c > maxHourCount) {
      maxHourCount = c;
      peakHour = h;
    }
  });

  // Peak weekday
  let peakWeekdayIdx = 5;
  let maxWeekdayCount = -1;
  weekdayCounts.forEach((c, d) => {
    if (c > maxWeekdayCount) {
      maxWeekdayCount = c;
      peakWeekdayIdx = d;
    }
  });

  // Peak month
  let peakMonthIdx = 0;
  let maxMonthCount = -1;
  monthBuckets.forEach((c, m) => {
    if (c > maxMonthCount) {
      maxMonthCount = c;
      peakMonthIdx = m;
    }
  });

  // Longest streak & peak day
  const sortedDays = Array.from(dayCounts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);

  let bestStreakLen = sortedDays.length > 0 ? 1 : 0;
  let bestStart: Date | null = sortedDays[0]?.date ?? null;
  let bestEnd: Date | null = sortedDays[0]?.date ?? null;

  let curLen = sortedDays.length > 0 ? 1 : 0;
  let curStart: Date | null = sortedDays[0]?.date ?? null;

  let peakDayEntry = sortedDays[0] ?? null;

  for (let i = 0; i < sortedDays.length; i++) {
    const entry = sortedDays[i];
    if (!peakDayEntry || entry.count > peakDayEntry.count) {
      peakDayEntry = entry;
    }
    if (i === 0) continue;

    const prev = sortedDays[i - 1].date;
    const diffDays = Math.round((entry.date.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      curLen++;
    } else {
      curLen = 1;
      curStart = entry.date;
    }

    if (curLen > bestStreakLen) {
      bestStreakLen = curLen;
      bestStart = curStart;
      bestEnd = entry.date;
    }
  }

  const longestStreak: ListeningStreak = {
    days: bestStreakLen,
    startDate: bestStart ? formatShortDate(bestStart) : '—',
    endDate: bestEnd ? formatShortDate(bestEnd) : '—',
  };

  const peakDay: PeakDay = {
    dateLabel: peakDayEntry ? formatFullDate(peakDayEntry.date) : '—',
    scrobbles: peakDayEntry?.count ?? 0,
  };

  const persona = getTimePersona(peakHour);

  return {
    hourlyCounts,
    weekdayCounts,
    monthlyCounts: MONTHS.map((label, idx) => ({ label, count: monthBuckets[idx] })),
    peakHour,
    peakHourLabel: formatHourLabel(peakHour),
    timePersona: persona.title,
    timePersonaDesc: persona.desc,
    peakWeekday: WEEKDAYS[peakWeekdayIdx],
    peakMonth: MONTHS[peakMonthIdx],
    longestStreak,
    peakDay,
    analyzedScrobbles: scrobbles.length,
    isSampled: totalScrobblesInPeriod > scrobbles.length + 25,
  };
}

interface AuraMoodInfo {
  mood: string;
  color: string;
}

const GENRE_TO_AURA: Record<string, AuraMoodInfo> = {
  'indie': { mood: 'Wistful', color: '#ff5e5b' },
  'indie pop': { mood: 'Euphoric', color: '#ff70a6' },
  'indie rock': { mood: 'Restless', color: '#ff595e' },
  'electronic': { mood: 'Kinetic', color: '#00f5d4' },
  'synth-pop': { mood: 'Luminous', color: '#c77dff' },
  'dream pop': { mood: 'Ethereal', color: '#a29bfe' },
  'shoegaze': { mood: 'Hazy', color: '#7b2cbf' },
  'hip-hop': { mood: 'Bold', color: '#ffd60a' },
  'rap': { mood: 'Electric', color: '#ffbe0b' },
  'r&b': { mood: 'Velvet', color: '#f15bb5' },
  'soul': { mood: 'Warm', color: '#ff9f1c' },
  'pop': { mood: 'Radiant', color: '#ff4d8d' },
  'rock': { mood: 'Fierce', color: '#ff3b30' },
  'alt-rock': { mood: 'Defiant', color: '#fb5607' },
  'alternative': { mood: 'Unbound', color: '#fb5607' },
  'metal': { mood: 'Volcanic', color: '#d90429' },
  'punk': { mood: 'Rebellious', color: '#ff006e' },
  'jazz': { mood: 'Smoky', color: '#f4a261' },
  'ambient': { mood: 'Celestial', color: '#4cc9f0' },
  'house': { mood: 'Magnetic', color: '#00bbf9' },
  'techno': { mood: 'Hypnotic', color: '#3a86ff' },
  'folk': { mood: 'Grounded', color: '#90be6d' },
  'psychedelic': { mood: 'Kaleidoscopic', color: '#ccff00' },
  'post-punk': { mood: 'Nocturnal', color: '#ef476f' },
  'funk': { mood: 'Groovy', color: '#ff922b' },
  'disco': { mood: 'Glittering', color: '#ffd166' },
  'experimental': { mood: 'Avant-Garde', color: '#9d4edd' },
};

export function computeAudioAura(topGenres: GenreItem[]): AudioAura {
  const g1 = topGenres[0]?.name.toLowerCase() ?? 'electronic';
  const g2 = topGenres[1]?.name.toLowerCase() ?? 'indie pop';
  const g3 = topGenres[2]?.name.toLowerCase() ?? 'dream pop';

  const lookup = (g: string, fallback: AuraMoodInfo): AuraMoodInfo => {
    if (GENRE_TO_AURA[g]) return GENRE_TO_AURA[g];
    for (const [k, v] of Object.entries(GENRE_TO_AURA)) {
      if (g.includes(k)) return v;
    }
    return fallback;
  };

  const a1 = lookup(g1, { mood: 'Luminous', color: '#c77dff' });
  const a2 = lookup(g2, { mood: 'Kinetic', color: '#00f5d4' });
  const a3 = lookup(g3, { mood: 'Radiant', color: '#ff4d8d' });

  const mood2 = a2.mood === a1.mood ? a3.mood : a2.mood;
  const color2 = a2.color === a1.color ? '#00f5d4' : a2.color;
  const color3 = a3.color === a1.color || a3.color === color2 ? '#ccff00' : a3.color;

  return {
    colors: [a1.color, color2, color3],
    moods: [a1.mood, mood2],
    title: `${a1.mood} & ${mood2}`,
    description: `Your sound radiates ${a1.mood.toLowerCase()} textures anchored by ${
      topGenres[0]?.name ?? 'eclectic'
    } frequencies, with a ${mood2.toLowerCase()} undercurrent of ${
      topGenres[1]?.name ?? 'modern'
    } energy.`,
  };
}

export function computePersonality(params: {
  totalScrobbles: number;
  uniqueArtists: number;
  topArtistShare: number; // 0-100
  top5ArtistShare: number; // 0-100
  hourlyCounts: number[];
  longestStreakDays: number;
  topAlbumPlays: number;
  topTrackPlays: number;
  genreCount: number;
}): ListeningPersonality {
  const {
    totalScrobbles,
    uniqueArtists,
    topArtistShare,
    hourlyCounts,
    longestStreakDays,
    topAlbumPlays,
    topTrackPlays,
  } = params;

  const totalAnalyzed = hourlyCounts.reduce((a, b) => a + b, 0) || 1;
  const nightScrobbles =
    hourlyCounts[22] +
    hourlyCounts[23] +
    hourlyCounts[0] +
    hourlyCounts[1] +
    hourlyCounts[2] +
    hourlyCounts[3];
  const nightRatio = Math.min(100, Math.round((nightScrobbles / totalAnalyzed) * 260));

  // Exploration: ratio of unique artists to total scrobbles (scaled)
  const rawDiversity = totalScrobbles > 0 ? uniqueArtists / Math.pow(totalScrobbles, 0.72) : 0.4;
  const explorationScore = Math.max(12, Math.min(96, Math.round(rawDiversity * 22)));

  // Loyalty / Obsession: driven by top artist share
  const loyaltyScore = Math.max(15, Math.min(98, Math.round(topArtistShare * 4.2)));

  // Album depth vs Single replay
  const albumRatio =
    topTrackPlays > 0 ? Math.min(95, Math.max(18, Math.round((topAlbumPlays / (topTrackPlays * 2.2)) * 55))) : 55;

  // Consistency via streak
  const ritualScore = Math.min(98, Math.max(20, Math.round(longestStreakDays * 2.2)));

  const traits = [
    { label: 'Explorer', score: explorationScore, opposite: 'Loyalist' },
    { label: 'Night Owl', score: nightRatio, opposite: 'Daylight' },
    { label: 'Album Purist', score: albumRatio, opposite: 'Single Repeater' },
    { label: 'Daily Ritual', score: ritualScore, opposite: 'Spontaneous' },
  ];

  // Pick archetype deterministically from strongest signals
  if (nightRatio >= 62 && explorationScore >= 55) {
    return {
      code: 'ENAR',
      archetype: 'The Midnight Cartographer',
      tagline: 'Mapping uncharted sonic worlds after hours.',
      description:
        'You treat late-night listening like an expedition—constantly discovering new artists and weaving genres together when everyone else is asleep.',
      traits,
      accentColor: '#c77dff',
    };
  }
  if (loyaltyScore >= 58 && albumRatio >= 55) {
    return {
      code: 'LDAR',
      archetype: 'The Deep-Cut Devotee',
      tagline: 'Front-to-back albums. Unshakeable favorites.',
      description:
        'When an artist earns a spot in your rotation, you go all in—memorizing B-sides, album transitions, and entire discographies.',
      traits,
      accentColor: '#ccff00',
    };
  }
  if (explorationScore >= 68) {
    return {
      code: 'EGSN',
      archetype: 'The Sonic Nomad',
      tagline: 'Restless ears, boundless taste.',
      description:
        'No single lane can hold you for long. You roam across hundreds of artists and moods, turning your scrobble log into a living museum of discovery.',
      traits,
      accentColor: '#00f5d4',
    };
  }
  if (ritualScore >= 65) {
    return {
      code: 'DVRP',
      archetype: 'The Soundtrack Architect',
      tagline: 'Every single day deserves a score.',
      description:
        'Music is woven into your daily rhythm like clockwork. Your streaks prove that silence rarely lasts long in your world.',
      traits,
      accentColor: '#ff9f1c',
    };
  }
  if (loyaltyScore >= 45) {
    return {
      code: 'LRVS',
      archetype: 'The Replay Alchemist',
      tagline: 'If a song hits right, run it back ten times.',
      description:
        'You know the exact tracks that unlock your favorite emotional frequency—and you are never afraid to press repeat until every note glows.',
      traits,
      accentColor: '#ff4d8d',
    };
  }
  return {
    code: 'HVRN',
    archetype: 'The Horizon Curator',
    tagline: 'Balanced between timeless anchors and fresh finds.',
    description:
      'You strike a rare equilibrium—returning to beloved comfort records while always leaving room for bold new discoveries.',
    traits,
    accentColor: '#3a86ff',
  };
}
