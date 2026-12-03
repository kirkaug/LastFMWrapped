import { motion } from 'framer-motion';
import { Disc3, Flame, Pause, Play } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';
import type { ActivePreview } from '../../hooks/useAudioPreview';
import { Artwork } from '../Artwork';
import { CountUp } from '../CountUp';

interface SlideTopSongProps {
  data: WrappedData;
  activePreview: ActivePreview | null;
  isPlaying: boolean;
  progress: number;
  onPlayPreview: (preview: ActivePreview) => void;
}

export function SlideTopSong({
  data,
  activePreview,
  isPlaying,
  progress,
  onPlayPreview,
}: SlideTopSongProps) {
  const track = data.topTracks[0];
  if (!track) return null;

  const isThisPlaying = isPlaying && activePreview?.url === track.previewUrl;

  return (
    <div className="relative h-full w-full flex flex-col justify-between p-7 sm:p-10 overflow-hidden bg-[#0a122a] text-white">
      {/* Electric Cobalt + Acid Cyan Glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-[#00f5d4]/30 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 w-80 h-80 rounded-full bg-[#3a86ff]/35 blur-[110px]" />
      <div className="pointer-events-none absolute inset-0 bg-grain opacity-45" />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 pt-8 flex items-center justify-between"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00f5d4]/15 border border-[#00f5d4]/40 text-xs font-mono uppercase tracking-widest text-[#00f5d4]">
          <Flame className="w-3.5 h-3.5" />
          #1 Anthem
        </span>
        {track.peakMonth && (
          <span className="text-xs font-mono text-zinc-300">Peak: {track.peakMonth}</span>
        )}
      </motion.div>

      {/* Spinning Vinyl + Sleeve Hero */}
      <div className="relative z-10 my-auto flex flex-col items-center text-center space-y-6">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="relative flex items-center justify-center pr-10"
        >
          {/* Vinyl Disc sliding out to the right */}
          <motion.div
            initial={{ x: -30, opacity: 0 }}
            animate={{ x: 46, opacity: 1 }}
            transition={{ delay: 0.25, duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-zinc-950 border border-white/15 shadow-2xl flex items-center justify-center"
          >
            <div
              className={`w-full h-full rounded-full flex items-center justify-center ${
                isThisPlaying ? 'animate-vinyl' : 'animate-vinyl-paused'
              }`}
              style={{
                background:
                  'repeating-radial-gradient(circle at center, #111 0px, #111 3px, #1e1e24 4px, #111 5px)',
              }}
            >
              <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#00f5d4] to-[#3a86ff] flex items-center justify-center border-4 border-zinc-900">
                <div className="w-3 h-3 rounded-full bg-zinc-950" />
              </div>
            </div>
          </motion.div>

          {/* Album Sleeve */}
          <Artwork
            src={track.imageUrl}
            alt={`${track.name} by ${track.artist}`}
            rounded="rounded-2xl"
            className="relative z-10 w-48 h-48 sm:w-52 sm:h-52 shadow-[0_24px_60px_rgba(0,0,0,0.65)] border border-white/20"
          />
        </motion.div>

        {/* Track Info */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22 }}
          className="space-y-1.5 max-w-sm"
        >
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#00f5d4]">
            Your most played song
          </p>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight leading-tight">
            {track.name}
          </h2>
          <p className="text-base font-semibold text-zinc-300">
            {track.artist}
            {track.album ? <span className="text-zinc-500"> • {track.album}</span> : null}
          </p>
        </motion.div>

        {/* Play Count + Audio Preview Pill */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.36 }}
          className="w-full max-w-xs space-y-3"
        >
          <div className="text-sm font-mono text-zinc-200">
            Played{' '}
            <span className="font-display font-extrabold text-2xl text-[#ccff00] mx-1">
              <CountUp value={track.playcount} />
            </span>{' '}
            times
          </div>

          {track.previewUrl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayPreview({
                  url: track.previewUrl!,
                  title: track.name,
                  artist: track.artist,
                });
              }}
              className="w-full rounded-2xl bg-white/10 hover:bg-white/16 border border-white/18 p-3 flex items-center gap-3 transition cursor-pointer backdrop-blur-md"
            >
              <div className="w-9 h-9 rounded-full bg-[#00f5d4] text-black flex items-center justify-center shrink-0">
                {isThisPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </div>
              <div className="flex-1 text-left">
                <div className="text-xs font-bold text-white flex items-center justify-between">
                  <span>{isThisPlaying ? 'Playing 30s Preview' : 'Listen to 30s Preview'}</span>
                  <Disc3
                    className={`w-3.5 h-3.5 text-[#00f5d4] ${isThisPlaying ? 'animate-vinyl' : ''}`}
                  />
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/15 mt-1.5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#00f5d4] transition-all duration-150"
                    style={{ width: `${isThisPlaying ? Math.max(6, progress * 100) : 0}%` }}
                  />
                </div>
              </div>
            </button>
          )}
        </motion.div>
      </div>

      {/* Footer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.55 }}
        className="relative z-10 text-xs font-mono text-zinc-400 text-center"
      >
        A track so good, once was never enough
      </motion.div>
    </div>
  );
}
