import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { safeCloseAudioContext } from '../core/audio/audioContextUtils';
import type { PlaybackRange } from '../core/audio/audioFade';
import type { MidiData } from '../core/audio/MidiParser';
import { cleanupAudioElement } from '../core/audio/midiUtils';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';
import { usePreviewTickLoop } from './usePreviewTickLoop';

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
  previewRafRef?: MutableRefObject<number | null>;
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
  previewResizeRafRef,
  setCurrentTime,
  setIsPlaying,
  createPreviewRenderer,
  applyPreviewViewport,
  terminateExportWorker,
  reportError,
}: UsePreviewRendererLifecycleArgs) => {
  const bootGenerationRef = useRef(0);

  const {
    startPreviewLoop,
    stopPreviewLoop,
    applyPreviewViewportRef,
  } = usePreviewTickLoop({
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
  });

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
  }, [applyPreviewViewportRef, previewRef, previewResizeRafRef]);

  useEffect(() => {
    // Guard with both an effect-local cancelled flag and a generation token so React.StrictMode mount/unmount/remount
    // never leaves two VidiRenderer instances attached to the same canvas
    let cancelled = false;
    const generation = ++bootGenerationRef.current;
    isMountedRef.current = true;

    const bootRenderer = async () => {
      const canvas = canvasRef.current;
      if (!canvas || rendererRef.current) return;
      try {
        const renderer = await createPreviewRenderer(optionsRef.current);
        if (cancelled || bootGenerationRef.current !== generation) {
          renderer.destroy();
          return;
        }
        await renderer.init(canvas);
        if (cancelled || bootGenerationRef.current !== generation || !isMountedRef.current) {
          renderer.destroy();
          return;
        }
        rendererRef.current = renderer;
        viewportSizeRef.current = { width: 0, height: 0 };
        applyPreviewViewportRef.current();
        startPreviewLoop();
      } catch (err) {
        if (cancelled || bootGenerationRef.current !== generation || !isMountedRef.current) return;
        console.error('Renderer init failed:', err);
        reportError('Preview init', err);
      }
    };
    void bootRenderer();

    const audioRefBox = audioRef;
    const audioCtxRefBox = audioCtxRef;
    const audioGainRefBox = audioGainRef;
    const audioUrlRefBox = audioUrlRef;
    const bgFileRefBox = backgroundImageFileRef;
    const rendererRefBox = rendererRef;

    return () => {
      cancelled = true;
      bootGenerationRef.current += 1;
      isMountedRef.current = false;
      stopPreviewLoop();
      clearWindowTimerRef(playHintTimerRef);
      clearWindowTimerRef(seekHintTimerRef);
      clearWindowTimerRef(volumeHintTimerRef);
      clearWindowTimerRef(uploadToastTimerRef);
      clearWindowTimerRef(previewClickTimerRef);
      terminateExportWorker();
      cleanupAudioElement(audioRefBox.current);
      if (audioCtxRefBox.current) {
        void safeCloseAudioContext(audioCtxRefBox.current);
        audioCtxRefBox.current = null;
      }
      audioGainRefBox.current = null;
      if (audioUrlRefBox.current) {
        URL.revokeObjectURL(audioUrlRefBox.current);
        audioUrlRefBox.current = null;
      }
      bgFileRefBox.current = null;
      if (rendererRefBox.current) {
        rendererRefBox.current.destroy();
        rendererRefBox.current = null;
      }
    };
    // lifecycle intentionally mount/unmount-scoped
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
};
