import { EncodedAudioPacketSource, EncodedPacket } from 'mediabunny';
import { waitForEncoderQueue } from './encoderQueue';

export type WorkerAudioInput = {
  sampleRate: number;
  channels: Float32Array[];
  duration: number;
};

export const cloneAudioDecoderMeta = (meta?: EncodedAudioChunkMetadata): EncodedAudioChunkMetadata | undefined => {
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

const sampleChannelAt = (channel: Float32Array, srcPos: number): number => {
  const length = channel.length;
  if (srcPos < 0 || srcPos >= length) return 0;
  const i0 = Math.floor(srcPos);
  const frac = srcPos - i0;
  if (frac <= 1e-6 || i0 + 1 >= length) return channel[i0];
  return channel[i0] * (1 - frac) + channel[i0 + 1] * frac;
};

export const createConfiguredAudioPipeline = (params: {
  audioSource: EncodedAudioPacketSource;
  encoderConfig: AudioEncoderConfig;
  recordFatalError: (err: unknown) => void;
}) => {
  const { audioSource, encoderConfig, recordFatalError } = params;
  let writeChain = Promise.resolve();

  const encoder = new AudioEncoder({
    output: (chunk, meta) => {
      const packet = EncodedPacket.fromEncodedChunk(chunk);
      const safeMeta = cloneAudioDecoderMeta(meta);
      writeChain = writeChain
        .then(() => audioSource.add(packet, safeMeta))
        .catch(recordFatalError);
    },
    error: e => recordFatalError(new Error(`AudioEncoder Error: ${e.message}`)),
  });

  encoder.configure(encoderConfig);

  return {
    encoder,
    waitPendingWrites: () => writeChain,
  };
};

export const runAudioEncodingLoop = async (params: {
  audioEncoder: AudioEncoder;
  waitPendingWrites: () => Promise<void>;
  validAudioData: WorkerAudioInput;
  targetSampleRate: number;
  outputAudioChannels: number;
  exportStart: number;
  introDelay: number;
  totalDuration: number;
  fadeIn: number;
  fadeOut: number;
  getFatalError: () => Error | null;
  throwIfAborted: () => void;
}) => {
  const {
    audioEncoder,
    waitPendingWrites,
    validAudioData,
    targetSampleRate,
    outputAudioChannels,
    exportStart,
    introDelay,
    totalDuration,
    fadeIn,
    fadeOut,
    getFatalError,
    throwIfAborted,
  } = params;

  const sourceSampleRate = validAudioData.sampleRate;
  const sourceChannels = validAudioData.channels;
  const originalLength = sourceChannels[0].length;
  const totalAudioFrames = Math.ceil(totalDuration * targetSampleRate);
  const sameRate = sourceSampleRate === targetSampleRate;
  const sourceStartSec = exportStart - introDelay;
  const sourceStartFrame = Math.round(sourceStartSec * sourceSampleRate);
  const framesPerChunk = 16384;

  for (let frameStart = 0; frameStart < totalAudioFrames; frameStart += framesPerChunk) {
    throwIfAborted();
    const chunkFrames = Math.min(framesPerChunk, totalAudioFrames - frameStart);
    const chunk = new Float32Array(chunkFrames * outputAudioChannels);

    for (let i = 0; i < chunkFrames; i++) {
      const globalFrame = frameStart + i;
      const rangeTime = globalFrame / targetSampleRate;
      const srcPos = sameRate
        ? sourceStartFrame + globalFrame
        : (sourceStartSec + rangeTime) * sourceSampleRate;
      if (srcPos < 0 || srcPos >= originalLength) continue;

      const fadeInGain = fadeIn > 0 ? Math.max(0, Math.min(1, rangeTime / fadeIn)) : 1;
      const fadeOutGain = fadeOut > 0 ? Math.max(0, Math.min(1, (totalDuration - rangeTime) / fadeOut)) : 1;
      const gain = Math.min(fadeInGain, fadeOutGain);

      if (sourceChannels.length <= outputAudioChannels) {
        for (let ch = 0; ch < outputAudioChannels; ch++) {
          const src = sourceChannels[Math.min(ch, sourceChannels.length - 1)];
          const sample = sameRate ? src[srcPos | 0] : sampleChannelAt(src, srcPos);
          chunk[ch * chunkFrames + i] = sample * gain;
        }
      } else {
        let left = 0;
        let right = 0;
        for (let ch = 0; ch < sourceChannels.length; ch++) {
          const src = sourceChannels[ch];
          const sample = sameRate ? src[srcPos | 0] : sampleChannelAt(src, srcPos);
          if (ch % 2 === 0) left += sample;
          else right += sample;
        }
        const norm = 1 / Math.ceil(sourceChannels.length / 2);
        chunk[i] = left * norm * gain;
        if (outputAudioChannels > 1) {
          chunk[chunkFrames + i] = right * norm * gain;
        }
      }
    }

    const timestamp = Math.round((frameStart * 1_000_000) / targetSampleRate);
    const data = new AudioData({
      format: 'f32-planar',
      sampleRate: targetSampleRate,
      numberOfChannels: outputAudioChannels,
      numberOfFrames: chunkFrames,
      timestamp,
      data: chunk,
    });
    try {
      audioEncoder.encode(data);
    } finally {
      data.close();
    }

    await waitForEncoderQueue(audioEncoder, 'Audio encoder', getFatalError);

    if (frameStart % (framesPerChunk * 8) === 0) {
      await new Promise(r => setTimeout(r, 0));
    }
  }

  throwIfAborted();
  await audioEncoder.flush();
  await waitPendingWrites();
  throwIfAborted();
};
