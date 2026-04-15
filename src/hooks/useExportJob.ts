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
}: UseExportJobArgs) => {
  const exportWorkerRef = useRef<Worker | null>(null);

  const terminateExportWorker = useCallback((reason: string) => {
    if (!exportWorkerRef.current) return;
    console.warn(`[worker forced terminate] ${reason}`);
    exportWorkerRef.current.terminate();
    exportWorkerRef.current = null;
  }, []);

  useEffect(() => {
    const handlePageHide = () => {
      terminateExportWorker('pagehide cleanup');
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, [terminateExportWorker]);

  const exportStartTimeRef = useRef<number | null>(null);
  const startExport = useCallback(async (type: ExportType) => {
    if (!midiDataRef.current || !audioFile) {
      setStatusMessage(text.statusExportNeedsInputs);
      return;
    }
    setIsExporting(true);
    setProgress(0);
    exportStartTimeRef.current = Date.now();
    setStatusMessage(text.statusDecodingAudio);

    try {
      const arrayBuffer = await audioFile.arrayBuffer();
      const audioCtx = new AudioContext();
      let audioBuffer: AudioBuffer;
      try {
        audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
      } finally {
        await safeCloseAudioContext(audioCtx);
      }

      const channels: Float32Array[] = [];
      for (let i = 0; i < audioBuffer.numberOfChannels; i += 1) {
        channels.push(audioBuffer.getChannelData(i));
      }
      const audioSamples = { sampleRate: audioBuffer.sampleRate, channels };

      const bgBitmap: ImageBitmap | null = backgroundImageFileRef.current
        ? await createImageBitmap(backgroundImageFileRef.current)
        : optionsRef.current.backgroundImageBitmap
          ? await createImageBitmap(optionsRef.current.backgroundImageBitmap)
          : null;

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

      terminateExportWorker('replacing active worker');
      // Inline worker to handle subpath deployment issues (text/html MIME error)
      const VideoWorker = (await import('../core/export/video-worker?worker&inline')).default;
      const worker = new VideoWorker();
      exportWorkerRef.current = worker;

      worker.onerror = (e) => {
        if (!isMountedRef.current) return;
        setStatusMessage(text.statusExportError(e.message || 'Worker runtime error'));
        setIsExporting(false);
        worker.terminate();
        if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
      };

      worker.onmessage = (e) => {
        if (!isMountedRef.current) return;
        if (e.data.error) {
          setStatusMessage(text.statusExportError(e.data.error));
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
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 2000);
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
        options: buildExportOptions(bgBitmap),
        midiData: sanitizedMidi,
        audioData: audioSamples,
        type,
      };
      const transferables: Transferable[] = [];
      if (bgBitmap) transferables.push(bgBitmap);
      audioSamples.channels.forEach(ch => transferables.push(ch.buffer));
      worker.postMessage(workerData, transferables);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatusMessage(text.statusExportError(message));
      setIsExporting(false);
      terminateExportWorker('export exception');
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
    terminateExportWorker,
    text,
  ]);

  return {
    startExport,
    terminateExportWorker,
    exportStartTimeRef,
  };
};
