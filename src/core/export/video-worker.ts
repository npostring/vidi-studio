import { BufferTarget, EncodedAudioPacketSource, EncodedVideoPacketSource, Mp4OutputFormat, Output, WebMOutputFormat } from 'mediabunny';
import { DOMAdapter, RendererType, WebWorkerAdapter } from 'pixi.js';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../config/defaults';
import type { ExportRenderOptions, MidiRenderData } from '../engine/renderOptions';
import { VidiRenderer } from '../engine/VidiRenderer';
import { createConfiguredAudioPipeline, runAudioEncodingLoop, type WorkerAudioInput } from './audioExportPipeline';
import { ensureEvenDimension, resolveAudioEncoderConfig, resolveVideoEncoderConfig } from './exportCapabilities';
import { createConfiguredVideoPipeline, runVideoEncodingLoop } from './videoExportPipeline';
import { loadExportFonts } from './workerFontLoader';

type WorkerStartPayload = {
  options: ExportRenderOptions;
  midiData: MidiRenderData & { duration: number };
  audioData: WorkerAudioInput | null;
  type: 'mp4' | 'webm';
};
type WorkerCancelPayload = { action: 'cancel' };

let activeCancelHandler: (() => void) | null = null;
let isJobRunning = false;

self.onmessage = async (e: MessageEvent<WorkerStartPayload | WorkerCancelPayload>) => {
  const payload = e.data;
  if (payload && 'action' in payload && payload.action === 'cancel') {
    activeCancelHandler?.();
    return;
  }

  if (isJobRunning) {
    self.postMessage({ error: 'Export Failed: Another export job is already running.' });
    return;
  }
  if (!payload || !('options' in payload) || !payload.options) {
    self.postMessage({ error: 'Export Failed: Invalid export job payload.' });
    return;
  }

  isJobRunning = true;
  const { options, midiData, audioData, type } = payload;

  let videoEncoder: VideoEncoder | null = null;
  let audioEncoder: AudioEncoder | null = null;
  let waitVideoWrites = () => Promise.resolve();
  let waitAudioWrites = () => Promise.resolve();
  let output: Output | null = null;
  let outputStarted = false;
  let outputFinalized = false;
  let renderer: VidiRenderer | null = null;
  let outputCanvas: OffscreenCanvas | null = null;
  let handleContextLost: ((event: Event) => void) | null = null;
  let fatalError: Error | null = null;
  let cancelled = false;

  const recordFatalError = (err: unknown) => {
    if (!fatalError) {
      fatalError = err instanceof Error ? err : new Error(String(err));
    }
  };
  const throwIfAborted = () => {
    if (fatalError) throw fatalError;
  };

  activeCancelHandler = () => {
    cancelled = true;
    recordFatalError(new Error('Export cancelled'));
  };

  try {
    const reportProgress = (progress: number) => {
      if (!cancelled) self.postMessage({ progress });
    };
    reportProgress(0.03);

    if (
      typeof VideoEncoder === 'undefined'
      || typeof AudioEncoder === 'undefined'
      || typeof VideoFrame === 'undefined'
      || typeof AudioData === 'undefined'
    ) {
      throw new Error('WebCodecs API is unavailable in this browser. Please use a modern desktop browser.');
    }
    if (typeof OffscreenCanvas === 'undefined') {
      throw new Error('Video export requires OffscreenCanvas and WebGL support in this browser');
    }

    const outputWidth = ensureEvenDimension(options.exportWidth || WORLD_WIDTH);
    const outputHeight = ensureEvenDimension(options.exportHeight || WORLD_HEIGHT);
    outputCanvas = new OffscreenCanvas(outputWidth, outputHeight);
    handleContextLost = (event: Event) => {
      event.preventDefault();
      recordFatalError(
        new Error('WebGL context was lost during export. Please close other tabs or lower the export resolution and try again.'),
      );
    };
    outputCanvas.addEventListener('webglcontextlost', handleContextLost);

    await loadExportFonts([
      options.titleEnabled && options.titleText?.trim() ? options.titleFontFamily : undefined,
      options.chordEnabled && options.chordTrackIds?.length ? options.chordFontFamily : undefined,
    ]);
    throwIfAborted();
    reportProgress(0.04);

    try {
      DOMAdapter.set(WebWorkerAdapter);
      renderer = new VidiRenderer({
        ...options,
        width: WORLD_WIDTH,
        height: WORLD_HEIGHT,
      });
      await renderer.init(outputCanvas, {
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
        requireWebGL: true,
      });
      renderer.setViewportSize(outputWidth, outputHeight);
      if (!renderer.renderer || renderer.renderer.type !== RendererType.WEBGL) {
        throw new Error('Pixi WebGL renderer is unavailable');
      }
    } catch (error) {
      renderer?.destroy();
      renderer = null;
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`WebGL export renderer is unavailable on this device/browser: ${reason}`);
    }

    const validAudioData = audioData && audioData.channels.length > 0 && audioData.sampleRate > 0
      ? audioData
      : null;
    const introDelay = Number.isFinite(options.introDelay) ? options.introDelay : 0;
    const midiDuration = typeof midiData?.duration === 'number' && Number.isFinite(midiData.duration) && midiData.duration >= 0
      ? midiData.duration
      : 0;
    const audioFileDuration = validAudioData ? validAudioData.channels[0].length / validAudioData.sampleRate : 0;
    const mediaDuration = Math.max(audioFileDuration, midiDuration);
    const fullDuration = Math.max(0, introDelay + mediaDuration);
    const exportStart = Math.max(0, Math.min(fullDuration, Number.isFinite(options.exportStartTime) ? (options.exportStartTime as number) : 0));
    const requestedEnd = Number.isFinite(options.exportEndTime) ? (options.exportEndTime as number) : fullDuration;
    const exportEnd = Math.max(exportStart, Math.min(fullDuration, requestedEnd));
    const totalDuration = exportEnd - exportStart;

    if (totalDuration <= 0) {
      throw new Error('Selected export range has zero duration.');
    }

    const fps = Number.isFinite(options.fps) && options.fps > 0 ? options.fps : 30;
    const exportBitrate = Math.round(Math.max(2, Math.min(80, options.exportBitrateMbps ?? 8)) * 1_000_000);
    const resolvedVideo = await resolveVideoEncoderConfig(type, outputWidth, outputHeight, exportBitrate, fps);
    if (!resolvedVideo) {
      throw new Error(`This browser does not support ${type.toUpperCase()} video encoding for ${outputWidth}x${outputHeight}@${fps}fps.`);
    }

    const hasAudioTrack = Boolean(validAudioData);
    const resolvedAudio = hasAudioTrack && validAudioData
      ? await resolveAudioEncoderConfig(type, validAudioData.sampleRate, validAudioData.channels.length)
      : null;
    if (hasAudioTrack && validAudioData && !resolvedAudio) {
      throw new Error(`This browser does not support ${type.toUpperCase()} audio encoding (${validAudioData.sampleRate}Hz).`);
    }

    const target = new BufferTarget();
    output = new Output({
      format: type === 'mp4' ? new Mp4OutputFormat() : new WebMOutputFormat(),
      target,
    });

    const videoSource = new EncodedVideoPacketSource(resolvedVideo.muxerCodec);
    output.addVideoTrack(videoSource, { frameRate: fps });

    let audioSource: EncodedAudioPacketSource | null = null;
    const outputAudioChannels = resolvedAudio?.config.numberOfChannels ?? 0;
    const targetAudioSampleRate = resolvedAudio?.config.sampleRate ?? validAudioData?.sampleRate ?? 48_000;
    if (hasAudioTrack && validAudioData && resolvedAudio) {
      audioSource = new EncodedAudioPacketSource(resolvedAudio.muxerCodec);
      output.addAudioTrack(audioSource);
      const audioPipeline = createConfiguredAudioPipeline({
        audioSource,
        encoderConfig: resolvedAudio.config,
        recordFatalError,
      });
      audioEncoder = audioPipeline.encoder;
      waitAudioWrites = audioPipeline.waitPendingWrites;
    }

    const videoPipeline = createConfiguredVideoPipeline({
      videoSource,
      encoderConfig: resolvedVideo.config,
      recordFatalError,
    });
    videoEncoder = videoPipeline.encoder;
    waitVideoWrites = videoPipeline.waitPendingWrites;

    await output.start();
    outputStarted = true;
    reportProgress(0.05);

    const fadeIn = Math.max(0, typeof options.exportFadeIn === 'number' && Number.isFinite(options.exportFadeIn) ? options.exportFadeIn : 0);
    const fadeOut = Math.max(0, typeof options.exportFadeOut === 'number' && Number.isFinite(options.exportFadeOut) ? options.exportFadeOut : 0);
    const totalFrames = Math.max(1, Math.round(fps * totalDuration));

    const audioPromise = (async () => {
      try {
        if (audioEncoder && validAudioData && outputAudioChannels > 0) {
          await runAudioEncodingLoop({
            audioEncoder,
            waitPendingWrites: waitAudioWrites,
            validAudioData,
            targetSampleRate: targetAudioSampleRate,
            outputAudioChannels,
            exportStart,
            introDelay,
            totalDuration,
            fadeIn,
            fadeOut,
            getFatalError: () => fatalError,
            throwIfAborted,
          });
        }
      } catch (err) {
        recordFatalError(err);
        throw err;
      }
    })();

    const videoPromise = (async () => {
      try {
        await runVideoEncodingLoop({
          videoEncoder: videoEncoder!,
          waitPendingWrites: waitVideoWrites,
          renderer: renderer!,
          outputCanvas: outputCanvas!,
          midiData,
          audioDuration: validAudioData?.duration,
          fps,
          totalFrames,
          exportStart,
          exportEnd,
          introDelay,
          offsetTime: Number.isFinite(options.offsetTime) ? (options.offsetTime as number) : 0,
          reportProgress,
          getFatalError: () => fatalError,
          throwIfAborted,
        });
      } catch (err) {
        recordFatalError(err);
        throw err;
      }
    })();

    const results = await Promise.allSettled([videoPromise, audioPromise]);
    const rejected = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (rejected) recordFatalError(rejected.reason);
    throwIfAborted();

    videoSource.close();
    audioSource?.close();

    await output.finalize();
    outputFinalized = true;

    const blob = new Blob([target.buffer || new ArrayBuffer(0)], {
      type: type === 'mp4' ? 'video/mp4' : 'video/webm',
    });
    self.postMessage({ progress: 1.0, blob, status: 'complete' });
  } catch (err: unknown) {
    if (!cancelled) {
      const message = err instanceof Error ? err.message : String(err);
      self.postMessage({ error: `Export Failed: ${message}` });
    } else {
      self.postMessage({ status: 'cancelled' });
    }
  } finally {
    activeCancelHandler = null;
    if (videoEncoder && videoEncoder.state !== 'closed') {
      try { videoEncoder.close(); } catch { /* ignore */ }
    }
    if (audioEncoder && audioEncoder.state !== 'closed') {
      try { audioEncoder.close(); } catch { /* ignore */ }
    }
    await Promise.allSettled([waitVideoWrites(), waitAudioWrites()]);
    if (output && outputStarted && !outputFinalized) {
      try { await output.cancel(); } catch { /* ignore */ }
    }
    if (outputCanvas && handleContextLost) {
      outputCanvas.removeEventListener('webglcontextlost', handleContextLost);
    }
    renderer?.destroy();
    renderer = null;
    options?.backgroundImageBitmap?.close();
    isJobRunning = false;
  }
};
