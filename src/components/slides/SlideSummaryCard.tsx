import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, Download, RotateCcw, Sparkles } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';
import {
  downloadWrappedCard,
  getCardThemes,
  type CardFormatId,
  type CardThemeId,
} from '../../utils/cardExporter';
import { Artwork } from '../Artwork';

interface SlideSummaryCardProps {
  data: WrappedData;
  onRestart: () => void;
  onBackToHome: () => void;
}

export function SlideSummaryCard({ data, onRestart, onBackToHome }: SlideSummaryCardProps) {
  const themes = getCardThemes(data);
  const [themeId, setThemeId] = useState<CardThemeId>('acid');
  const [format, setFormat] = useState<CardFormatId>('story');
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeTheme = themes.find((t) => t.id === themeId) ?? themes[0];

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadWrappedCard(data, themeId, format);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyText = async () => {
    const lines = [
      `🎧 @${data.user.username}'s ${data.timeframe.label} (${data.serviceLabel} Wrapped)`,
      `⏱️ ${data.totalMinutes.toLocaleString()} minutes (${data.totalScrobbles.toLocaleString()} ${data.playUnit})`,
      `👑 Top Artists: ${data.topArtists
        .slice(0, 5)
        .map((a) => a.name)
        .join(', ')}`,
      `🔥 #1 Song: ${data.topTracks[0]?.name ?? '—'} — ${data.topTracks[0]?.artist ?? ''}`,
      `✨ Aura: ${data.aura.title} | ${data.personality.archetype} (${data.personality.code})`,
      `⚡ Longest Streak: ${data.timeAnalytics.longestStreak.days} days`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard denial
    }
  };

  const isLight = themeId === 'editorial';

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="relative h-full w-full flex flex-col justify-between p-5 sm:p-7 overflow-y-auto no-scrollbar bg-[#09090b] text-white"
    >
      {/* Top Bar */}
      <div className="pt-14 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ccff00]/15 border border-[#ccff00]/35 text-[11px] font-mono uppercase tracking-widest text-[#ccff00]">
          <Sparkles className="w-3 h-3" />
          Shareable Card
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/18 text-[11px] font-semibold transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            Replay
          </button>
          <button
            type="button"
            onClick={onBackToHome}
            className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/18 text-[11px] font-semibold transition cursor-pointer"
          >
            New User
          </button>
        </div>
      </div>

      {/* Live Preview Poster Card */}
      <motion.div
        layout
        className="relative my-3 rounded-[26px] p-5 overflow-hidden border border-white/15 shadow-2xl transition-colors duration-300"
        style={{
          backgroundColor: activeTheme.bg,
          color: activeTheme.text,
        }}
      >
        {/* Ambient Blobs */}
        <div
          className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl"
          style={{ backgroundColor: activeTheme.blobA }}
        />
        <div
          className="pointer-events-none absolute -bottom-16 -left-16 w-48 h-48 rounded-full blur-3xl"
          style={{ backgroundColor: activeTheme.blobB }}
        />

        <div className="relative z-10 space-y-4">
          {/* Card Header */}
          <div className="flex items-center justify-between">
            <div>
              <div
                className="text-[10px] font-mono font-bold uppercase tracking-widest"
                style={{ color: activeTheme.accent }}
              >
                {data.serviceLabel} Wrapped • {data.timeframe.shortLabel}
              </div>
              <div className="font-display font-extrabold text-xl leading-tight">
                @{data.user.username}
              </div>
            </div>
            <Artwork
              src={data.topArtists[0]?.imageUrl || data.topTracks[0]?.imageUrl}
              alt={data.topArtists[0]?.name ?? 'Top Artist'}
              rounded="rounded-xl"
              className="w-12 h-12 shadow-md border border-white/20"
            />
          </div>

          {/* Highlight Metrics */}
          <div className="grid grid-cols-3 gap-2">
            <div
              className="rounded-xl p-2.5"
              style={{ backgroundColor: activeTheme.surface }}
            >
              <div className="text-[9px] font-mono uppercase" style={{ color: activeTheme.muted }}>
                Minutes
              </div>
              <div
                className="font-display font-extrabold text-base leading-tight mt-0.5"
                style={{ color: activeTheme.accent }}
              >
                {data.totalMinutes.toLocaleString()}
              </div>
            </div>
            <div
              className="rounded-xl p-2.5"
              style={{ backgroundColor: activeTheme.surface }}
            >
              <div className="text-[9px] font-mono uppercase" style={{ color: activeTheme.muted }}>
                Top Genre
              </div>
              <div className="font-display font-extrabold text-sm leading-tight mt-0.5 truncate">
                {data.topGenres[0]?.name ?? 'Eclectic'}
              </div>
            </div>
            <div
              className="rounded-xl p-2.5"
              style={{ backgroundColor: activeTheme.surface }}
            >
              <div className="text-[9px] font-mono uppercase" style={{ color: activeTheme.muted }}>
                Streak
              </div>
              <div className="font-display font-extrabold text-base leading-tight mt-0.5">
                {data.timeAnalytics.longestStreak.days}d
              </div>
            </div>
          </div>

          {/* Two Columns: Top Artists & Top Songs */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div
              className="rounded-2xl p-3 space-y-1.5"
              style={{ backgroundColor: activeTheme.surface }}
            >
              <div
                className="text-[10px] font-mono font-bold uppercase tracking-wider"
                style={{ color: activeTheme.accent }}
              >
                Top Artists
              </div>
              {data.topArtists.slice(0, 5).map((a, i) => (
                <div key={a.name} className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="font-mono text-[10px] w-3 shrink-0"
                    style={{ color: i === 0 ? activeTheme.accent : activeTheme.muted }}
                  >
                    {i + 1}
                  </span>
                  <span className="font-semibold truncate">{a.name}</span>
                </div>
              ))}
            </div>

            <div
              className="rounded-2xl p-3 space-y-1.5"
              style={{ backgroundColor: activeTheme.surface }}
            >
              <div
                className="text-[10px] font-mono font-bold uppercase tracking-wider"
                style={{ color: activeTheme.accent }}
              >
                Top Songs
              </div>
              {data.topTracks.slice(0, 5).map((t, i) => (
                <div key={`${t.artist}-${t.name}`} className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="font-mono text-[10px] w-3 shrink-0"
                    style={{ color: i === 0 ? activeTheme.accent : activeTheme.muted }}
                  >
                    {i + 1}
                  </span>
                  <span className="font-semibold truncate">{t.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Aura & Archetype Mini Strip */}
          <div
            className="rounded-2xl px-3 py-2.5 flex items-center gap-3"
            style={{ backgroundColor: activeTheme.surface }}
          >
            <div
              className="w-8 h-8 rounded-full shrink-0 border border-white/25"
              style={{
                background: `radial-gradient(circle at 30% 30%, ${data.aura.colors[0]}, ${data.aura.colors[1]}, ${data.aura.colors[2]})`,
              }}
            />
            <div className="min-w-0 flex-1">
              <div
                className="text-[9px] font-mono uppercase tracking-wider truncate"
                style={{ color: activeTheme.accent }}
              >
                {data.aura.title} • {data.personality.code}
              </div>
              <div className="font-display font-bold text-xs truncate">
                {data.personality.archetype}
              </div>
            </div>
            <div
              className={`text-[10px] font-mono shrink-0 ${
                isLight ? 'text-zinc-600' : 'text-zinc-400'
              }`}
            >
              {data.totalScrobbles.toLocaleString()} plays
            </div>
          </div>
        </div>
      </motion.div>

      {/* Customization & Export Controls */}
      <div className="space-y-3 pb-1">
        {/* Theme + Format Pickers */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 flex-nowrap min-w-0">
            {themes.map((t) => {
              const selected = t.id === themeId;
              const shortName =
                t.id === 'acid'
                  ? 'Acid'
                  : t.id === 'aurora'
                    ? 'Aura'
                    : t.id === 'editorial'
                      ? 'Cream'
                      : 'Midnight';
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  className={`px-2 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition cursor-pointer border flex items-center gap-1.5 ${
                    selected
                      ? 'bg-white text-black border-white'
                      : 'bg-white/[0.06] text-zinc-300 border-white/10 hover:bg-white/[0.12]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: t.accent }}
                  />
                  <span>{shortName}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex shrink-0 rounded-xl bg-white/[0.07] p-0.5 border border-white/10 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setFormat('story')}
              className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                format === 'story' ? 'bg-[#ccff00] text-black font-bold' : 'text-zinc-400'
              }`}
            >
              9:16
            </button>
            <button
              type="button"
              onClick={() => setFormat('poster')}
              className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                format === 'poster' ? 'bg-[#ccff00] text-black font-bold' : 'text-zinc-400'
              }`}
            >
              4:5
            </button>
          </div>
        </div>

        {/* Download & Copy Buttons */}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#ccff00] hover:bg-[#dcff4d] disabled:opacity-60 text-black font-display font-extrabold text-sm py-3.5 px-4 transition shadow-[0_0_24px_rgba(204,255,0,0.3)] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>
              {downloading
                ? 'Rendering HD PNG...'
                : `Download PNG (${format === 'story' ? '1080×1920' : '1080×1350'})`}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyText}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white/10 hover:bg-white/16 border border-white/15 text-white font-bold text-xs px-4 py-3.5 transition cursor-pointer"
            title="Copy text summary"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#ccff00]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
