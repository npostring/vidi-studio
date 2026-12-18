import { EncodedPacket, EncodedVideoPacketSource } from 'mediabunny';
import type { MidiRenderData } from '../engine/renderOptions';
import type { VidiRenderer } from '../engine/VidiRenderer';
import { waitForEncoderQueue } from './encoderQueue';

export const computeFramePtsMicros = (frameIndex: number, fps: number): { timestamp: number; duration: number } => {
  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 30;
  const timestamp = Math.round((frameIndex * 1_000_000) / safeFps);
  const nextTimestamp = Math.round(((frameIndex + 1) * 1_000_000) / safeFps);
  // Use PTS delta as frame duration to avoid timestamp overlaps or gaps between adjacent frames
  return {
    timestamp,
    duration: Math.max(1, nextTimestamp - timestamp),
  };
};

export const cloneVideoDecoderMeta = (meta?: EncodedVideoChunkMetadata): EncodedVideoChunkMetadata | undefined => {
  if (!meta) return undefined;
  if (!meta.decoderConfig) return { ...meta };
  const desc = meta.decoderConfig.description;
  let clonedDesc: ArrayBuffer | undefined;
  if (desc instanceof ArrayBuffer) {
    clonedDesc = desc.slice(0);
  } else if (ArrayBuffer.isView(desc)) {
    clonedDesc = desc.buffer.slice(desc.byteOffset, desc.byteOffset + desc.byteLength) as ArrayBuffer;
  }
  return {
    ...meta,
    decoderConfig: {
      ...meta.decoderConfig,
      ...(clonedDesc ? { description: clonedDesc } : {}),
    },
  };
};

export const createConfiguredVideoPipeline = (params: {
  videoSource: EncodedVideoPacketSource;
  encoderConfig: VideoEncoderConfig;
  recordFatalError: (err: unknown) => void;
}) => {
  const { videoSource, encoderConfig, recordFatalError } = params;
  let writeChain = Promise.resolve();

  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      const packet = EncodedPacket.fromEncodedChunk(chunk);
      const safeMeta = cloneVideoDecoderMeta(meta);
      writeChain = writeChain
        .then(() => videoSource.add(packet, safeMeta))
        .catch(recordFatalError);
    },
    error: e => recordFatalError(new Error(`VideoEncoder Error: ${e.message}`)),
  });

  encoder.configure(encoderConfig);

  return {
    encoder,
    waitPendingWrites: () => writeChain,
  };
};

export const runVideoEncodingLoop = async (params: {
  videoEncoder: VideoEncoder;
  waitPendingWrites: () => Promise<void>;
  renderer: VidiRenderer;
  outputCanvas: OffscreenCanvas;
  midiData: MidiRenderData;
  audioDuration: number | undefined;
  fps: number;
  totalFrames: number;
  exportStart: number;
  exportEnd: number;
  introDelay: number;
  offsetTime: number;
  reportProgress: (progress: number) => void;
  getFatalError: () => Error | null;
  throwIfAborted: () => void;
}) => {
  const {
    videoEncoder,
    waitPendingWrites,
    renderer,
    outputCanvas,
    midiData,
    audioDuration,
    fps,
    totalFrames,
    exportStart,
    exportEnd,
    introDelay,
    offsetTime,
    reportProgress,
    getFatalError,
    throwIfAborted,
  } = params;

  const keyFrameIntervalSeconds = 2;
  const keyFrameIntervalFrames = Math.max(1, Math.round(fps * keyFrameIntervalSeconds));
  let forceNextKeyFrame = false;

  for (let i = 0; i < totalFrames; i++) {
    throwIfAborted();
    const didForceFlush = await waitForEncoderQueue(videoEncoder, 'Video encoder', getFatalError);
    if (didForceFlush) {
      // Force the next frame to be a keyFrame since a stall-recovery flush() resets the GOP
      forceNextKeyFrame = true;
    }

    if (i % 30 === 0) {
      await new Promise(r => setTimeout(r, 0));
    }

    const videoTime = exportStart + i / fps;
    const renderTime = videoTime - introDelay + offsetTime;
    renderer.renderFrame(renderTime, midiData, audioDuration, true, exportStart, exportEnd);
    renderer.flushGpu();
    throwIfAborted();

    const { timestamp, duration } = computeFramePtsMicros(i, fps);
    const frame = new VideoFrame(outputCanvas, { timestamp, duration });
    const isKeyFrame = forceNextKeyFrame || i === 0 || i % keyFrameIntervalFrames === 0;
    forceNextKeyFrame = false;

    try {
      videoEncoder.encode(frame, { keyFrame: isKeyFrame });
    } finally {
      frame.close();
    }

    if (i % 30 === 0 || i === totalFrames - 1) {
      reportProgress(0.05 + ((i + 1) / totalFrames) * 0.9);
    }
  }

  throwIfAborted();
  await videoEncoder.flush();
  await waitPendingWrites();
  throwIfAborted();
};
