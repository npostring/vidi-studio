import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { isPlaybackAbortError, safeCloseAudioContext } from '../core/audio/audioContextUtils';
import { getRangeGain, type PlaybackRange } from '../core/audio/audioFade';
import type { MidiData } from '../core/audio/MidiParser';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';

type UsePreviewRendererLifecycleArgs = {
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  previewRef: MutableRefObject<HTMLDivElement | null>;
  isExporting: boolean;
  isMountedRef: MutableRefObject<boolean>;
  rendererRef: MutableRefObject<VidiRendererType | null>;
  optionsRef: MutableRefObject<PreviewRenderOptions>;
  midiDataRef: MutableRefObject<MidiData | null>;
  audioRef: MutableRefObject<HTMLAudioElement | null>;
  audioCtxRef: MutableRefObject<AudioContext | null>;
  audioUrlRef: MutableRefObject<string | null>;
  playbackRangeRef: MutableRefObject<PlaybackRange>;
  audioGainRef: MutableRefObject<GainNode | null>;
  backgroundImageFileRef: MutableRefObject<File | null>;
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
  playHintTimerRef: MutableRefObject<number | null>;
  seekHintTimerRef: MutableRefObject<number | null>;
  volumeHintTimerRef: MutableRefObject<number | null>;
  uploadToastTimerRef: MutableRefObject<number | null>;
  previewClickTimerRef: MutableRefObject<number | null>;
  previewRafRef: MutableRefObject<number | null>;
  previewResizeRafRef: MutableRefObject<number | null>;
  setCurrentTime: (value: number) => void;
  setIsPlaying: (value: boolean) => void;
  createPreviewRenderer: (options: PreviewRenderOptions) => Promise<VidiRendererType>;
  applyPreviewViewport: () => void;
  terminateExportWorker: () => void;
  reportError: (context: string, error: unknown) => void;
};

const clearWindowTimerRef = (ref: MutableRefObject<number | null>) => {
  if (ref.current !== null) {
    window.clearTimeout(ref.current);
    ref.current = null;
  }
};

const cleanupAudioElement = (audioEl: HTMLAudioElement | null) => {
  if (!audioEl) return;
  audioEl.pause();
  audioEl.onended = null;
  audioEl.onloadedmetadata = null;
  audioEl.src = '';
};

const cleanupAudioElementRef = (audioRef: MutableRefObject<HTMLAudioElement | null>) => {
  cleanupAudioElement(audioRef.current);
};

export const usePreviewRendererLifecycle = ({
  canvasRef,
  previewRef,
  isExporting,
  isMountedRef,
  rendererRef,
  optionsRef,
  midiDataRef,
  audioRef,
  audioCtxRef,
  audioUrlRef,
  playbackRangeRef,
  audioGainRef,
  backgroundImageFileRef,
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
  playHintTimerRef,
  seekHintTimerRef,
  volumeHintTimerRef,
  uploadToastTimerRef,
  previewClickTimerRef,
  previewRafRef,
  previewResizeRafRef,
  setCurrentTime,
  setIsPlaying,
  createPreviewRenderer,
  applyPreviewViewport,
  terminateExportWorker,
  reportError,
}: UsePreviewRendererLifecycleArgs) => {
  const rafIdRef = useRef(0);
  const isInitializingRef = useRef(false);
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
    if (previewRafRef.current !== null) {
      window.cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    if (previewResizeRafRef.current !== null) {
      window.cancelAnimationFrame(previewResizeRafRef.current);
      previewResizeRafRef.current = null;
    }
  }, [previewRafRef, previewResizeRafRef]);

  const startPreviewLoop = useCallback(() => {
    if (loopRunningRef.current) return;
    loopRunningRef.current = true;
    const generation = ++loopGenerationRef.current;
    const tick = () => {
      if (!loopRunningRef.current || !isMountedRef.current || loopGenerationRef.current !== generation) return;
      try {
        // Pause preview rendering during export to avoid GPU contention and WebGL context limit conflicts with the export worker
        if (rendererRef.current && !isExportingRef.current) {
          const delay = introDelayRef.current;
          let videoTime = videoTimeRef.current;
          if (isPlayingRef.current) {
            if (isIntroPhaseRef.current) {
              videoTime = (performance.now() - introStartWallRef.current) / 1000;
              if (videoTime >= delay) {
                isIntroPhaseRef.current = false;
                if (audioRef.current) {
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
            if (audioGainRef.current) {
              const baseGain = isMutedRef.current ? 0 : volumeRef.current;
              audioGainRef.current.gain.value = getRangeGain(videoTime, playbackRangeRef.current, baseGain);
            }
            const now = performance.now();
            if ((now - currentTimeUiLastUpdateRef.current) >= 66) {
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
    audioRef,
    audioGainRef,
    canvasRef,
    createPreviewRenderer,
    currentTimeUiLastUpdateRef,
    introDelayRef,
    introStartWallRef,
    isMountedRef,
    isIntroPhaseRef,
    isPlayingRef,
    isMutedRef,
    midiDataRef,
    optionsRef,
    playbackRangeRef,
    repeatModeRef,
    rendererRef,
    reportError,
    setCurrentTime,
    setIsPlaying,
    stopPreviewLoop,
    videoTimeRef,
    volumeRef,
    viewportSizeRef,
  ]);

  useEffect(() => {
    startPreviewLoopRef.current = startPreviewLoop;
  }, [startPreviewLoop]);

  useEffect(() => {
    const host = previewRef.current;
    if (!host) return;
    const scheduleViewportApply = () => {
      if (previewResizeRafRef.current !== null) return;
      previewResizeRafRef.current = window.requestAnimationFrame(() => {
        previewResizeRafRef.current = null;
        applyPreviewViewportRef.current();
      });
    };
    scheduleViewportApply();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleViewportApply) : null;
    ro?.observe(host);
    window.addEventListener('resize', scheduleViewportApply);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', scheduleViewportApply);
      if (previewResizeRafRef.current !== null) {
        window.cancelAnimationFrame(previewResizeRafRef.current);
        previewResizeRafRef.current = null;
      }
    };
  }, [previewRef, previewResizeRafRef]);

  useEffect(() => {
    isMountedRef.current = true;
    const bootRenderer = async () => {
      const canvas = canvasRef.current;
      if (!canvas || rendererRef.current || isInitializingRef.current) return;
      isInitializingRef.current = true;
      try {
        const renderer = await createPreviewRenderer(optionsRef.current);
        await renderer.init(canvas);
        if (!isMountedRef.current) {
          renderer.destroy();
          return;
        }
        rendererRef.current = renderer;
        viewportSizeRef.current = { width: 0, height: 0 };
        applyPreviewViewportRef.current();
        startPreviewLoop();
      } catch (err) {
        if (!isMountedRef.current) return;
        console.error('Renderer init failed:', err);
        reportError('Preview init', err);
      } finally {
        isInitializingRef.current = false;
      }
    };
    void bootRenderer();

    return () => {
      isMountedRef.current = false;
      stopPreviewLoop();
      clearWindowTimerRef(playHintTimerRef);
      clearWindowTimerRef(seekHintTimerRef);
      clearWindowTimerRef(volumeHintTimerRef);
      clearWindowTimerRef(uploadToastTimerRef);
      if (previewClickTimerRef.current !== null) {
        window.clearTimeout(previewClickTimerRef.current);
        previewClickTimerRef.current = null;
      }
      terminateExportWorker();
      cleanupAudioElementRef(audioRef);
      if (audioCtxRef.current) {
        void safeCloseAudioContext(audioCtxRef.current);
        audioCtxRef.current = null;
      }
      audioGainRef.current = null;
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      backgroundImageFileRef.current = null;
      if (rendererRef.current) {
        rendererRef.current.destroy();
        rendererRef.current = null;
      }
      isInitializingRef.current = false;
    };
    // lifecycle intentionally mount/unmount-scoped
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

};
