import { motion } from 'framer-motion';
import { Disc3, Sparkles } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';
import { Artwork } from '../Artwork';

interface SlideProps {
  data: WrappedData;
}

export function SlideIntro({ data }: SlideProps) {
  return (
    <div className="relative h-full w-full flex flex-col justify-between p-7 sm:p-10 overflow-hidden bg-[#0b0b0f] text-white">
      {/* Bold geometric ribbons */}
      <motion.div
        initial={{ scale: 0.7, opacity: 0, rotate: -18 }}
        animate={{ scale: 1, opacity: 1, rotate: -10 }}
        transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-[48px] bg-gradient-to-br from-[#ccff00] via-[#00f5d4] to-[#00bbf9] opacity-85 blur-[2px]"
      />
      <motion.div
        initial={{ scale: 0.6, opacity: 0, rotate: 24 }}
        animate={{ scale: 1, opacity: 0.9, rotate: 14 }}
        transition={{ duration: 0.95, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -bottom-28 -left-24 w-80 h-80 rounded-full bg-gradient-to-tr from-[#ff4d8d] via-[#9b5de5] to-[#3a86ff] opacity-80 blur-[12px]"
      />
      <div className="pointer-events-none absolute inset-0 bg-grain opacity-50" />

      {/* Top Tag */}
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.12 }}
        className="relative z-10 flex items-center gap-2 pt-8"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/50 border border-white/15 backdrop-blur-md text-xs font-mono uppercase tracking-widest text-[#ccff00]">
          <Sparkles className="w-3.5 h-3.5" />
          {data.serviceLabel} Wrapped
        </span>
        {data.isDemo && (
          <span className="px-2.5 py-1 rounded-full bg-[#ff4d8d]/25 border border-[#ff4d8d]/40 text-[11px] font-mono text-pink-200">
            DEMO
          </span>
        )}
      </motion.div>

      {/* Main Center Title */}
      <div className="relative z-10 space-y-5 my-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.5 }}
          className="flex items-center gap-3.5"
        >
          <Artwork
            src={data.user.avatarUrl}
            alt={data.user.username}
            rounded="rounded-full"
            className="w-14 h-14 border-2 border-[#ccff00] shadow-lg"
          />
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-zinc-300">
              Starring
            </p>
            <p className="font-display font-bold text-xl text-white">@{data.user.username}</p>
          </div>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="font-display font-extrabold text-5xl sm:text-6xl leading-[0.94] tracking-tight"
        >
          Your{' '}
          <span className="text-[#ccff00] inline-block">{data.timeframe.shortLabel}</span>
          <br />
          in Sound.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.48 }}
          className="text-zinc-200 text-base sm:text-lg max-w-sm leading-relaxed"
        >
          Every late-night replay, every new obsession, every streak—distilled from{' '}
          <span className="font-bold text-white">
            {data.totalScrobbles.toLocaleString()} {data.playUnit}
          </span>
          .
        </motion.p>
      </div>

      {/* Bottom Cue */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="relative z-10 flex items-center justify-between text-xs font-mono text-zinc-300/90"
      >
        <span className="inline-flex items-center gap-1.5">
          <Disc3 className="w-4 h-4 text-[#ccff00] animate-vinyl" />
          Sound on for 30s previews
        </span>
        <span className="uppercase tracking-widest text-white/80">Tap right →</span>
      </motion.div>
    </div>
  );
}
