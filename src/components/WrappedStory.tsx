import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { WrappedData } from '../types/wrapped';
import { useAudioPreview } from '../hooks/useAudioPreview';
import { SlideIntro } from './slides/SlideIntro';
import { SlideMinutes } from './slides/SlideMinutes';
import { SlideRhythm } from './slides/SlideRhythm';
import { SlideGenres } from './slides/SlideGenres';
import { SlideAuraPersonality } from './slides/SlideAuraPersonality';
import { SlideTopArtist } from './slides/SlideTopArtist';
import { SlideTopArtistsList } from './slides/SlideTopArtistsList';
import { SlideTopSong } from './slides/SlideTopSong';
import { SlideTopTracksAlbums } from './slides/SlideTopTracksAlbums';
import { SlideSummaryCard } from './slides/SlideSummaryCard';

interface WrappedStoryProps {
  data: WrappedData;
  onExit: () => void;
}

const SLIDE_DURATIONS_MS = [
  6500, // 0: Intro
  7500, // 1: Minutes
  8500, // 2: Rhythm & Streak
  7500, // 3: Genres
  9000, // 4: Aura & Personality
  9500, // 5: Top Artist #1
  9500, // 6: Top 5 Artists
  10000, // 7: Top Song #1
  10000, // 8: Top 5 Songs & Albums
  0, // 9: Shareable Card (stay until user interacts)
];

const TOTAL_SLIDES = SLIDE_DURATIONS_MS.length;

export function WrappedStory({ data, onExit }: WrappedStoryProps) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [slideProgress, setSlideProgress] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const audio = useAudioPreview();

  const goToSlide = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, nextIndex));
      setDirection(clamped >= slideIndex ? 1 : -1);
      setSlideIndex(clamped);
      setSlideProgress(0);
    },
    [slideIndex]
  );

  const goNext = useCallback(() => {
    if (slideIndex < TOTAL_SLIDES - 1) {
      goToSlide(slideIndex + 1);
    }
  }, [goToSlide, slideIndex]);

  const goPrev = useCallback(() => {
    if (slideIndex > 0) {
      goToSlide(slideIndex - 1);
    }
  }, [goToSlide, slideIndex]);

  // Auto-advance timer
  useEffect(() => {
    const duration = SLIDE_DURATIONS_MS[slideIndex];
    if (!duration || isPaused) return;

    const tickMs = 50;
    const step = tickMs / duration;
    const interval = window.setInterval(() => {
      setSlideProgress((prev) => {
        const next = prev + step;
        if (next >= 1) {
          window.clearInterval(interval);
          if (slideIndex < TOTAL_SLIDES - 1) {
            setDirection(1);
            setSlideIndex((idx) => Math.min(TOTAL_SLIDES - 1, idx + 1));
            return 0;
          }
          return 1;
        }
        return next;
      });
    }, tickMs);

    return () => window.clearInterval(interval);
  }, [slideIndex, isPaused]);

  // Smart audio preview cueing per slide
  useEffect(() => {
    const topArtist = data.topArtists[0];
    const topTrack = data.topTracks[0];
    const secondTrack = data.topTracks[1];

    if (slideIndex === 0 && topTrack?.previewUrl) {
      audio.playPreview({
        url: topTrack.previewUrl,
        title: topTrack.name,
        artist: topTrack.artist,
      });
    } else if (slideIndex === 5 && topArtist?.previewUrl) {
      audio.playPreview({
        url: topArtist.previewUrl,
        title: topArtist.previewTrackName ?? topArtist.topTrackName ?? topArtist.name,
        artist: topArtist.name,
      });
    } else if (slideIndex === 7 && topTrack?.previewUrl) {
      audio.playPreview({
        url: topTrack.previewUrl,
        title: topTrack.name,
        artist: topTrack.artist,
      });
    } else if (slideIndex === 8 && secondTrack?.previewUrl && audio.active?.url !== secondTrack.previewUrl) {
      // Keep current track playing unless nothing is playing
      if (!audio.isPlaying) {
        audio.playPreview({
          url: secondTrack.previewUrl,
          title: secondTrack.name,
          artist: secondTrack.artist,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slideIndex]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      } else if (e.key === 'm' || e.key === 'M') {
        audio.toggleMute();
      } else if (e.key === 'Escape') {
        audio.stopPreview();
        onExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [audio, goNext, goPrev, onExit]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (slideIndex === TOTAL_SLIDES - 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.3) {
      goPrev();
    } else {
      goNext();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  const renderSlide = () => {
    switch (slideIndex) {
      case 0:
        return <SlideIntro data={data} />;
      case 1:
        return <SlideMinutes data={data} />;
      case 2:
        return <SlideRhythm data={data} />;
      case 3:
        return <SlideGenres data={data} />;
      case 4:
        return <SlideAuraPersonality data={data} />;
      case 5:
        return (
          <SlideTopArtist
            data={data}
            activePreview={audio.active}
            isPlaying={audio.isPlaying}
            onPlayPreview={audio.playPreview}
          />
        );
      case 6:
        return (
          <SlideTopArtistsList
            data={data}
            activePreview={audio.active}
            isPlaying={audio.isPlaying}
            onPlayPreview={audio.playPreview}
          />
        );
      case 7:
        return (
          <SlideTopSong
            data={data}
            activePreview={audio.active}
            isPlaying={audio.isPlaying}
            progress={audio.progress}
            onPlayPreview={audio.playPreview}
          />
        );
      case 8:
        return (
          <SlideTopTracksAlbums
            data={data}
            activePreview={audio.active}
            isPlaying={audio.isPlaying}
            onPlayPreview={audio.playPreview}
          />
        );
      case 9:
        return (
          <SlideSummaryCard
            data={data}
            onRestart={() => goToSlide(0)}
            onBackToHome={() => {
              audio.stopPreview();
              onExit();
            }}
          />
        );
      default:
        return null;
    }
  };

  // Ambient outer backdrop color synced with aura
  const [c1, c2] = data.aura.colors;

  return (
    <div className="relative min-h-screen w-full bg-[#050507] flex items-center justify-center sm:p-6 overflow-hidden select-none">
      {/* Desktop Ambient Aura Backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden hidden sm:block">
        <div
          className="absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full blur-[160px] opacity-25"
          style={{ backgroundColor: c1 }}
        />
        <div
          className="absolute -bottom-32 right-1/4 w-[520px] h-[520px] rounded-full blur-[160px] opacity-25"
          style={{ backgroundColor: c2 }}
        />
      </div>

      {/* Left Desktop Nav Button */}
      <button
        type="button"
        onClick={goPrev}
        disabled={slideIndex === 0}
        aria-label="Previous slide"
        className="hidden md:flex items-center justify-center w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-20 disabled:cursor-not-allowed text-white border border-white/15 backdrop-blur-md mr-6 transition cursor-pointer z-20"
      >
        <ChevronLeft className="w-6 h-6" />
      </button>

      {/* Main 9:16 Story Frame */}
      <div
        onClick={handleStageClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative z-10 w-full h-[100dvh] sm:h-[min(860px,92vh)] sm:w-[440px] sm:rounded-[34px] overflow-hidden shadow-[0_32px_100px_rgba(0,0,0,0.85)] sm:border sm:border-white/15 bg-black"
      >
        {/* Top Segmented Progress Bar + Controls Overlay */}
        <div className="pointer-events-none absolute top-0 inset-x-0 z-30 px-4 pt-3.5 pb-5 bg-gradient-to-b from-black/75 via-black/30 to-transparent">
          {/* Progress Segments */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto flex gap-1.5 mb-2.5"
          >
            {SLIDE_DURATIONS_MS.map((_, i) => {
              const fill =
                i < slideIndex ? 100 : i === slideIndex ? Math.min(100, slideProgress * 100) : 0;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={`Jump to slide ${i + 1}`}
                  onClick={() => goToSlide(i)}
                  className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden cursor-pointer hover:bg-white/40 transition"
                >
                  <div
                    className="h-full bg-white rounded-full transition-[width] duration-75"
                    style={{
                      width: `${
                        i === slideIndex && SLIDE_DURATIONS_MS[i] === 0 ? 100 : fill
                      }%`,
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Controls Row */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-mono font-bold text-white/95 truncate">
                @{data.user.username}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/15 text-white/90">
                {slideIndex + 1}/{TOTAL_SLIDES}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Mute / Sound Preview Toggle */}
              <button
                type="button"
                onClick={audio.toggleMute}
                aria-label={audio.isMuted ? 'Unmute audio preview' : 'Mute audio preview'}
                title={audio.active ? `Preview: ${audio.active.title}` : 'Toggle audio preview'}
                className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-white/15 text-white text-[11px] font-mono transition cursor-pointer backdrop-blur-md"
              >
                {audio.isMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-[#ccff00]" />
                )}
                {audio.isPlaying && !audio.isMuted && (
                  <span className="hidden sm:inline max-w-[85px] truncate text-[10px]">
                    {audio.active?.title}
                  </span>
                )}
              </button>

              {/* Pause / Resume Auto-Advance */}
              {SLIDE_DURATIONS_MS[slideIndex] > 0 && (
                <button
                  type="button"
                  onClick={() => setIsPaused((p) => !p)}
                  aria-label={isPaused ? 'Resume story' : 'Pause story'}
                  className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-white/15 text-white flex items-center justify-center transition cursor-pointer backdrop-blur-md"
                >
                  {isPaused ? (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  )}
                </button>
              )}

              {/* Close */}
              <button
                type="button"
                onClick={() => {
                  audio.stopPreview();
                  onExit();
                }}
                aria-label="Exit Wrapped"
                className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-white/15 text-white flex items-center justify-center transition cursor-pointer backdrop-blur-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Animated Slide Content */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={slideIndex}
            initial={{ opacity: 0, x: direction > 0 ? 48 : -48, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: direction > 0 ? -48 : 48, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full"
          >
            {renderSlide()}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Right Desktop Nav Button */}
      <button
        type="button"
        onClick={goNext}
        disabled={slideIndex === TOTAL_SLIDES - 1}
        aria-label="Next slide"
        className="hidden md:flex items-center justify-center w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-20 disabled:cursor-not-allowed text-white border border-white/15 backdrop-blur-md ml-6 transition cursor-pointer z-20"
      >
        <ChevronRight className="w-6 h-6" />
      </button>
    </div>
  );
}
