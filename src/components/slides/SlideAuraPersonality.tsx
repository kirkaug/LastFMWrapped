import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';

interface SlideProps {
  data: WrappedData;
}

export function SlideAuraPersonality({ data }: SlideProps) {
  const { aura, personality } = data;
  const [c1, c2, c3] = aura.colors;

  return (
    <div className="relative h-full w-full flex flex-col justify-between p-7 sm:p-9 overflow-hidden bg-[#09090d] text-white">
      {/* Glowing Audio Aura Background Blobs */}
      <div
        className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full blur-[70px] opacity-65 animate-aura"
        style={{ background: `radial-gradient(circle, ${c1} 0%, transparent 72%)` }}
      />
      <div
        className="pointer-events-none absolute top-28 left-1/3 w-64 h-64 rounded-full blur-[80px] opacity-55 animate-aura-slow"
        style={{ background: `radial-gradient(circle, ${c2} 0%, transparent 72%)` }}
      />
      <div
        className="pointer-events-none absolute bottom-16 right-6 w-60 h-60 rounded-full blur-[85px] opacity-50 animate-aura"
        style={{ background: `radial-gradient(circle, ${c3} 0%, transparent 72%)` }}
      />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 pt-8 flex items-center justify-between"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-mono uppercase tracking-widest text-white">
          <Sparkles className="w-3.5 h-3.5" style={{ color: c1 }} />
          Audio Aura &amp; Personality
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-white/10 font-mono text-xs font-bold tracking-widest">
          {personality.code}
        </span>
      </motion.div>

      {/* Aura Orb + Archetype */}
      <div className="relative z-10 my-auto space-y-5">
        {/* Visual Aura Sphere */}
        <motion.div
          initial={{ scale: 0.75, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center gap-4"
        >
          <div className="relative w-20 h-20 shrink-0 rounded-full p-[2px] bg-white/20 shadow-2xl">
            <div
              className="w-full h-full rounded-full animate-aura"
              style={{
                background: `radial-gradient(circle at 30% 30%, ${c1}, ${c2} 55%, ${c3} 100%)`,
                boxShadow: `0 0 40px ${c1}88`,
              }}
            />
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-zinc-300">
              Your Audio Aura
            </p>
            <p className="font-display font-extrabold text-2xl text-white">{aura.title}</p>
            <div className="flex items-center gap-1.5 mt-1">
              {aura.colors.map((col) => (
                <span
                  key={col}
                  className="w-3.5 h-3.5 rounded-full border border-white/40"
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>
          </div>
        </motion.div>

        {/* Personality Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22 }}
          className="rounded-3xl bg-black/55 border border-white/15 p-5 backdrop-blur-xl space-y-3"
        >
          <div>
            <p
              className="text-xs font-mono uppercase tracking-widest font-bold"
              style={{ color: personality.accentColor }}
            >
              Listening Archetype
            </p>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight mt-0.5">
              {personality.archetype}
            </h2>
            <p className="text-xs font-semibold text-zinc-200 mt-1">{personality.tagline}</p>
          </div>
          <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
            {personality.description}
          </p>

          {/* 4 Trait Meters */}
          <div className="space-y-2.5 pt-2">
            {personality.traits.map((trait, i) => (
              <div key={trait.label} className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono">
                  <span className="text-white font-bold">
                    {trait.label} <span className="text-zinc-400">{trait.score}%</span>
                  </span>
                  <span className="text-zinc-400">{trait.opposite}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${trait.score}%` }}
                    transition={{ delay: 0.35 + i * 0.08, duration: 0.6 }}
                    className="h-full rounded-full"
                    style={{
                      background: `linear-gradient(90deg, ${c1}, ${c2})`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Footer Aura Note */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="relative z-10 text-xs text-zinc-300/90 leading-snug"
      >
        {aura.description}
      </motion.p>
    </div>
  );
}
