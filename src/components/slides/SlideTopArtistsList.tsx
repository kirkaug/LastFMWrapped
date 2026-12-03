import { motion } from 'framer-motion';
import { Pause, Play, Trophy } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';
import type { ActivePreview } from '../../hooks/useAudioPreview';
import { Artwork } from '../Artwork';

interface SlideTopArtistsListProps {
  data: WrappedData;
  activePreview: ActivePreview | null;
  isPlaying: boolean;
  onPlayPreview: (preview: ActivePreview) => void;
}

export function SlideTopArtistsList({
  data,
  activePreview,
  isPlaying,
  onPlayPreview,
}: SlideTopArtistsListProps) {
  const artists = data.topArtists.slice(0, 5);
  const maxPlays = Math.max(...artists.map((a) => a.playcount), 1);

  return (
    <div className="relative h-full w-full flex flex-col justify-between p-7 sm:p-9 overflow-hidden bg-[#f6f1e7] text-[#111114]">
      {/* Editorial geometric splash */}
      <div className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-[#ff5e5b]/25 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#00bbf9]/25 blur-2xl" />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 pt-8 flex items-center justify-between"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black text-[#f6f1e7] text-xs font-mono uppercase tracking-widest">
          <Trophy className="w-3.5 h-3.5 text-[#ccff00]" />
          Top 5 Artists
        </span>
        <span className="text-xs font-mono text-zinc-600">{data.timeframe.shortLabel}</span>
      </motion.div>

      {/* Title + Ranked List */}
      <div className="relative z-10 my-auto space-y-5">
        <motion.h2
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight leading-[1.02]"
        >
          Your heavy rotation headliners.
        </motion.h2>

        <div className="space-y-2.5">
          {artists.map((artist, idx) => {
            const barWidth = Math.max(18, Math.round((artist.playcount / maxPlays) * 100));
            const isThisPlaying = isPlaying && activePreview?.url === artist.previewUrl;
            return (
              <motion.div
                key={artist.name}
                initial={{ opacity: 0, x: -24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.14 + idx * 0.08 }}
                onClick={(e) => {
                  if (!artist.previewUrl) return;
                  e.stopPropagation();
                  onPlayPreview({
                    url: artist.previewUrl,
                    title: artist.previewTrackName ?? artist.topTrackName ?? artist.name,
                    artist: artist.name,
                  });
                }}
                className={`group relative rounded-2xl p-2.5 flex items-center gap-3 transition border ${
                  isThisPlaying
                    ? 'bg-black text-white border-black shadow-lg'
                    : 'bg-white/80 hover:bg-white border-black/10'
                } ${artist.previewUrl ? 'cursor-pointer' : ''}`}
              >
                <span
                  className={`font-display font-extrabold text-xl w-6 text-center shrink-0 ${
                    idx === 0
                      ? isThisPlaying
                        ? 'text-[#ccff00]'
                        : 'text-[#ff3b5c]'
                      : isThisPlaying
                        ? 'text-zinc-400'
                        : 'text-zinc-400'
                  }`}
                >
                  {idx + 1}
                </span>

                <Artwork
                  src={artist.imageUrl}
                  alt={artist.name}
                  rounded="rounded-xl"
                  className="w-12 h-12 shrink-0 shadow-sm"
                />

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-base truncate">{artist.name}</span>
                    <span
                      className={`text-xs font-mono shrink-0 ${
                        isThisPlaying ? 'text-[#ccff00]' : 'text-zinc-600'
                      }`}
                    >
                      {artist.playcount.toLocaleString()}
                    </span>
                  </div>
                  <div
                    className={`h-1.5 w-full rounded-full overflow-hidden ${
                      isThisPlaying ? 'bg-white/15' : 'bg-black/10'
                    }`}
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${barWidth}%` }}
                      transition={{ delay: 0.25 + idx * 0.09, duration: 0.55 }}
                      className="h-full rounded-full"
                      style={{
                        backgroundColor:
                          idx === 0
                            ? '#ff3b5c'
                            : idx === 1
                              ? '#7b2cbf'
                              : idx === 2
                                ? '#00bbf9'
                                : idx === 3
                                  ? '#ff9f1c'
                                  : '#10b981',
                      }}
                    />
                  </div>
                </div>

                {artist.previewUrl && (
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition ${
                      isThisPlaying
                        ? 'bg-[#ccff00] text-black'
                        : 'bg-black/8 text-black group-hover:bg-black group-hover:text-white'
                    }`}
                  >
                    {isThisPlaying ? (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    )}
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="relative z-10 text-xs font-mono text-zinc-600"
      >
        Tap any artist row to audition a 30-second track preview
      </motion.div>
    </div>
  );
}
