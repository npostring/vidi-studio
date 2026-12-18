import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { isPlaybackAbortError } from '../core/audio/audioContextUtils';
import { getRangeGain, type PlaybackRange } from '../core/audio/audioFade';
import type { MidiData } from '../core/audio/MidiParser';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';

type UsePreviewTickLoopArgs = {
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  isExporting: boolean;
  isMountedRef: MutableRefObject<boolean>;
  rendererRef: MutableRefObject<VidiRendererType | null>;
  optionsRef: MutableRefObject<PreviewRenderOptions>;
  midiDataRef: MutableRefObject<MidiData | null>;
  audioRef: MutableRefObject<HTMLAudioElement | null>;
  playbackRangeRef: MutableRefObject<PlaybackRange>;
  audioGainRef: MutableRefObject<GainNode | null>;
  isPlayingRef: MutableRefObject<boolean>;
  repeatModeRef: MutableRefObject<boolean>;
  volumeRef: MutableRefObject<number>;
  isMutedRef: MutableRefObject<boolean>;
  introDelayRef: MutableRefObject<number>;
  videoTimeRef: MutableRefObject<number>;
  isIntroPhaseRef: MutableRefObject<boolean>;
  introStartWallRef: MutableRefObject<number>;
  currentTimeUiLastUpdateRef: MutableRefObject<number>;
  viewportSizeRef: MutableRefObject<{ width: number; height: number }>;
  previewResizeRafRef: MutableRefObject<number | null>;
  setCurrentTime: (value: number) => void;
  setIsPlaying: (value: boolean) => void;
  createPreviewRenderer: (options: PreviewRenderOptions) => Promise<VidiRendererType>;
  applyPreviewViewport: () => void;
  reportError: (context: string, error: unknown) => void;
};

export const usePreviewTickLoop = ({
  canvasRef,
  isExporting,
  isMountedRef,
  rendererRef,
  optionsRef,
  midiDataRef,
  audioRef,
  playbackRangeRef,
  audioGainRef,
  isPlayingRef,
  repeatModeRef,
  volumeRef,
  isMutedRef,
  introDelayRef,
  videoTimeRef,
  isIntroPhaseRef,
  introStartWallRef,
  currentTimeUiLastUpdateRef,
  viewportSizeRef,
  previewResizeRafRef,
  setCurrentTime,
  setIsPlaying,
  createPreviewRenderer,
  applyPreviewViewport,
  reportError,
}: UsePreviewTickLoopArgs) => {
  const rafIdRef = useRef(0);
  const isRecoveringRef = useRef(false);
  const loopRunningRef = useRef(false);
  const loopGenerationRef = useRef(0);
  const renderErrorStreakRef = useRef(0);
  const isExportingRef = useRef(isExporting);
  const applyPreviewViewportRef = useRef(applyPreviewViewport);
  const startPreviewLoopRef = useRef<() => void>(() => {});

  useEffect(() => {
    isExportingRef.current = isExporting;
  }, [isExporting]);

  useEffect(() => {
    applyPreviewViewportRef.current = applyPreviewViewport;
  }, [applyPreviewViewport]);

  const stopPreviewLoop = useCallback(() => {
    loopRunningRef.current = false;
    loopGenerationRef.current += 1;
    cancelAnimationFrame(rafIdRef.current);
    if (previewResizeRafRef.current !== null) {
      window.cancelAnimationFrame(previewResizeRafRef.current);
      previewResizeRafRef.current = null;
    }
  }, [previewResizeRafRef]);

  const startPreviewLoop = useCallback(() => {
    if (loopRunningRef.current) return;
    loopRunningRef.current = true;
    const generation = ++loopGenerationRef.current;

    const tick = () => {
      if (!loopRunningRef.current || !isMountedRef.current || loopGenerationRef.current !== generation) return;
      try {
        if (rendererRef.current && !isExportingRef.current) {
          const delay = introDelayRef.current;
          let videoTime = videoTimeRef.current;
          if (isPlayingRef.current) {
            if (isIntroPhaseRef.current) {
              videoTime = (performance.now() - introStartWallRef.current) / 1000;
              if (videoTime >= delay) {
                isIntroPhaseRef.current = false;
                if (audioRef.current) {
                  audioRef.current.muted = false;
                  audioRef.current.currentTime = 0;
                  audioRef.current.play().catch(err => {
                    if (isPlaybackAbortError(err)) return;
                    reportError('Preview intro-end playback', err);
                  });
                }
                videoTime = delay + (audioRef.current?.currentTime ?? 0);
              }
            } else if (audioRef.current && !audioRef.current.paused) {
              videoTime = delay + audioRef.current.currentTime;
            }
            const rangeStart = Math.max(0, playbackRangeRef.current.start);
            const rawRangeEnd = Math.max(0, playbackRangeRef.current.end);
            const hasRange = rangeStart > 0 || rawRangeEnd > rangeStart;
            const rangeEnd = hasRange
              ? Math.max(rangeStart, rawRangeEnd || delay + (audioRef.current?.duration || 0))
              : 0;
            if (hasRange && videoTime >= rangeEnd) {
              if (repeatModeRef.current) {
                videoTime = rangeStart;
                videoTimeRef.current = rangeStart;
                setCurrentTime(rangeStart);
                const audio = audioRef.current;
                if (audio) {
                  audio.pause();
                  if (rangeStart < delay) {
                    isIntroPhaseRef.current = true;
                    introStartWallRef.current = performance.now() - rangeStart * 1000;
                    audio.currentTime = 0;
                  } else {
                    isIntroPhaseRef.current = false;
                    audio.currentTime = Math.max(0, rangeStart - delay);
                    audio.play().catch(err => {
                      if (!isPlaybackAbortError(err)) reportError('Preview range repeat playback', err);
                    });
                  }
                }
              } else {
                videoTime = rangeEnd;
                videoTimeRef.current = rangeEnd;
                setCurrentTime(rangeEnd);
                isIntroPhaseRef.current = false;
                audioRef.current?.pause();
                isPlayingRef.current = false;
                setIsPlaying(false);
              }
            }
            videoTimeRef.current = videoTime;
            const baseGain = isMutedRef.current ? 0 : volumeRef.current;
            const frameGain = getRangeGain(videoTime, playbackRangeRef.current, baseGain);
            if (audioGainRef.current) {
              audioGainRef.current.gain.value = frameGain;
            } else if (audioRef.current) {
              audioRef.current.volume = Math.max(0, Math.min(1, frameGain));
            }
            const now = performance.now();
            if (now - currentTimeUiLastUpdateRef.current >= 66) {
              currentTimeUiLastUpdateRef.current = now;
              setCurrentTime(videoTime);
            }
          }
          const audioDuration = audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0
            ? audioRef.current.duration
            : undefined;
          const rangeStart = Math.max(0, playbackRangeRef.current.start);
          const rawRangeEnd = Math.max(0, playbackRangeRef.current.end);
          const hasRange = rangeStart > 0 || rawRangeEnd > rangeStart;
          const transitionStartTime = hasRange ? rangeStart : 0;
          const transitionEndTime = hasRange
            ? Math.max(rangeStart, rawRangeEnd || (audioDuration !== undefined ? delay + audioDuration : rangeStart))
            : audioDuration !== undefined ? delay + audioDuration : undefined;
          rendererRef.current.renderFrame(
            videoTime - delay + (optionsRef.current.offsetTime ?? 0),
            midiDataRef.current,
            audioDuration,
            isPlayingRef.current,
            transitionStartTime,
            transitionEndTime,
          );
          renderErrorStreakRef.current = 0;
        }
      } catch (err) {
        renderErrorStreakRef.current += 1;
        console.error('[render exception]', err);
        if (renderErrorStreakRef.current === 1) {
          reportError('Preview render', err);
        }
        if (renderErrorStreakRef.current >= 3 && !isRecoveringRef.current) {
          void (async () => {
            if (!isMountedRef.current || isRecoveringRef.current) return;
            isRecoveringRef.current = true;
            try {
              stopPreviewLoop();
              if (rendererRef.current) {
                rendererRef.current.destroy();
                rendererRef.current = null;
              }
              const canvas = canvasRef.current;
              if (!canvas) return;
              const renderer = await createPreviewRenderer(optionsRef.current);
              await renderer.init(canvas);
              if (!isMountedRef.current) {
                renderer.destroy();
                return;
              }
              rendererRef.current = renderer;
              viewportSizeRef.current = { width: 0, height: 0 };
              renderErrorStreakRef.current = 0;
              applyPreviewViewportRef.current();
              startPreviewLoopRef.current();
            } catch (recoveryErr) {
              if (!isMountedRef.current) return;
              console.error('[recovery end] failed to reinitialize renderer', recoveryErr);
              reportError('Preview recovery', recoveryErr);
            } finally {
              isRecoveringRef.current = false;
            }
          })();
        }
      }
      if (loopRunningRef.current && isMountedRef.current && loopGenerationRef.current === generation) {
        rafIdRef.current = requestAnimationFrame(tick);
      }
    };

    rafIdRef.current = requestAnimationFrame(tick);
  }, [
    audioGainRef,
    audioRef,
    canvasRef,
    createPreviewRenderer,
    currentTimeUiLastUpdateRef,
    introDelayRef,
    introStartWallRef,
    isIntroPhaseRef,
    isMountedRef,
    isMutedRef,
    isPlayingRef,
    midiDataRef,
    optionsRef,
    playbackRangeRef,
    rendererRef,
    repeatModeRef,
    reportError,
    setCurrentTime,
    setIsPlaying,
    stopPreviewLoop,
    videoTimeRef,
    viewportSizeRef,
    volumeRef,
  ]);

  useEffect(() => {
    startPreviewLoopRef.current = startPreviewLoop;
  }, [startPreviewLoop]);

  return {
    startPreviewLoop,
    stopPreviewLoop,
    applyPreviewViewportRef,
  };
};
