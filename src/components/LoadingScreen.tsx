import { motion } from 'framer-motion';
import { Disc3, FastForward } from 'lucide-react';
import type { LoadProgress } from '../types/wrapped';

interface LoadingScreenProps {
  username: string;
  serviceName: string;
  playUnit: string;
  timeframeLabel: string;
  progress: LoadProgress;
  onSkipDeepScan: () => void;
}

export function LoadingScreen({
  username,
  serviceName,
  playUnit,
  timeframeLabel,
  progress,
  onSkipDeepScan,
}: LoadingScreenProps) {
  return (
    <div className="relative min-h-screen w-full bg-[#09090b] text-white flex flex-col items-center justify-center px-6 overflow-hidden">
      {/* Glow */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-gradient-to-tr from-[#ccff00]/25 via-[#00f5d4]/20 to-[#ff4d8d]/25 blur-[130px] animate-aura" />
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative z-10 w-full max-w-md text-center space-y-6"
      >
        <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-[#ccff00]/30 animate-ping" />
          <div className="w-20 h-20 rounded-full bg-zinc-900 border border-white/15 flex items-center justify-center shadow-2xl">
            <Disc3 className="w-10 h-10 text-[#ccff00] animate-vinyl" />
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#ccff00]">
            {serviceName} • {timeframeLabel}
          </p>
          <h2 className="font-display font-extrabold text-3xl tracking-tight">
            Unwrapping @{username}
          </h2>
          <p className="text-sm text-zinc-400">{progress.stage}</p>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#ccff00] via-[#00f5d4] to-[#ff4d8d]"
              initial={{ width: '5%' }}
              animate={{ width: `${Math.max(5, Math.min(100, progress.percent))}%` }}
              transition={{ duration: 0.35 }}
            />
          </div>
          <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
            <span className="truncate pr-2">{progress.detail}</span>
            <span className="text-white font-bold">{progress.percent}%</span>
          </div>
        </div>

        {progress.canSkipDeepScan && (
          <button
            type="button"
            onClick={onSkipDeepScan}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-semibold text-zinc-200 transition cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5 text-[#ccff00]" />
            <span>Generate now with loaded {playUnit}</span>
          </button>
        )}
      </motion.div>
    </div>
  );
}
