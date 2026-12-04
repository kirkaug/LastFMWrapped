import { useState } from 'react';
import { motion } from 'framer-motion';
import { Disc, Music2, Pause, Play } from 'lucide-react';
import type { WrappedData } from '../../types/wrapped';
import type { ActivePreview } from '../../hooks/useAudioPreview';
import { Artwork } from '../Artwork';

interface SlideTopTracksAlbumsProps {
  data: WrappedData;
  activePreview: ActivePreview | null;
  isPlaying: boolean;
  onPlayPreview: (preview: ActivePreview) => void;
}

export function SlideTopTracksAlbums({
  data,
  activePreview,
  isPlaying,
  onPlayPreview,
}: SlideTopTracksAlbumsProps) {
  const [tab, setTab] = useState<'tracks' | 'albums'>('tracks');

  return (
    <div className="relative h-full w-full flex flex-col justify-between p-7 sm:p-9 overflow-hidden bg-gradient-to-br from-[#18181b] via-[#1f1235] to-[#0f172a] text-white">
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#ff9f1c]/25 blur-[95px]" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#c77dff]/25 blur-[95px]" />

      {/* Header + Switcher */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 pt-14 flex items-center justify-between gap-2"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="inline-flex rounded-full bg-white/10 p-1 border border-white/15 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setTab('tracks')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              tab === 'tracks' ? 'bg-[#ccff00] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Music2 className="w-3.5 h-3.5" />
            Top Songs
          </button>
          <button
            type="button"
            onClick={() => setTab('albums')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              tab === 'albums' ? 'bg-[#ccff00] text-black' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Disc className="w-3.5 h-3.5" />
            Top Albums
          </button>
        </div>

        <span className="text-xs font-mono text-zinc-400">TOP 5</span>
      </motion.div>

      {/* Body */}
      <div className="relative z-10 my-auto space-y-4">
        <h2 className="font-display font-extrabold text-3xl tracking-tight">
          {tab === 'tracks' ? 'Songs on endless repeat.' : 'Records that defined your year.'}
        </h2>

        {tab === 'tracks' ? (
          <div className="space-y-2.5">
            {data.topTracks.slice(0, 5).map((track, idx) => {
              const isThisPlaying = isPlaying && activePreview?.url === track.previewUrl;
              return (
                <motion.div
                  key={`${track.artist}-${track.name}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  onClick={(e) => {
                    if (!track.previewUrl) return;
                    e.stopPropagation();
                    onPlayPreview({
                      url: track.previewUrl,
                      title: track.name,
                      artist: track.artist,
                    });
                  }}
                  className={`rounded-2xl p-2.5 flex items-center gap-3 border transition ${
                    isThisPlaying
                      ? 'bg-[#ccff00]/18 border-[#ccff00]/60'
                      : 'bg-white/[0.06] hover:bg-white/[0.11] border-white/10'
                  } ${track.previewUrl ? 'cursor-pointer' : ''}`}
                >
                  <span className="font-display font-extrabold text-lg w-5 text-center text-zinc-400">
                    {idx + 1}
                  </span>
                  <Artwork
                    src={track.imageUrl}
                    alt={track.name}
                    rounded="rounded-xl"
                    className="w-11 h-11 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-display font-bold text-sm text-white truncate">
                      {track.name}
                    </div>
                    <div className="text-xs text-zinc-400 truncate">{track.artist}</div>
                  </div>
                  <div className="text-right shrink-0 mr-1">
                    <div className="text-xs font-mono font-bold text-[#ccff00]">
                      {track.playcount.toLocaleString()}
                    </div>
                    <div className="text-[10px] font-mono text-zinc-500">plays</div>
                  </div>
                  {track.previewUrl && (
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                        isThisPlaying ? 'bg-[#ccff00] text-black' : 'bg-white/12 text-white'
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
        ) : (
          <div className="space-y-2.5">
            {data.topAlbums.slice(0, 5).map((album, idx) => (
              <motion.div
                key={`${album.artist}-${album.name}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.06 }}
                className="rounded-2xl p-2.5 flex items-center gap-3 bg-white/[0.06] border border-white/10"
              >
                <span className="font-display font-extrabold text-lg w-5 text-center text-zinc-400">
                  {idx + 1}
                </span>
                <Artwork
                  src={album.imageUrl}
                  alt={album.name}
                  rounded="rounded-xl"
                  className="w-12 h-12 shrink-0 shadow-md"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-display font-bold text-sm text-white truncate">
                    {album.name}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">{album.artist}</div>
                </div>
                <div className="text-right shrink-0 pr-1">
                  <div className="text-xs font-mono font-bold text-[#00f5d4]">
                    {album.playcount.toLocaleString()}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500">{data.playUnit}</div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="relative z-10 text-xs font-mono text-zinc-400">
        {tab === 'tracks'
          ? 'Tap any song to preview • Switch to Albums above'
          : 'Your most spun full-length albums'}
      </div>
    </div>
  );
}
