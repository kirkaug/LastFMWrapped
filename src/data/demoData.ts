import type { TimeframeOption, WrappedData } from '../types/wrapped';
import { computeAudioAura, computePersonality } from '../services/analytics';
import { enrichAlbumMedia, enrichArtistMedia, enrichTrackMedia } from '../services/mediaEnrichment';

function buildBaseDemoData(timeframe: TimeframeOption): WrappedData {
  const isAllTime = timeframe.id === 'overall';
  const isShort = timeframe.id === '3month' || timeframe.id === '6month';
  const mult = isAllTime ? 4.4 : isShort ? 0.36 : timeframe.id === 'year-2025' ? 0.88 : 1;

  const totalScrobbles = Math.round(14820 * mult);
  const totalMinutes = Math.round(totalScrobbles * 3.58);
  const totalHours = Math.round(totalMinutes / 60);
  const totalDays = Number((totalHours / 24).toFixed(1));

  const topArtists = [
    {
      name: 'Tame Impala',
      playcount: Math.round(1640 * mult),
      topTrackName: 'Let It Happen',
      sharePercent: 11,
    },
    {
      name: 'Magdalena Bay',
      playcount: Math.round(1290 * mult),
      topTrackName: 'Image',
      sharePercent: 9,
    },
    {
      name: 'Fred again..',
      playcount: Math.round(1045 * mult),
      topTrackName: 'Delilah (pull me out of this)',
      sharePercent: 7,
    },
    {
      name: 'Daft Punk',
      playcount: Math.round(890 * mult),
      topTrackName: 'Instant Crush',
      sharePercent: 6,
    },
    {
      name: 'Frank Ocean',
      playcount: Math.round(780 * mult),
      topTrackName: 'Nights',
      sharePercent: 5,
    },
    {
      name: 'Radiohead',
      playcount: Math.round(640 * mult),
      topTrackName: 'Weird Fishes / Arpeggi',
      sharePercent: 4,
    },
  ];

  const topTracks = [
    {
      name: 'Let It Happen',
      artist: 'Tame Impala',
      album: 'Currents',
      playcount: Math.round(184 * mult),
      durationSec: 467,
      peakMonth: 'October',
    },
    {
      name: 'Image',
      artist: 'Magdalena Bay',
      album: 'Imaginal Disk',
      playcount: Math.round(156 * mult),
      durationSec: 212,
      peakMonth: 'September',
    },
    {
      name: 'Delilah (pull me out of this)',
      artist: 'Fred again..',
      album: 'Actual Life 3',
      playcount: Math.round(138 * mult),
      durationSec: 251,
      peakMonth: 'July',
    },
    {
      name: 'Instant Crush',
      artist: 'Daft Punk',
      album: 'Random Access Memories',
      playcount: Math.round(121 * mult),
      durationSec: 337,
      peakMonth: 'November',
    },
    {
      name: 'Nights',
      artist: 'Frank Ocean',
      album: 'Blonde',
      playcount: Math.round(112 * mult),
      durationSec: 307,
      peakMonth: 'August',
    },
  ];

  const topAlbums = [
    { name: 'Currents', artist: 'Tame Impala', playcount: Math.round(620 * mult) },
    { name: 'Imaginal Disk', artist: 'Magdalena Bay', playcount: Math.round(540 * mult) },
    { name: 'Random Access Memories', artist: 'Daft Punk', playcount: Math.round(415 * mult) },
    { name: 'Blonde', artist: 'Frank Ocean', playcount: Math.round(372 * mult) },
    { name: 'In Rainbows', artist: 'Radiohead', playcount: Math.round(310 * mult) },
  ];

  const topGenres = [
    { name: 'Synth-Pop', weight: 32, percentage: 29, color: '#c77dff' },
    { name: 'Electronic', weight: 27, percentage: 24, color: '#00f5d4' },
    { name: 'Psychedelic', weight: 21, percentage: 19, color: '#ccff00' },
    { name: 'Indie Pop', weight: 16, percentage: 14, color: '#ff4d8d' },
    { name: 'R&B', weight: 10, percentage: 9, color: '#ff9f1c' },
    { name: 'Dream Pop', weight: 6, percentage: 5, color: '#3a86ff' },
  ];

  const hourlyCounts = [
    520, 340, 180, 95, 40, 35, 70, 190, 420, 610, 740, 690, 650, 710, 780, 820, 910, 1020, 1140,
    1080, 1190, 1340, 1480, 1120,
  ].map((v) => Math.round(v * (mult > 1 ? 1.4 : mult)));

  const weekdayCounts = [1840, 1920, 2050, 2110, 2240, 2610, 2050].map((v) =>
    Math.round(v * mult)
  );

  const monthlyCounts = [
    { label: 'Jan', count: Math.round(1120 * mult) },
    { label: 'Feb', count: Math.round(980 * mult) },
    { label: 'Mar', count: Math.round(1240 * mult) },
    { label: 'Apr', count: Math.round(1190 * mult) },
    { label: 'May', count: Math.round(1320 * mult) },
    { label: 'Jun', count: Math.round(1080 * mult) },
    { label: 'Jul', count: Math.round(1450 * mult) },
    { label: 'Aug', count: Math.round(1390 * mult) },
    { label: 'Sep', count: Math.round(1510 * mult) },
    { label: 'Oct', count: Math.round(1760 * mult) },
    { label: 'Nov', count: Math.round(1380 * mult) },
    { label: 'Dec', count: Math.round(400 * mult) },
  ];

  const streakDays = isShort ? 26 : isAllTime ? 84 : 47;
  const aura = computeAudioAura(topGenres);
  const personality = computePersonality({
    totalScrobbles,
    uniqueArtists: Math.round(684 * (isAllTime ? 2.4 : isShort ? 0.55 : 1)),
    topArtistShare: 11,
    top5ArtistShare: 38,
    hourlyCounts,
    longestStreakDays: streakDays,
    topAlbumPlays: topAlbums[0].playcount,
    topTrackPlays: topTracks[0].playcount,
    genreCount: topGenres.length,
  });

  return {
    isDemo: true,
    service: 'lastfm',
    serviceLabel: 'Last.fm',
    playUnit: 'scrobbles',
    genreSourceLabel: 'Synthesized from community genre tags across your top artists',
    timeframe,
    user: {
      username: 'aurora_waves',
      realName: 'Demo Listener',
      country: 'United States',
      registeredYear: 2019,
      totalLifetimeScrobbles: 68420,
    },
    totalScrobbles,
    totalMinutes,
    totalHours,
    totalDays,
    uniqueArtists: Math.round(684 * (isAllTime ? 2.4 : isShort ? 0.55 : 1)),
    uniqueTracks: Math.round(3412 * (isAllTime ? 2.8 : isShort ? 0.5 : 1)),
    uniqueAlbums: Math.round(1190 * (isAllTime ? 2.5 : isShort ? 0.5 : 1)),
    topArtists,
    topTracks,
    topAlbums,
    topGenres,
    timeAnalytics: {
      hourlyCounts,
      weekdayCounts,
      monthlyCounts,
      peakHour: 22,
      peakHourLabel: '10 PM',
      timePersona: 'Midnight Marauder',
      timePersonaDesc:
        'Your headphones truly come alive after dark, when the world goes quiet and the synths hit deeper.',
      peakWeekday: 'Friday',
      peakMonth: 'October',
      longestStreak: {
        days: streakDays,
        startDate: 'Sep 04',
        endDate: 'Oct 20',
      },
      peakDay: {
        dateLabel: `Oct 18, ${timeframe.year ?? 2026}`,
        scrobbles: 127,
      },
      analyzedScrobbles: totalScrobbles,
      isSampled: false,
    },
    aura,
    personality,
  };
}

export async function loadDemoWrapped(timeframe: TimeframeOption): Promise<WrappedData> {
  const data = buildBaseDemoData(timeframe);

  // Enrich with real iTunes 30-second audio previews & crisp cover art in parallel!
  await Promise.all([
    ...data.topTracks.map(async (track) => {
      const media = await enrichTrackMedia(track.artist, track.name);
      if (media.imageUrl) track.imageUrl = media.imageUrl;
      if (media.previewUrl) track.previewUrl = media.previewUrl;
    }),
    ...data.topArtists.map(async (artist) => {
      const media = artist.topTrackName
        ? await enrichTrackMedia(artist.name, artist.topTrackName)
        : await enrichArtistMedia(artist.name);
      if (media.imageUrl) artist.imageUrl = media.imageUrl;
      if (media.previewUrl) {
        artist.previewUrl = media.previewUrl;
        artist.previewTrackName = artist.topTrackName;
      }
    }),
    ...data.topAlbums.map(async (album) => {
      const media = await enrichAlbumMedia(album.artist, album.name);
      if (media.imageUrl) album.imageUrl = media.imageUrl;
    }),
  ]);

  return data;
}
