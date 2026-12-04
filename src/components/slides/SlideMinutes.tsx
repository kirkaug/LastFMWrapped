import { motion } from 'framer-motion';
import { Clock, Disc, Music2, Users } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';
import { CountUp } from '../CountUp';

interface SlideProps {
  data: WrappedData;
}

export function SlideMinutes({ data }: SlideProps) {
  return (
    <div className="relative h-full w-full flex flex-col justify-between p-7 sm:p-10 overflow-hidden bg-[#ccff00] text-black">
      {/* Expressive dark graphic accents */}
      <motion.div
        initial={{ x: 120, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.8 }}
        className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full border-[26px] border-black/10"
      />
      <motion.div
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.9 }}
        className="pointer-events-none absolute -bottom-24 -left-16 w-80 h-44 rounded-full bg-black/8 -rotate-12"
      />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="relative z-10 pt-8"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black text-[#ccff00] text-xs font-mono uppercase tracking-widest">
          <Clock className="w-3.5 h-3.5" />
          Time Well Spent
        </span>
      </motion.div>

      {/* Big Stat Hero */}
      <div className="relative z-10 my-auto space-y-6">
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="font-display font-bold text-xl sm:text-2xl leading-snug max-w-xs"
        >
          In {data.timeframe.shortLabel}, your speakers didn&apos;t miss a beat.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.28, duration: 0.55 }}
          className="space-y-1"
        >
          <div className="font-display font-extrabold text-6xl sm:text-7xl tracking-tighter leading-none">
            <CountUp value={data.totalMinutes} durationMs={1300} />
          </div>
          <div className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight uppercase">
            Minutes Listened
          </div>
          <p className="font-mono text-xs sm:text-sm text-black/75 pt-1">
            That&apos;s{' '}
            <strong className="text-black">{data.totalHours.toLocaleString()} hours</strong> ({data.totalDays}{' '}
            non-stop days) across{' '}
            <strong className="text-black">
              {data.totalScrobbles.toLocaleString()} {data.playUnit}
            </strong>
            .
          </p>
        </motion.div>

        {/* 3 Discovery Tiles */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="grid grid-cols-3 gap-2.5 pt-2"
        >
          {[
            { icon: Users, label: 'Artists', val: data.uniqueArtists },
            { icon: Music2, label: 'Tracks', val: data.uniqueTracks },
            { icon: Disc, label: 'Albums', val: data.uniqueAlbums },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl bg-black text-white p-3.5 flex flex-col justify-between shadow-lg"
            >
              <stat.icon className="w-4 h-4 text-[#ccff00] mb-2" />
              <div className="font-display font-extrabold text-xl sm:text-2xl leading-none">
                <CountUp value={stat.val} durationMs={1100} />
              </div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 mt-1">
                {stat.label}
              </div>
            </div>
          ))}
        </motion.div>
      </div>

      {/* Footer note */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="relative z-10 text-xs font-mono text-black/70"
      >
        Avg{' '}
        <strong className="text-black">
          {Math.max(1, Math.round(data.totalScrobbles / Math.max(1, data.uniqueArtists)))}
        </strong>{' '}
        plays per artist discovered
      </motion.div>
    </div>
  );
}
