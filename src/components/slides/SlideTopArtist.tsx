import { motion } from 'framer-motion';
import { Crown, Pause, Play, Volume2 } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';
import type { ActivePreview } from '../../hooks/useAudioPreview';
import { Artwork } from '../Artwork';
import { CountUp } from '../CountUp';

interface SlideTopArtistProps {
  data: WrappedData;
  activePreview: ActivePreview | null;
  isPlaying: boolean;
  onPlayPreview: (preview: ActivePreview) => void;
}

export function SlideTopArtist({
  data,
  activePreview,
  isPlaying,
  onPlayPreview,
}: SlideTopArtistProps) {
  const artist = data.topArtists[0];
  if (!artist) return null;

  const isThisPlaying = isPlaying && activePreview?.url === artist.previewUrl;

  return (
    <div className="relative h-full w-full flex flex-col justify-between p-7 sm:p-10 overflow-hidden bg-[#ff3b5c] text-white">
      {/* Dramatic Poster Background */}
      <div className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#ffd60a]/35 blur-[95px]" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#1a0526]/85 blur-[100px]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25" />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 pt-8 flex items-center justify-between"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/50 border border-white/20 backdrop-blur-md text-xs font-mono uppercase tracking-widest text-[#ffd60a]">
          <Crown className="w-3.5 h-3.5" />
          #1 Top Artist
        </span>
        <span className="text-xs font-mono bg-black/40 px-2.5 py-1 rounded-full">
          {artist.sharePercent}% of plays
        </span>
      </motion.div>

      {/* Center Artist Showcase */}
      <div className="relative z-10 my-auto flex flex-col items-center text-center space-y-5">
        <motion.div
          initial={{ scale: 0.72, opacity: 0, rotate: -6 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="relative"
        >
          <div className="absolute -inset-3 rounded-[34px] bg-gradient-to-tr from-[#ffd60a] via-[#ff4d8d] to-[#ccff00] opacity-75 blur-xl" />
          <Artwork
            src={artist.imageUrl}
            alt={artist.name}
            rounded="rounded-[28px]"
            className="relative w-52 h-52 sm:w-56 sm:h-56 shadow-2xl border-2 border-white/30"
          />
          {artist.previewUrl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayPreview({
                  url: artist.previewUrl!,
                  title: artist.previewTrackName ?? artist.topTrackName ?? artist.name,
                  artist: artist.name,
                });
              }}
              aria-label={isThisPlaying ? 'Pause preview' : 'Play 30s preview'}
              className="absolute -bottom-3 -right-3 w-12 h-12 rounded-full bg-[#ccff00] hover:bg-[#dcff4d] text-black flex items-center justify-center shadow-xl border-2 border-black transition cursor-pointer"
            >
              {isThisPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-1.5"
        >
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-white/80">
            One artist stood above the rest
          </p>
          <h2 className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight leading-none">
            {artist.name}
          </h2>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="flex items-center gap-3"
        >
          <div className="px-4 py-2 rounded-2xl bg-black/50 border border-white/15 backdrop-blur-md">
            <span className="font-display font-extrabold text-2xl text-[#ccff00]">
              <CountUp value={artist.playcount} />
            </span>
            <span className="text-xs font-mono text-zinc-200 ml-1.5">{data.playUnit}</span>
          </div>
          {artist.topTrackName && (
            <div className="px-4 py-2 rounded-2xl bg-black/50 border border-white/15 backdrop-blur-md text-left max-w-[190px]">
              <div className="text-[10px] font-mono uppercase text-zinc-400">Most Played</div>
              <div className="text-xs font-bold text-white truncate">{artist.topTrackName}</div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Audio Cue Bar */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="relative z-10 flex items-center justify-between text-xs font-mono text-white/80"
      >
        <span className="inline-flex items-center gap-2">
          <Volume2 className="w-3.5 h-3.5 text-[#ccff00]" />
          {artist.previewUrl
            ? isThisPlaying
              ? `Playing: ${artist.previewTrackName ?? artist.topTrackName ?? artist.name}`
              : 'Tap play for 30s preview'
            : 'Top artist of the period'}
        </span>
        {isThisPlaying && (
          <div className="flex items-end gap-0.5 h-4">
            <span className="w-1 h-full bg-[#ccff00] rounded-full origin-bottom animate-eq-1" />
            <span className="w-1 h-full bg-[#ccff00] rounded-full origin-bottom animate-eq-2" />
            <span className="w-1 h-full bg-[#ccff00] rounded-full origin-bottom animate-eq-3" />
            <span className="w-1 h-full bg-[#ccff00] rounded-full origin-bottom animate-eq-4" />
          </div>
        )}
      </motion.div>
    </div>
  );
}
