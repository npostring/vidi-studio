import { useCallback, useEffect, useRef } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { ensureMediaAudioGraph, isPlaybackAbortError } from '../core/audio/audioContextUtils';
import { clampToPlaybackRange, getRangeGain, type PlaybackRange } from '../core/audio/audioFade';
import { clamp01 } from '../utils/number';

type PlayHint = { playing: boolean; key: number } | null;
type SeekHint = { dir: 'fwd' | 'bwd'; amount: number; key: number } | null;

type UsePlaybackTransportArgs = {
  isPlayingRef: MutableRefObject<boolean>; isExporting: boolean; volume: number; isMuted: boolean;
  audioRef: MutableRefObject<HTMLAudioElement | null>; audioCtxRef: MutableRefObject<AudioContext | null>;
  audioGainRef: MutableRefObject<GainNode | null>; playbackRangeRef: MutableRefObject<PlaybackRange>;
  audioDurationRef: MutableRefObject<number>; introDelayRef: MutableRefObject<number>;
  videoTimeRef: MutableRefObject<number>; isIntroPhaseRef: MutableRefObject<boolean>;
  introStartWallRef: MutableRefObject<number>; playHintTimerRef: MutableRefObject<number | null>;
  seekHintTimerRef: MutableRefObject<number | null>; previewClickTimerRef: MutableRefObject<number | null>;
  togglePlayRef: MutableRefObject<(() => void) | null>;
  clearPreviewClickTimer: () => void; togglePreviewMaximize: () => void;
  setIsPlaying: Dispatch<SetStateAction<boolean>>; setCurrentTime: Dispatch<SetStateAction<number>>;
  setPlayHint: Dispatch<SetStateAction<PlayHint>>; setSeekHint: Dispatch<SetStateAction<SeekHint>>;
  setStatusMessage: (message: string) => void; reportError: (context: string, error: unknown) => void;
  playbackBlockedText: string; previewClickDelayMs: number;
};

export const usePlaybackTransport = ({
  isPlayingRef, isExporting, volume, isMuted, audioRef, audioCtxRef, audioGainRef,
  playbackRangeRef, audioDurationRef, introDelayRef, videoTimeRef, isIntroPhaseRef,
  introStartWallRef, playHintTimerRef, seekHintTimerRef, previewClickTimerRef, togglePlayRef,
  clearPreviewClickTimer, togglePreviewMaximize, setIsPlaying, setCurrentTime, setPlayHint,
  setSeekHint, setStatusMessage, reportError, playbackBlockedText, previewClickDelayMs,
}: UsePlaybackTransportArgs) => {
  const isExportingRef = useRef(isExporting);
  const introUnlockGenerationRef = useRef(0);

  useEffect(() => {
    isExportingRef.current = isExporting;
  }, [isExporting]);

  const updateAudioGain = useCallback((videoTime = videoTimeRef.current) => {
    const baseGain = isMuted ? 0 : volume;
    const gainValue = getRangeGain(videoTime, playbackRangeRef.current, baseGain);
    if (audioGainRef.current) {
      audioGainRef.current.gain.value = gainValue;
    } else if (audioRef.current) {
      audioRef.current.volume = clamp01(gainValue);
    }
  }, [audioGainRef, audioRef, isMuted, playbackRangeRef, videoTimeRef, volume]);

  const showPlayHint = useCallback((playing: boolean) => {
    if (playHintTimerRef.current) window.clearTimeout(playHintTimerRef.current);
    setPlayHint({ playing, key: Date.now() });
    playHintTimerRef.current = window.setTimeout(() => setPlayHint(null), 600);
  }, [playHintTimerRef, setPlayHint]);

  const pausePlayback = useCallback((suppressHint = true) => {
    introUnlockGenerationRef.current += 1;
    clearPreviewClickTimer();
    if (audioRef.current) {
      audioRef.current.muted = false;
      audioRef.current.pause();
    }
    isIntroPhaseRef.current = false;
    if (isPlayingRef.current) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      if (!suppressHint) showPlayHint(false);
    } else {
      setIsPlaying(false);
    }
  }, [audioRef, clearPreviewClickTimer, isIntroPhaseRef, isPlayingRef, setIsPlaying, showPlayHint]);

  const togglePlayInternal = useCallback((suppressHint = false) => {
    if (isExportingRef.current || !audioRef.current) return;
    const audio = audioRef.current;
    if (isPlayingRef.current) {
      pausePlayback(suppressHint);
      return;
    }

    const delay = introDelayRef.current;
    const range = playbackRangeRef.current;
    const hasRange = range.end > range.start;
    const currentTime = videoTimeRef.current;
    const vt = hasRange
      ? (currentTime < range.start || currentTime >= range.end
        ? range.start
        : clampToPlaybackRange(currentTime, range))
      : currentTime;
    videoTimeRef.current = vt;
    setCurrentTime(vt);
    const initialGain = getRangeGain(vt, range, isMuted ? 0 : volume);
    try {
      const ctx = ensureMediaAudioGraph(audio, audioCtxRef, audioGainRef, initialGain);
      if (ctx && ctx.state !== 'running') {
        ctx.resume().catch(err => {
          console.error('AudioContext resume failed:', err);
          reportError('AudioContext resume', err);
        });
      }
    } catch (err) {
      console.warn('WebAudio graph fallback to media element volume:', err);
    }
    updateAudioGain(vt);

    const unlockGeneration = ++introUnlockGenerationRef.current;
    if (vt < delay) {
      isIntroPhaseRef.current = true;
      introStartWallRef.current = performance.now() - vt * 1000;
      audio.pause();
      audio.currentTime = 0;
      // Skip silent unlock when remaining intro time is very short (<= 35ms) to avoid racing with playback start
      if (delay - vt > 0.035) {
        audio.muted = true;
        audio.play()
          .then(() => {
            audio.muted = false;
            if (introUnlockGenerationRef.current === unlockGeneration && isIntroPhaseRef.current) {
              audio.pause();
              audio.currentTime = 0;
            }
          })
          .catch(() => {
            audio.muted = false;
          });
      } else {
        audio.muted = false;
      }
    } else {
      audio.muted = false;
      isIntroPhaseRef.current = false;
      const liveAudioDur = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : audioDurationRef.current;
      const maxAudioTime = liveAudioDur > 0 ? Math.max(0, liveAudioDur - 0.01) : 0;
      audio.currentTime = Math.max(0, Math.min(maxAudioTime, vt - delay));
      audio.play().catch(err => {
        if (isPlaybackAbortError(err)) return;
        console.error('Playback error:', err);
        isPlayingRef.current = false;
        setIsPlaying(false);
        setStatusMessage(playbackBlockedText);
        reportError('Playback start', err);
      });
    }
    isPlayingRef.current = true;
    setIsPlaying(true);
    if (!suppressHint) showPlayHint(true);
  }, [
    audioCtxRef, audioDurationRef, audioGainRef, audioRef, introDelayRef, introStartWallRef,
    isIntroPhaseRef, isMuted, isPlayingRef, pausePlayback, playbackBlockedText,
    playbackRangeRef, reportError, setCurrentTime, setIsPlaying, setStatusMessage,
    showPlayHint, updateAudioGain, videoTimeRef, volume,
  ]);

  const togglePlay = useCallback(() => {
    togglePlayInternal(false);
  }, [togglePlayInternal]);

  useEffect(() => {
    togglePlayRef.current = togglePlay;
  }, [togglePlay, togglePlayRef]);

  const handlePreviewClick = useCallback(() => {
    if (isExportingRef.current || !audioRef.current) return;
    clearPreviewClickTimer();
    if (audioCtxRef.current && audioCtxRef.current.state !== 'running') {
      void audioCtxRef.current.resume().catch(() => {});
    }
    // Show the hint and toggle playback together once the 300ms single-click timer fires, avoiding a flicker on double-click maximize
    previewClickTimerRef.current = window.setTimeout(() => {
      previewClickTimerRef.current = null;
      if (isExportingRef.current) return;
      togglePlayInternal(false);
    }, previewClickDelayMs);
  }, [
    audioCtxRef,
    audioRef,
    clearPreviewClickTimer,
    previewClickDelayMs,
    previewClickTimerRef,
    togglePlayInternal,
  ]);

  const handlePreviewDoubleClick = useCallback(() => {
    clearPreviewClickTimer();
    if (playHintTimerRef.current) {
      window.clearTimeout(playHintTimerRef.current);
      playHintTimerRef.current = null;
    }
    setPlayHint(null);
    togglePreviewMaximize();
  }, [clearPreviewClickTimer, playHintTimerRef, setPlayHint, togglePreviewMaximize]);

  useEffect(() => {
    if (audioRef.current && audioGainRef.current) audioRef.current.volume = 1;
    updateAudioGain();
  }, [audioGainRef, audioRef, updateAudioGain]);

  const seekToVideoTime = useCallback((target: number) => {
    if (isExportingRef.current || !audioRef.current) return;
    introUnlockGenerationRef.current += 1;
    const audio = audioRef.current;
    audio.muted = false;
    const delay = introDelayRef.current;
    const liveAudioDur = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : audioDurationRef.current;
    const totalDur = Math.max(0, liveAudioDur + delay);
    const boundedTarget = Math.max(0, Math.min(totalDur, target));
    const t = Math.min(totalDur, clampToPlaybackRange(boundedTarget, playbackRangeRef.current));
    videoTimeRef.current = t;
    setCurrentTime(t);
    updateAudioGain(t);
    if (t < delay) {
      audio.pause();
      audio.currentTime = 0;
      if (isPlayingRef.current) {
        isIntroPhaseRef.current = true;
        introStartWallRef.current = performance.now() - t * 1000;
      } else {
        isIntroPhaseRef.current = false;
      }
      return;
    }

    isIntroPhaseRef.current = false;
    const audioTarget = Math.max(0, Math.min(liveAudioDur - 0.01, t - delay));
    audio.currentTime = audioTarget;
    if (isPlayingRef.current) {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'running') {
        audioCtxRef.current.resume().catch(err => {
          reportError('AudioContext resume', err);
        });
      }
      audio.play().catch(err => {
        if (isPlaybackAbortError(err)) return;
        isPlayingRef.current = false;
        setIsPlaying(false);
        reportError('Playback seek-resume', err);
      });
    }
  }, [
    audioCtxRef, audioDurationRef, audioRef, introDelayRef, introStartWallRef,
    isIntroPhaseRef, isPlayingRef, playbackRangeRef, reportError, setCurrentTime,
    setIsPlaying, updateAudioGain, videoTimeRef,
  ]);

  const seekBy = useCallback((delta: number) => {
    if (!audioRef.current) return;
    seekToVideoTime(videoTimeRef.current + delta);
  }, [audioRef, seekToVideoTime, videoTimeRef]);

  const showSeekHint = useCallback((dir: 'fwd' | 'bwd', step: number) => {
    if (seekHintTimerRef.current) window.clearTimeout(seekHintTimerRef.current);
    setSeekHint(prev => {
      if (prev && prev.dir === dir) {
        return { dir, amount: prev.amount + step, key: prev.key + 1 };
      }
      return { dir, amount: step, key: Date.now() };
    });
    seekHintTimerRef.current = window.setTimeout(() => setSeekHint(null), 500);
  }, [seekHintTimerRef, setSeekHint]);

  return {
    pausePlayback,
    togglePlay,
    handlePreviewClick,
    handlePreviewDoubleClick,
    seekToVideoTime,
    seekBy,
    showSeekHint,
  };
};
