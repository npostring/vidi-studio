import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { safeCloseAudioContext } from '../core/audio/audioContextUtils';
import type { AutomationEvent, MidiData } from '../core/audio/MidiParser';
import type { ExportRenderOptions, PreviewRenderOptions } from '../core/engine/renderOptions';

type ExportType = 'mp4' | 'webm';

type ExportTexts = {
  statusExportNeedsInputs: string;
  statusDecodingAudio: string;
  statusExportComplete: string;
  statusExportError: (message: string) => string;
};

type UseExportJobArgs = {
  audioFile: File | null;
  midiDataRef: MutableRefObject<MidiData | null>;
  backgroundImageFileRef: MutableRefObject<File | null>;
  optionsRef: MutableRefObject<PreviewRenderOptions>;
  isMountedRef: MutableRefObject<boolean>;
  text: ExportTexts;
  buildExportOptions: (backgroundImageBitmap: ImageBitmap | null) => ExportRenderOptions;
  onBeforeExportStart?: () => void;
  setIsExporting: (value: boolean) => void;
  setProgress: (value: number) => void;
  setStatusMessage: (message: string) => void;
  reportError: (context: string, error: unknown) => void;
};

const gracefulTerminateWorker = (worker: Worker) => {
  try {
    worker.postMessage({ action: 'cancel' });
    const forceTimer = window.setTimeout(() => {
      try { worker.terminate(); } catch { /* ignore */ }
    }, 350);
    const prevOnMessage = worker.onmessage;
    worker.onmessage = e => {
      if (e.data?.status === 'cancelled' || e.data?.error || e.data?.status === 'complete') {
        window.clearTimeout(forceTimer);
        try { worker.terminate(); } catch { /* ignore */ }
        return;
      }
      prevOnMessage?.call(worker, e);
    };
  } catch {
    try { worker.terminate(); } catch { /* ignore */ }
  }
};

export const useExportJob = ({
  audioFile,
  midiDataRef,
  backgroundImageFileRef,
  optionsRef,
  isMountedRef,
  text,
  buildExportOptions,
  onBeforeExportStart,
  setIsExporting,
  setProgress,
  setStatusMessage,
  reportError,
}: UseExportJobArgs) => {
  const exportWorkerRef = useRef<Worker | null>(null);
  const exportGenerationRef = useRef(0);
  const pendingDownloadUrlsRef = useRef<Map<string, number>>(new Map());
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  const releaseWakeLock = useCallback(() => {
    const sentinel = wakeLockRef.current;
    if (!sentinel) return;
    wakeLockRef.current = null;
    void sentinel.release().catch(() => {
      // Ignore wake lock release errors.
    });
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    try {
      releaseWakeLock();
      const sentinel = await navigator.wakeLock.request('screen');
      if (!isMountedRef.current) {
        void sentinel.release().catch(() => {});
        return;
      }
      wakeLockRef.current = sentinel;
    } catch {
      // Wake Lock may be unsupported or denied in low-power mode / background tabs.
    }
  }, [isMountedRef, releaseWakeLock]);

  const revokeAllPendingDownloadUrls = useCallback(() => {
    for (const [url, timerId] of pendingDownloadUrlsRef.current.entries()) {
      window.clearTimeout(timerId);
      URL.revokeObjectURL(url);
    }
    pendingDownloadUrlsRef.current.clear();
  }, []);

  const terminateExportWorker = useCallback(() => {
    exportGenerationRef.current += 1;
    releaseWakeLock();
    const worker = exportWorkerRef.current;
    if (!worker) return;
    exportWorkerRef.current = null;
    gracefulTerminateWorker(worker);
  }, [releaseWakeLock]);

  useEffect(() => {
    const handlePageHide = () => {
      terminateExportWorker();
      revokeAllPendingDownloadUrls();
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      terminateExportWorker();
      revokeAllPendingDownloadUrls();
    };
  }, [revokeAllPendingDownloadUrls, terminateExportWorker]);

  const startExport = useCallback(async (
    type: ExportType,
    range?: { start: number; end: number; fadeIn?: number; fadeOut?: number },
  ) => {
    if (!midiDataRef.current || !audioFile) {
      setStatusMessage(text.statusExportNeedsInputs);
      return;
    }
    // Stop preview audio playback before exporting since the preview rAF loop is paused during export
    onBeforeExportStart?.();
    terminateExportWorker();
    const generation = exportGenerationRef.current;
    const isCurrent = () => isMountedRef.current && exportGenerationRef.current === generation;
    setIsExporting(true);
    void acquireWakeLock();
    setProgress(0.01);
    setStatusMessage(text.statusDecodingAudio);

    let bgBitmap: ImageBitmap | null = null;
    try {
      const arrayBuffer = await audioFile.arrayBuffer();
      if (!isCurrent()) return;
      let audioBuffer: AudioBuffer;
      if (typeof OfflineAudioContext !== 'undefined') {
        const offlineCtx = new OfflineAudioContext(1, 1, 48_000);
        audioBuffer = await offlineCtx.decodeAudioData(arrayBuffer);
      } else {
        let audioCtx: AudioContext;
        try {
          audioCtx = new AudioContext({ sampleRate: 48_000 });
        } catch {
          audioCtx = new AudioContext();
        }
        try {
          audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
        } finally {
          await safeCloseAudioContext(audioCtx);
        }
      }
      if (!isCurrent()) return;
      setProgress(0.02);

      const channels: Float32Array[] = [];
      for (let i = 0; i < audioBuffer.numberOfChannels; i += 1) {
        channels.push(new Float32Array(audioBuffer.getChannelData(i)));
      }
      const audioSamples = { sampleRate: audioBuffer.sampleRate, channels, duration: audioBuffer.duration };

      bgBitmap = backgroundImageFileRef.current
        ? await createImageBitmap(backgroundImageFileRef.current)
        : optionsRef.current.backgroundImageBitmap
          ? await createImageBitmap(optionsRef.current.backgroundImageBitmap)
          : null;
      if (!isCurrent()) {
        bgBitmap?.close();
        return;
      }
      setProgress(0.025);

      const sourceMidi = midiDataRef.current;
      if (!sourceMidi) {
        throw new Error('MIDI data unavailable');
      }
      const encodeTrackAutomation = (automation: Map<number, AutomationEvent[]> | undefined) => {
        if (!automation) return {};
        return Object.fromEntries(automation.entries());
      };
      const sanitizedMidi = {
        ...sourceMidi,
        pitchBend: encodeTrackAutomation(sourceMidi.pitchBend),
        cc1: encodeTrackAutomation(sourceMidi.cc1),
        pitchMin: sourceMidi.pitchMin,
        pitchMax: sourceMidi.pitchMax,
      };

      const VideoWorker = (await import('../core/export/video-worker?worker&inline')).default;
      if (!isCurrent()) {
        bgBitmap?.close();
        return;
      }
      const worker = new VideoWorker();
      exportWorkerRef.current = worker;
      if (!isCurrent()) {
        worker.terminate();
        if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
        bgBitmap?.close();
        return;
      }

      const failWorkerJob = (context: string, errMessage: string) => {
        if (!isCurrent()) return;
        reportError(context, errMessage);
        setProgress(0);
        setIsExporting(false);
        worker.terminate();
        if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
      };

      worker.onerror = e => {
        failWorkerJob('Worker runtime', e.message || 'Worker runtime error');
      };

      worker.onmessageerror = () => {
        failWorkerJob('Worker message', 'Failed to deserialize worker response');
      };

      worker.onmessage = e => {
        if (!isCurrent()) return;
        if (e.data.error) {
          failWorkerJob('Export worker', e.data.error);
          return;
        }
        if (e.data.status === 'complete') {
          const url = URL.createObjectURL(e.data.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `vidi-export-${Date.now()}.${type}`;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          a.remove();
          const timerId = window.setTimeout(() => {
            pendingDownloadUrlsRef.current.delete(url);
            URL.revokeObjectURL(url);
          }, 60_000);
          pendingDownloadUrlsRef.current.set(url, timerId);
          setIsExporting(false);
          releaseWakeLock();
          setStatusMessage(text.statusExportComplete);
          worker.terminate();
          if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
          return;
        }
        if (e.data.progress !== undefined) {
          setProgress(e.data.progress);
        }
      };

      const workerData = {
        options: {
          ...buildExportOptions(bgBitmap),
          exportStartTime: range?.start,
          exportEndTime: range?.end,
          exportFadeIn: range?.fadeIn,
          exportFadeOut: range?.fadeOut,
        },
        midiData: sanitizedMidi,
        audioData: audioSamples,
        type,
      };
      const transferables: Transferable[] = [];
      if (bgBitmap) transferables.push(bgBitmap);
      audioSamples.channels.forEach(ch => transferables.push(ch.buffer));
      if (!isCurrent()) {
        worker.terminate();
        if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
        bgBitmap?.close();
        return;
      }
      worker.postMessage(workerData, transferables);
      bgBitmap = null;
    } catch (err: unknown) {
      if (!isCurrent()) {
        bgBitmap?.close();
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      setStatusMessage(text.statusExportError(message));
      reportError('Export pipeline', err);
      setProgress(0);
      setIsExporting(false);
      bgBitmap?.close();
      terminateExportWorker();
    }
  }, [
    acquireWakeLock,
    audioFile,
    backgroundImageFileRef,
    buildExportOptions,
    isMountedRef,
    midiDataRef,
    onBeforeExportStart,
    optionsRef,
    releaseWakeLock,
    reportError,
    setIsExporting,
    setProgress,
    setStatusMessage,
    terminateExportWorker,
    text,
  ]);

  return {
    startExport,
    terminateExportWorker,
  };
};
