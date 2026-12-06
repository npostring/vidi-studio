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
  setIsExporting: (value: boolean) => void;
  setProgress: (value: number) => void;
  setStatusMessage: (message: string) => void;
  reportError: (context: string, error: unknown) => void;
};

export const useExportJob = ({
  audioFile,
  midiDataRef,
  backgroundImageFileRef,
  optionsRef,
  isMountedRef,
  text,
  buildExportOptions,
  setIsExporting,
  setProgress,
  setStatusMessage,
  reportError,
}: UseExportJobArgs) => {
  const exportWorkerRef = useRef<Worker | null>(null);
  const exportGenerationRef = useRef(0);

  const terminateExportWorker = useCallback(() => {
    exportGenerationRef.current += 1;
    if (!exportWorkerRef.current) return;
    exportWorkerRef.current.terminate();
    exportWorkerRef.current = null;
  }, []);

  useEffect(() => {
    const handlePageHide = () => {
      terminateExportWorker();
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      terminateExportWorker();
    };
  }, [terminateExportWorker]);

  const startExport = useCallback(async (type: ExportType, range?: { start: number; end: number; fadeIn?: number; fadeOut?: number }) => {
    if (!midiDataRef.current || !audioFile) {
      setStatusMessage(text.statusExportNeedsInputs);
      return;
    }
    terminateExportWorker();
    const generation = exportGenerationRef.current;
    const isCurrent = () => isMountedRef.current && exportGenerationRef.current === generation;
    setIsExporting(true);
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

      // Make independent copies to avoid DataCloneError even when multiple channels share the same underlying ArrayBuffer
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

      // Inline worker to handle subpath deployment issues (text/html MIME error)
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

      worker.onerror = (e) => {
        if (!isCurrent()) return;
        reportError('Worker runtime', e.message || 'Worker runtime error');
        setIsExporting(false);
        worker.terminate();
        if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
      };

      worker.onmessageerror = () => {
        if (!isCurrent()) return;
        reportError('Worker message', 'Failed to deserialize worker response');
        setIsExporting(false);
        worker.terminate();
        if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
      };

      worker.onmessage = (e) => {
        if (!isCurrent()) return;
        if (e.data.error) {
          reportError('Export worker', e.data.error);
          setIsExporting(false);
          worker.terminate();
          if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
          return;
        }
        if (e.data.status === 'complete') {
          const url = URL.createObjectURL(e.data.blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `vidi-export-${Date.now()}.${type}`;
          a.style.display = 'none';
          // Temporarily attach <a> to the DOM since Firefox/Safari may ignore click() on detached elements
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
          setIsExporting(false);
          setStatusMessage(text.statusExportComplete);
          worker.terminate();
          if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
          return;
        }
        if (e.data.progress !== undefined) {
          setProgress(e.data.progress);
          return;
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
      setIsExporting(false);
      bgBitmap?.close();
    terminateExportWorker();
    }
  }, [
    audioFile,
    backgroundImageFileRef,
    buildExportOptions,
    isMountedRef,
    midiDataRef,
    optionsRef,
    setIsExporting,
    setProgress,
    setStatusMessage,
    reportError,
    terminateExportWorker,
    text,
  ]);

  return {
    startExport,
    terminateExportWorker,
  };
};
