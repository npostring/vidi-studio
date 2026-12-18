import { useCallback, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { isPlaybackAbortError, safeCloseAudioContext } from '../core/audio/audioContextUtils';
import type { PlaybackRange } from '../core/audio/audioFade';
import type { MidiData } from '../core/audio/MidiParser';
import { cleanupAudioElement, isAudioFile } from '../core/audio/midiUtils';
import { clamp01 } from '../utils/number';

type AudioImportTexts = {
  statusInvalidAudio: string;
  statusAudioLoaded: (name: string) => string;
  toastUploaded: (name: string) => string;
};

type UseAudioImportArgs = {
  setAudioFile: (file: File) => void;
  setStatusMessage: (message: string) => void;
  reportError: (context: string, error: unknown) => void;
  showUploadToast: (message: string) => void;
  text: AudioImportTexts;
  defaultHorizRatio: number;
  setDuration: (value: number) => void;
  setCurrentTime: (value: number) => void;
  setIsPlaying: (value: boolean) => void;
  isPlayingRef: MutableRefObject<boolean>;
  applyHorizontalViewport: (start: number, viewDuration: number, totalDuration?: number) => void;
  audioRef: MutableRefObject<HTMLAudioElement | null>;
  analyzerRef: MutableRefObject<AnalyserNode | null>;
  audioCtxRef: MutableRefObject<AudioContext | null>;
  audioGainRef: MutableRefObject<GainNode | null>;
  playbackRangeRef: MutableRefObject<PlaybackRange>;
  volumeRef: MutableRefObject<number>;
  isMutedRef: MutableRefObject<boolean>;
  audioUrlRef: MutableRefObject<string | null>;
  sourceMidiDataRef: MutableRefObject<MidiData | null>;
  isMountedRef: MutableRefObject<boolean>;
  repeatModeRef: MutableRefObject<boolean>;
  introDelayRef: MutableRefObject<number>;
  audioDurationRef: MutableRefObject<number>;
  videoTimeRef: MutableRefObject<number>;
  isIntroPhaseRef: MutableRefObject<boolean>;
  introStartWallRef: MutableRefObject<number>;
  timelineBootstrappedRef: MutableRefObject<boolean>;
};

const decodeAudioDuration = async (buffer: ArrayBuffer): Promise<number> => {
  if (typeof OfflineAudioContext !== 'undefined') {
    const offlineCtx = new OfflineAudioContext(1, 1, 48_000);
    const decoded = await offlineCtx.decodeAudioData(buffer);
    return decoded.duration;
  }
  const decodeCtx = new AudioContext();
  try {
    const decoded = await decodeCtx.decodeAudioData(buffer);
    return decoded.duration;
  } finally {
    await safeCloseAudioContext(decodeCtx);
  }
};

export const useAudioImport = ({
  setAudioFile,
  setStatusMessage,
  reportError,
  showUploadToast,
  text,
  defaultHorizRatio,
  setDuration,
  setCurrentTime,
  setIsPlaying,
  isPlayingRef,
  applyHorizontalViewport,
  audioRef,
  analyzerRef,
  audioCtxRef,
  audioGainRef,
  playbackRangeRef,
  volumeRef,
  isMutedRef,
  audioUrlRef,
  sourceMidiDataRef,
  isMountedRef,
  repeatModeRef,
  introDelayRef,
  audioDurationRef,
  videoTimeRef,
  isIntroPhaseRef,
  introStartWallRef,
  timelineBootstrappedRef,
}: UseAudioImportArgs) => {
  const audioImportGenerationRef = useRef(0);

  const processAudioFile = useCallback(async (file: File) => {
    if (!file) return;
    if (!isAudioFile(file)) {
      setStatusMessage(text.statusInvalidAudio);
      return;
    }

    const generation = ++audioImportGenerationRef.current;
    const isCurrentImport = () => isMountedRef.current && audioImportGenerationRef.current === generation;

    let validatedDuration = 0;
    try {
      const buffer = await file.arrayBuffer();
      if (!isCurrentImport()) return;
      validatedDuration = await decodeAudioDuration(buffer);
    } catch (err) {
      if (!isCurrentImport()) return;
      setStatusMessage(text.statusInvalidAudio);
      reportError('Audio decode', err);
      return;
    }

    if (!isCurrentImport()) return;

    const hadAudio = Boolean(audioRef.current);
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.loop = false;
    // Avoid calling audio.load() before a user gesture so iOS Safari and headless environments do not block; load on playback instead
    audio.preload = 'none';
    audio.volume = clamp01(isMutedRef.current ? 0 : volumeRef.current);

    const syncMetadataDuration = (dur: number) => {
      if (!Number.isFinite(dur) || dur < 0) return;
      const midiDur = sourceMidiDataRef.current?.duration ?? 0;
      const totalDuration = Math.max(0, Math.max(dur, midiDur) + introDelayRef.current);
      audioDurationRef.current = dur;
      setDuration(totalDuration);
      if (sourceMidiDataRef.current && !timelineBootstrappedRef.current) {
        const defaultDuration = totalDuration * defaultHorizRatio;
        applyHorizontalViewport(0, defaultDuration, totalDuration);
        timelineBootstrappedRef.current = true;
      }
    };

    audio.onended = () => {
      if (!isMountedRef.current || audioRef.current !== audio) return;
      const rangeStart = Math.max(0, playbackRangeRef.current.start);
      const rawRangeEnd = Math.max(0, playbackRangeRef.current.end);
      const hasRange = rangeStart > 0 || rawRangeEnd > rangeStart;
      const rangeEnd = hasRange
        ? Math.max(rangeStart, rawRangeEnd || audioDurationRef.current + introDelayRef.current)
        : 0;
      if (repeatModeRef.current) {
        const loopStart = hasRange ? rangeStart : 0;
        videoTimeRef.current = loopStart;
        setCurrentTime(loopStart);
        const delay = introDelayRef.current;
        if (loopStart < delay) {
          isIntroPhaseRef.current = true;
          introStartWallRef.current = performance.now() - loopStart * 1000;
          audio.pause();
          audio.currentTime = 0;
        } else {
          isIntroPhaseRef.current = false;
          if (audioCtxRef.current && audioCtxRef.current.state !== 'running') {
            void audioCtxRef.current.resume().catch(() => {});
          }
          audio.currentTime = Math.max(0, loopStart - delay);
          audio.play().catch(err => {
            if (isPlaybackAbortError(err) || !isMountedRef.current) return;
            isPlayingRef.current = false;
            setIsPlaying(false);
            reportError('Playback repeat', err);
          });
        }
      } else {
        const endTime = hasRange
          ? rangeEnd
          : Math.max(0, audioDurationRef.current + introDelayRef.current);
        videoTimeRef.current = endTime;
        setCurrentTime(endTime);
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
    };

    audio.onloadedmetadata = () => {
      if (!isMountedRef.current || audioRef.current !== audio) return;
      syncMetadataDuration(audio.duration);
    };

    isIntroPhaseRef.current = false;
    isPlayingRef.current = false;
    setIsPlaying(false);
    videoTimeRef.current = 0;
    setCurrentTime(0);

    cleanupAudioElement(audioRef.current);
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    if (audioCtxRef.current) {
      void safeCloseAudioContext(audioCtxRef.current);
      audioCtxRef.current = null;
    }
    audioGainRef.current = null;
    analyzerRef.current = null;

    audioUrlRef.current = url;
    audioRef.current = audio;
    setAudioFile(file);
    syncMetadataDuration(validatedDuration);

    setStatusMessage(text.statusAudioLoaded(file.name));
    if (hadAudio) showUploadToast(text.toastUploaded(file.name));
  }, [
    analyzerRef, applyHorizontalViewport, audioCtxRef, audioDurationRef, audioGainRef,
    audioRef, audioUrlRef, defaultHorizRatio, introDelayRef, introStartWallRef,
    isIntroPhaseRef, isMountedRef, isMutedRef, isPlayingRef, playbackRangeRef,
    repeatModeRef, reportError, setAudioFile, setCurrentTime, setDuration,
    setIsPlaying, setStatusMessage, showUploadToast, sourceMidiDataRef, text,
    timelineBootstrappedRef, videoTimeRef, volumeRef,
  ]);

  return { processAudioFile };
};
