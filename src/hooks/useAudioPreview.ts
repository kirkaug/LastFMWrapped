import { useCallback, useEffect, useRef, useState } from 'react';

export interface ActivePreview {
  url: string;
  title: string;
  artist: string;
}

export function useAudioPreview() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const [active, setActive] = useState<ActivePreview | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1

  // Initialize single shared audio element
  useEffect(() => {
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    audio.volume = 0.65;
    audioRef.current = audio;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      setIsPlaying(false);
      setProgress(0);
    };
    const onTimeUpdate = () => {
      if (audio.duration && isFinite(audio.duration)) {
        setProgress(audio.currentTime / audio.duration);
      }
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('timeupdate', onTimeUpdate);

    return () => {
      if (fadeTimerRef.current) window.clearInterval(fadeTimerRef.current);
      audio.pause();
      audio.src = '';
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('timeupdate', onTimeUpdate);
    };
  }, []);

  const fadeToVolume = useCallback((target: number, durationMs = 450, onDone?: () => void) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeTimerRef.current) window.clearInterval(fadeTimerRef.current);

    const startVol = audio.volume;
    const steps = 15;
    const stepMs = durationMs / steps;
    let currentStep = 0;

    fadeTimerRef.current = window.setInterval(() => {
      currentStep++;
      const ratio = Math.min(1, currentStep / steps);
      audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * ratio));
      if (currentStep >= steps) {
        if (fadeTimerRef.current) window.clearInterval(fadeTimerRef.current);
        fadeTimerRef.current = null;
        onDone?.();
      }
    }, stepMs);
  }, []);

  const playPreview = useCallback(
    (preview: ActivePreview) => {
      const audio = audioRef.current;
      if (!audio || !preview.url) return;

      // Toggle pause/play if clicking the same active track
      if (active?.url === preview.url) {
        if (audio.paused) {
          audio.volume = isMuted ? 0 : 0.65;
          audio.play().catch(() => {});
        } else {
          audio.pause();
        }
        return;
      }

      setActive(preview);
      setProgress(0);
      audio.pause();
      audio.src = preview.url;
      audio.currentTime = 0;
      audio.volume = 0;

      audio
        .play()
        .then(() => {
          fadeToVolume(isMuted ? 0 : 0.65, 500);
        })
        .catch(() => {
          setIsPlaying(false);
        });
    },
    [active?.url, fadeToVolume, isMuted]
  );

  const stopPreview = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    fadeToVolume(0, 260, () => {
      audio.pause();
      setIsPlaying(false);
    });
  }, [fadeToVolume]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      const audio = audioRef.current;
      if (audio) {
        audio.volume = next ? 0 : 0.65;
      }
      return next;
    });
  }, []);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !active) return;
    if (audio.paused) {
      audio.volume = isMuted ? 0 : 0.65;
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [active, isMuted]);

  return {
    active,
    isPlaying,
    isMuted,
    progress,
    playPreview,
    stopPreview,
    toggleMute,
    togglePlayPause,
  };
}
