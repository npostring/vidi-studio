import { useCallback, useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { isPlaybackAbortError } from '../core/audio/audioContextUtils';
import { clampToPlaybackRange, getRangeGain, type PlaybackRange } from '../core/audio/audioFade';

type PlayHint = { playing: boolean; key: number } | null;
type SeekHint = { dir: 'fwd' | 'bwd'; amount: number; key: number } | null;

type UsePlaybackTransportArgs = {
  isPlaying: boolean;
  isPlayingRef: MutableRefObject<boolean>;
  isExporting: boolean;
  volume: number;
  isMuted: boolean;
  audioRef: MutableRefObject<HTMLAudioElement | null>;
  audioCtxRef: MutableRefObject<AudioContext | null>;
  audioGainRef: MutableRefObject<GainNode | null>;
  playbackRangeRef: MutableRefObject<PlaybackRange>;
  audioDurationRef: MutableRefObject<number>;
  introDelayRef: MutableRefObject<number>;
  videoTimeRef: MutableRefObject<number>;
  isIntroPhaseRef: MutableRefObject<boolean>;
  introStartWallRef: MutableRefObject<number>;
  playHintTimerRef: MutableRefObject<number | null>;
  seekHintTimerRef: MutableRefObject<number | null>;
  previewClickTimerRef: MutableRefObject<number | null>;
  togglePlayRef: MutableRefObject<(() => void) | null>;
  clearPreviewClickTimer: () => void;
  togglePreviewMaximize: () => void;
  setIsPlaying: Dispatch<SetStateAction<boolean>>;
  setCurrentTime: Dispatch<SetStateAction<number>>;
  setPlayHint: Dispatch<SetStateAction<PlayHint>>;
  setSeekHint: Dispatch<SetStateAction<SeekHint>>;
  setStatusMessage: (message: string) => void;
  reportError: (context: string, error: unknown) => void;
  playbackBlockedText: string;
  previewClickDelayMs: number;
};

export const usePlaybackTransport = ({
  isPlaying,
  isPlayingRef,
  isExporting,
  volume,
  isMuted,
  audioRef,
  audioCtxRef,
  audioGainRef,
  playbackRangeRef,
  audioDurationRef,
  introDelayRef,
  videoTimeRef,
  isIntroPhaseRef,
  introStartWallRef,
  playHintTimerRef,
  seekHintTimerRef,
  previewClickTimerRef,
  togglePlayRef,
  clearPreviewClickTimer,
  togglePreviewMaximize,
  setIsPlaying,
  setCurrentTime,
  setPlayHint,
  setSeekHint,
  setStatusMessage,
  reportError,
  playbackBlockedText,
  previewClickDelayMs,
}: UsePlaybackTransportArgs) => {
  const updateAudioGain = useCallback((videoTime = videoTimeRef.current) => {
    if (!audioGainRef.current) return;
    const baseGain = isMuted ? 0 : volume;
    audioGainRef.current.gain.value = getRangeGain(videoTime, playbackRangeRef.current, baseGain);
  }, [audioGainRef, isMuted, playbackRangeRef, videoTimeRef, volume]);

  const showPlayHint = useCallback((playing: boolean) => {
    if (playHintTimerRef.current) window.clearTimeout(playHintTimerRef.current);
    setPlayHint({ playing, key: Date.now() });
    playHintTimerRef.current = window.setTimeout(() => setPlayHint(null), 600);
  }, [playHintTimerRef, setPlayHint]);

  const togglePlayInternal = useCallback((suppressHint = false) => {
    if (!audioRef.current) return;
    const audio = audioRef.current;
    if (isPlaying) {
      audio.pause();
      isIntroPhaseRef.current = false;
      setIsPlaying(false);
      if (!suppressHint) showPlayHint(false);
      return;
    }

    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(err => {
        console.error('AudioContext resume failed:', err);
        reportError('AudioContext resume', err);
      });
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
    updateAudioGain(vt);
    if (vt < delay) {
      isIntroPhaseRef.current = true;
      introStartWallRef.current = performance.now() - vt * 1000;
      audio.pause();
      audio.currentTime = 0;
    } else {
      isIntroPhaseRef.current = false;
      audio.currentTime = Math.min(audio.duration || 0, vt - delay);
      audio.play().catch(err => {
        if (isPlaybackAbortError(err)) return;
        console.error('Playback error:', err);
        setStatusMessage(playbackBlockedText);
        reportError('Playback start', err);
      });
    }
    setIsPlaying(true);
    if (!suppressHint) showPlayHint(true);
  }, [
    audioCtxRef,
    audioRef,
    introDelayRef,
    introStartWallRef,
    isIntroPhaseRef,
    isPlaying,
    playbackRangeRef,
    playbackBlockedText,
    setIsPlaying,
    setCurrentTime,
    reportError,
    setStatusMessage,
    showPlayHint,
    updateAudioGain,
    videoTimeRef,
  ]);

  const togglePlay = useCallback(() => {
    togglePlayInternal(false);
  }, [togglePlayInternal]);

  useEffect(() => {
    togglePlayRef.current = togglePlay;
  }, [togglePlay, togglePlayRef]);

  const handlePreviewClick = useCallback(() => {
    if (isExporting) return;
    clearPreviewClickTimer();
    showPlayHint(!isPlayingRef.current);
    previewClickTimerRef.current = window.setTimeout(() => {
      previewClickTimerRef.current = null;
      togglePlayInternal(true);
    }, previewClickDelayMs);
  }, [
    clearPreviewClickTimer,
    isExporting,
    isPlayingRef,
    previewClickDelayMs,
    previewClickTimerRef,
    showPlayHint,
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
    if (audioRef.current) audioRef.current.volume = 1;
    updateAudioGain();
  }, [audioRef, updateAudioGain]);

  const seekToVideoTime = useCallback((target: number) => {
    if (!audioRef.current) return;
    const audio = audioRef.current;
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
      audio.play().catch(err => {
        if (isPlaybackAbortError(err)) return;
        reportError('Playback seek-resume', err);
      });
    }
  }, [
    audioDurationRef,
    audioRef,
    introDelayRef,
    introStartWallRef,
    isIntroPhaseRef,
    isPlayingRef,
    playbackRangeRef,
    reportError,
    setCurrentTime,
    updateAudioGain,
    videoTimeRef,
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
    togglePlay,
    handlePreviewClick,
    handlePreviewDoubleClick,
    seekToVideoTime,
    seekBy,
    showSeekHint,
  };
};
