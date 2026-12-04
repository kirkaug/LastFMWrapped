import { motion } from 'framer-motion';
import { Calendar, Flame, Moon, Sun, Zap } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';
import { CountUp } from '../CountUp';

interface SlideProps {
  data: WrappedData;
}

export function SlideRhythm({ data }: SlideProps) {
  const { timeAnalytics } = data;
  const maxHour = Math.max(...timeAnalytics.hourlyCounts, 1);
  const isNight = timeAnalytics.peakHour >= 20 || timeAnalytics.peakHour <= 4;

  return (
    <div className="relative h-full w-full flex flex-col justify-between p-7 sm:p-9 overflow-hidden bg-gradient-to-b from-[#11132e] via-[#1c1042] to-[#090912] text-white">
      {/* Glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-[#3a86ff]/25 blur-[100px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-72 h-72 rounded-full bg-[#ff4d8d]/20 blur-[100px]" />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 pt-8 flex items-center justify-between"
      >
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-mono uppercase tracking-widest text-[#00f5d4]">
          {isNight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          Listening Rhythm
        </span>
        <span className="text-xs font-mono text-zinc-400">Peak: {timeAnalytics.peakHourLabel}</span>
      </motion.div>

      {/* Main Content */}
      <div className="relative z-10 my-auto space-y-5">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="space-y-1.5"
        >
          <p className="text-xs font-mono uppercase tracking-wider text-zinc-400">
            Your Sound Clock Persona
          </p>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#00f5d4] via-white to-[#ff4d8d]">
            {timeAnalytics.timePersona}
          </h2>
          <p className="text-sm text-zinc-300 leading-relaxed">{timeAnalytics.timePersonaDesc}</p>
        </motion.div>

        {/* 24-Hour Spectrum Bar Chart */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.24 }}
          className="rounded-2xl bg-white/[0.06] border border-white/12 p-4 backdrop-blur-md"
        >
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 mb-3">
            <span>24-HOUR ACTIVITY</span>
            <span className="text-[#00f5d4]">PEAK {timeAnalytics.peakHourLabel}</span>
          </div>
          <div className="h-24 flex items-end gap-[3px]">
            {timeAnalytics.hourlyCounts.map((count, hour) => {
              const pct = Math.max(8, Math.round((count / maxHour) * 100));
              const isPeak = hour === timeAnalytics.peakHour;
              return (
                <motion.div
                  key={hour}
                  initial={{ height: 0 }}
                  animate={{ height: `${pct}%` }}
                  transition={{ delay: 0.25 + hour * 0.02, duration: 0.45, ease: 'easeOut' }}
                  title={`${hour}:00 — ${count} ${data.playUnit}`}
                  className={`flex-1 rounded-t-sm ${
                    isPeak
                      ? 'bg-[#ccff00] shadow-[0_0_12px_rgba(204,255,0,0.75)]'
                      : count / maxHour > 0.65
                        ? 'bg-gradient-to-t from-[#3a86ff] to-[#00f5d4]'
                        : 'bg-white/25'
                  }`}
                />
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] font-mono text-zinc-400 mt-2">
            <span>12a</span>
            <span>6a</span>
            <span>12p</span>
            <span>6p</span>
            <span>11p</span>
          </div>
        </motion.div>

        {/* Streak & Peak Stats Grid */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="grid grid-cols-2 gap-3"
        >
          <div className="rounded-2xl bg-gradient-to-br from-[#ff4d8d]/25 to-[#ff9f1c]/15 border border-[#ff4d8d]/30 p-4">
            <div className="flex items-center gap-1.5 text-xs font-mono text-pink-200 mb-1">
              <Flame className="w-3.5 h-3.5 text-[#ff9f1c]" />
              Longest Streak
            </div>
            <div className="font-display font-extrabold text-3xl leading-none">
              <CountUp value={timeAnalytics.longestStreak.days} />{' '}
              <span className="text-base font-bold text-pink-200">days</span>
            </div>
            <div className="text-[11px] font-mono text-zinc-300 mt-1.5">
              {timeAnalytics.longestStreak.startDate} – {timeAnalytics.longestStreak.endDate}
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.06] border border-white/12 p-4">
            <div className="flex items-center gap-1.5 text-xs font-mono text-cyan-200 mb-1">
              <Zap className="w-3.5 h-3.5 text-[#ccff00]" />
              Biggest Day
            </div>
            <div className="font-display font-extrabold text-3xl leading-none">
              <CountUp value={timeAnalytics.peakDay.scrobbles} />{' '}
              <span className="text-base font-bold text-zinc-300">plays</span>
            </div>
            <div className="text-[11px] font-mono text-zinc-300 mt-1.5 truncate">
              {timeAnalytics.peakDay.dateLabel}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom strip */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.55 }}
        className="relative z-10 flex items-center justify-between text-xs font-mono text-zinc-300 border-t border-white/10 pt-3"
      >
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-[#00f5d4]" />
          Top Day: <strong className="text-white">{timeAnalytics.peakWeekday}</strong>
        </span>
        <span>
          Top Month: <strong className="text-[#ccff00]">{timeAnalytics.peakMonth}</strong>
        </span>
      </motion.div>
    </div>
  );
}
