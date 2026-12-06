export type ExportContainerType = 'mp4' | 'webm';

export type ResolvedVideoEncoderConfig = {
  config: VideoEncoderConfig;
  muxerCodec: 'avc' | 'vp9' | 'vp8';
};

export type ResolvedAudioEncoderConfig = {
  config: AudioEncoderConfig;
  muxerCodec: 'aac' | 'opus';
};

export const ensureEvenDimension = (value: number) => Math.max(2, Math.round(value) & ~1);

const getH264LevelId = (width: number, height: number, bitrate: number, fps: number) => {
  const macroblocks = Math.ceil(width / 16) * Math.ceil(height / 16);
  const macroblocksPerSecond = macroblocks * fps;
  const level = [
    { id: '29', maxMacroblocks: 8_192, maxMacroblocksPerSecond: 245_760, maxBitrate: 50_000_000 },
    { id: '2A', maxMacroblocks: 8_704, maxMacroblocksPerSecond: 522_240, maxBitrate: 50_000_000 },
    { id: '32', maxMacroblocks: 22_080, maxMacroblocksPerSecond: 589_824, maxBitrate: 135_000_000 },
  ].find(candidate => (
    macroblocks <= candidate.maxMacroblocks
    && macroblocksPerSecond <= candidate.maxMacroblocksPerSecond
    && bitrate <= candidate.maxBitrate
  ));
  return level?.id ?? '32';
};

const getVp9LevelId = (width: number, height: number, bitrate: number) => {
  const pictureSize = width * height;
  const level = [
    { id: '40', maxPictureSize: 2_228_224, maxBitrate: 18_000_000 },
    { id: '41', maxPictureSize: 2_228_224, maxBitrate: 30_000_000 },
    { id: '50', maxPictureSize: 8_912_896, maxBitrate: 60_000_000 },
    { id: '51', maxPictureSize: 8_912_896, maxBitrate: 120_000_000 },
  ].find(candidate => pictureSize <= candidate.maxPictureSize && bitrate <= candidate.maxBitrate);
  return level?.id ?? '52';
};

const CONFIG_PROBE_TIMEOUT_MS = 1500;

const withTimeout = <T,>(promise: Promise<T>, timeoutMs: number, fallback: T): Promise<T> => new Promise((resolve) => {
  let settled = false;
  const timer = setTimeout(() => {
    if (settled) return;
    settled = true;
    resolve(fallback);
  }, timeoutMs);
  promise.then(
    (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    },
    () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(fallback);
    },
  );
});

export const resolveVideoEncoderConfig = async (
  type: ExportContainerType,
  width: number,
  height: number,
  bitrate: number,
  fps: number,
  options?: { preferSoftwareFirst?: boolean },
): Promise<ResolvedVideoEncoderConfig | null> => {
  if (typeof VideoEncoder === 'undefined' || typeof VideoEncoder.isConfigSupported !== 'function') {
    return null;
  }
  const safeWidth = ensureEvenDimension(width);
  const safeHeight = ensureEvenDimension(height);

  const codecCandidates: Array<{ codec: string; muxerCodec: 'avc' | 'vp9' | 'vp8' }> = type === 'mp4'
    ? (() => {
        const levelId = getH264LevelId(safeWidth, safeHeight, bitrate, fps);
        return [
          { codec: `avc1.6400${levelId}`, muxerCodec: 'avc' }, // High
          { codec: `avc1.4d00${levelId}`, muxerCodec: 'avc' }, // Main
          { codec: `avc1.4200${levelId}`, muxerCodec: 'avc' }, // Baseline
        ];
      })()
    : (() => {
        const levelId = getVp9LevelId(safeWidth, safeHeight, bitrate);
        return [
          { codec: `vp09.00.${levelId}.08`, muxerCodec: 'vp9' },
          ...(levelId !== '41' ? [{ codec: 'vp09.00.41.08', muxerCodec: 'vp9' as const }] : []),
          { codec: 'vp8', muxerCodec: 'vp8' },
        ];
      })();

  // On the main thread, probe software first to avoid GPU hardware probe hangs on Linux/VM environments
  const accelCandidates: HardwareAcceleration[] = options?.preferSoftwareFirst
    ? ['prefer-software', 'no-preference']
    : ['no-preference', 'prefer-software'];
  for (const hardwareAcceleration of accelCandidates) {
    for (const candidate of codecCandidates) {
      const config: VideoEncoderConfig = {
        codec: candidate.codec,
        width: safeWidth,
        height: safeHeight,
        bitrate,
        framerate: fps,
        hardwareAcceleration,
      };
      try {
        const support = await withTimeout(
          VideoEncoder.isConfigSupported(config),
          CONFIG_PROBE_TIMEOUT_MS,
          null,
        );
        if (support?.supported) {
          return { config: support.config ?? config, muxerCodec: candidate.muxerCodec };
        }
      } catch {
        // Fall back to next candidate for unsupported profiles/options
      }
    }
  }
  return null;
};

export const resolveAudioEncoderConfig = async (
  type: ExportContainerType,
  sampleRate: number,
  numberOfChannels: number,
): Promise<ResolvedAudioEncoderConfig | null> => {
  if (typeof AudioEncoder === 'undefined' || typeof AudioEncoder.isConfigSupported !== 'function') {
    return null;
  }
  const channels = Math.max(1, Math.min(2, Math.trunc(numberOfChannels)));
  const candidates: AudioEncoderConfig[] = type === 'mp4'
    ? [
        { codec: 'mp4a.40.2', sampleRate, numberOfChannels: channels, bitrate: 192_000 },
        { codec: 'mp4a.40.2', sampleRate, numberOfChannels: channels, bitrate: 128_000 },
      ]
    : [
        { codec: 'opus', sampleRate, numberOfChannels: channels, bitrate: 320_000, opus: { complexity: 10 } } as AudioEncoderConfig,
        { codec: 'opus', sampleRate, numberOfChannels: channels, bitrate: 192_000 },
        { codec: 'opus', sampleRate, numberOfChannels: channels, bitrate: 128_000 },
      ];

  for (const config of candidates) {
    try {
      const support = await withTimeout(
        AudioEncoder.isConfigSupported(config),
        CONFIG_PROBE_TIMEOUT_MS,
        null,
      );
      if (support?.supported) {
        return {
          config: support.config ?? config,
          muxerCodec: type === 'mp4' ? 'aac' : 'opus',
        };
      }
    } catch {
      // Fall back to next candidate for unsupported options
    }
  }
  return null;
};

export const detectExportFormatSupport = async (): Promise<{ mp4: boolean; webm: boolean }> => {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
    return { mp4: false, webm: false };
  }
  const [mp4Video, mp4Audio, webmVideo, webmAudio] = await Promise.all([
    resolveVideoEncoderConfig('mp4', 1280, 720, 8_000_000, 30, { preferSoftwareFirst: true }),
    resolveAudioEncoderConfig('mp4', 48_000, 2),
    resolveVideoEncoderConfig('webm', 1280, 720, 8_000_000, 30, { preferSoftwareFirst: true }),
    resolveAudioEncoderConfig('webm', 48_000, 2),
  ]);
  return {
    mp4: Boolean(mp4Video && mp4Audio),
    webm: Boolean(webmVideo && webmAudio),
  };
};
