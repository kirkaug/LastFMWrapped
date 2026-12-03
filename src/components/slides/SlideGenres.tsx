import { motion } from 'framer-motion';
import { Layers } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';

interface SlideProps {
  data: WrappedData;
}

export function SlideGenres({ data }: SlideProps) {
  const genres = data.topGenres.slice(0, 6);
  const maxPct = Math.max(...genres.map((g) => g.percentage), 1);

  return (
    <div className="relative h-full w-full flex flex-col justify-between p-7 sm:p-10 overflow-hidden bg-[#160b29] text-white">
      {/* Bold poster graphic */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#ff4d8d]/30 blur-[90px]" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#00f5d4]/25 blur-[90px]" />
      <div className="pointer-events-none absolute inset-0 bg-grain opacity-40" />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 pt-8"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-mono uppercase tracking-widest text-[#ff70a6]">
          <Layers className="w-3.5 h-3.5" />
          Sonic DNA
        </span>
      </motion.div>

      {/* Main Content */}
      <div className="relative z-10 my-auto space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <p className="text-sm text-zinc-300">Your top genre this period was</p>
          <h2
            className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight mt-1"
            style={{ color: genres[0]?.color ?? '#ccff00' }}
          >
            {genres[0]?.name ?? 'Eclectic'}
          </h2>
        </motion.div>

        {/* Kinetic Horizontal Stacked Bars */}
        <div className="space-y-3">
          {genres.map((genre, idx) => {
            const widthPct = Math.max(24, Math.round((genre.percentage / maxPct) * 100));
            return (
              <motion.div
                key={genre.name}
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.18 + idx * 0.08, duration: 0.45 }}
                className="space-y-1"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-white flex items-center gap-2">
                    <span className="text-zinc-400">0{idx + 1}</span>
                    <span className="text-sm font-sans font-bold">{genre.name}</span>
                  </span>
                  <span className="text-zinc-300">{genre.percentage}%</span>
                </div>
                <div className="h-7 w-full rounded-xl bg-white/[0.06] overflow-hidden p-1">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${widthPct}%` }}
                    transition={{
                      delay: 0.25 + idx * 0.09,
                      duration: 0.7,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="h-full rounded-lg flex items-center justify-end pr-2.5"
                    style={{ backgroundColor: genre.color }}
                  >
                    <span className="text-[10px] font-mono font-bold text-black/80">
                      {idx === 0 ? 'DOMINANT' : ''}
                    </span>
                  </motion.div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="relative z-10 text-xs font-mono text-zinc-400"
      >
        Synthesized from Last.fm community genre tags across your top artists
      </motion.div>
    </div>
  );
}
