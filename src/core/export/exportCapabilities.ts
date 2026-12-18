export type ExportContainerType = 'mp4' | 'webm';

export type ResolvedVideoEncoderConfig = {
  config: VideoEncoderConfig;
  muxerCodec: 'avc' | 'vp9' | 'vp8';
};

export type ResolvedAudioEncoderConfig = {
  config: AudioEncoderConfig;
  muxerCodec: 'aac' | 'opus';
};

export const ensureEvenDimension = (value: number) => Math.max(2, Math.round(value / 2) * 2);

const getH264LevelId = (width: number, height: number, bitrate: number, fps: number) => {
  const macroblocks = Math.ceil(width / 16) * Math.ceil(height / 16);
  const macroblocksPerSecond = macroblocks * fps;
  // Cover low-res Level 3.1/4.0 (e.g. 480p@30fps) through high-res 60fps Level 5.1/5.2
  const level = [
    { id: '1F', maxMacroblocks: 3_600, maxMacroblocksPerSecond: 108_000, maxBitrate: 14_000_000 },
    { id: '28', maxMacroblocks: 8_192, maxMacroblocksPerSecond: 245_760, maxBitrate: 20_000_000 },
    { id: '29', maxMacroblocks: 8_192, maxMacroblocksPerSecond: 245_760, maxBitrate: 50_000_000 },
    { id: '2A', maxMacroblocks: 8_704, maxMacroblocksPerSecond: 522_240, maxBitrate: 50_000_000 },
    { id: '32', maxMacroblocks: 22_080, maxMacroblocksPerSecond: 589_824, maxBitrate: 135_000_000 },
    { id: '33', maxMacroblocks: 36_864, maxMacroblocksPerSecond: 983_040, maxBitrate: 240_000_000 },
    { id: '34', maxMacroblocks: 36_864, maxMacroblocksPerSecond: 2_073_600, maxBitrate: 240_000_000 },
  ].find(candidate => (
    macroblocks <= candidate.maxMacroblocks
    && macroblocksPerSecond <= candidate.maxMacroblocksPerSecond
    && bitrate <= candidate.maxBitrate
  ));
  return level?.id ?? '34';
};

const getVp9LevelId = (width: number, height: number, bitrate: number) => {
  const pictureSize = width * height;
  const level = [
    { id: '31', maxPictureSize: 921_600, maxBitrate: 12_000_000 },
    { id: '40', maxPictureSize: 2_228_224, maxBitrate: 18_000_000 },
    { id: '41', maxPictureSize: 2_228_224, maxBitrate: 30_000_000 },
    { id: '50', maxPictureSize: 8_912_896, maxBitrate: 60_000_000 },
    { id: '51', maxPictureSize: 8_912_896, maxBitrate: 120_000_000 },
  ].find(candidate => pictureSize <= candidate.maxPictureSize && bitrate <= candidate.maxBitrate);
  return level?.id ?? '51';
};

const CONFIG_PROBE_TIMEOUT_MS = 1500;
const UI_CAPABILITY_PROBE_TIMEOUT_MS = 500;
const PROBE_TIMED_OUT = Symbol('PROBE_TIMED_OUT');

const withTimeout = <T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T | typeof PROBE_TIMED_OUT> =>
  new Promise(resolve => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(PROBE_TIMED_OUT);
    }, timeoutMs);
    promise.then(
      value => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null as T);
      },
    );
  });

export const resolveVideoEncoderConfig = async (
  type: ExportContainerType,
  width: number,
  height: number,
  bitrate: number,
  fps: number,
  options?: { preferSoftwareFirst?: boolean; probeTimeoutMs?: number },
): Promise<ResolvedVideoEncoderConfig | null> => {
  if (typeof VideoEncoder === 'undefined' || typeof VideoEncoder.isConfigSupported !== 'function') {
    return null;
  }

  const safeWidth = ensureEvenDimension(width);
  const safeHeight = ensureEvenDimension(height);
  const timeoutMs = options?.probeTimeoutMs ?? CONFIG_PROBE_TIMEOUT_MS;

  const codecCandidates: Array<{ codec: string; muxerCodec: 'avc' | 'vp9' | 'vp8' }> = type === 'mp4'
    ? (() => {
        const levelId = getH264LevelId(safeWidth, safeHeight, bitrate, fps);
        const levelIds = levelId === '29' ? ['29', '2A'] : [levelId, '29'];
        return levelIds.flatMap(id => [
          { codec: `avc1.6400${id}`, muxerCodec: 'avc' as const },
          { codec: `avc1.4d00${id}`, muxerCodec: 'avc' as const },
          { codec: `avc1.4200${id}`, muxerCodec: 'avc' as const },
        ]);
      })()
    : (() => {
        const levelId = getVp9LevelId(safeWidth, safeHeight, bitrate);
        return [
          { codec: `vp09.00.${levelId}.08`, muxerCodec: 'vp9' },
          ...(levelId !== '41' ? [{ codec: 'vp09.00.41.08', muxerCodec: 'vp9' as const }] : []),
          { codec: 'vp8', muxerCodec: 'vp8' },
        ];
      })();

  // On the main thread, probe software only to avoid GPU hardware probe hangs on Linux/VM environments
  const accelCandidates: HardwareAcceleration[] = options?.preferSoftwareFirst
    ? ['prefer-software']
    : ['no-preference', 'prefer-software'];

  for (const hardwareAcceleration of accelCandidates) {
    let accelTimedOut = false;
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
        const support = await withTimeout(VideoEncoder.isConfigSupported(config), timeoutMs);
        if (support === PROBE_TIMED_OUT) {
          // Abort immediately if GPU/WebCodecs IPC is unresponsive to avoid stalling the renderer with repeated probes
          accelTimedOut = true;
          break;
        }
        if (support?.supported) {
          return { config: support.config ?? config, muxerCodec: candidate.muxerCodec };
        }
      } catch {
        // Fall back to next candidate for unsupported profiles/options
      }
    }
    if (accelTimedOut && options?.preferSoftwareFirst) {
      return null;
    }
  }
  return null;
};

export const resolveAudioEncoderConfig = async (
  type: ExportContainerType,
  sampleRate: number,
  numberOfChannels: number,
  probeTimeoutMs = CONFIG_PROBE_TIMEOUT_MS,
): Promise<ResolvedAudioEncoderConfig | null> => {
  if (typeof AudioEncoder === 'undefined' || typeof AudioEncoder.isConfigSupported !== 'function') {
    return null;
  }
  const channels = Math.max(1, Math.min(2, Math.trunc(numberOfChannels)));
  const rateCandidates = sampleRate === 48_000 ? [48_000] : [sampleRate, 48_000];

  const candidates: AudioEncoderConfig[] = rateCandidates.flatMap(rate => (
    type === 'mp4'
      ? [
          { codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: channels, bitrate: 192_000 },
          { codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: channels, bitrate: 128_000 },
        ]
      : [
          { codec: 'opus', sampleRate: rate, numberOfChannels: channels, bitrate: 320_000, opus: { complexity: 10 } } as AudioEncoderConfig,
          { codec: 'opus', sampleRate: rate, numberOfChannels: channels, bitrate: 192_000 },
          { codec: 'opus', sampleRate: rate, numberOfChannels: channels, bitrate: 128_000 },
        ]
  ));

  for (const config of candidates) {
    try {
      const support = await withTimeout(AudioEncoder.isConfigSupported(config), probeTimeoutMs);
      if (support === PROBE_TIMED_OUT) {
        return null;
      }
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
  if (typeof document !== 'undefined') {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) {
        // Skip WebCodecs GPU probing when WebGL is unavailable because IPC can hang
        return { mp4: false, webm: false };
      }
    } catch {
      return { mp4: false, webm: false };
    }
  }
  const probeOpts = { preferSoftwareFirst: true, probeTimeoutMs: UI_CAPABILITY_PROBE_TIMEOUT_MS };
  const webmVideo = await resolveVideoEncoderConfig('webm', 1280, 720, 8_000_000, 30, probeOpts);
  const webmAudio = webmVideo ? await resolveAudioEncoderConfig('webm', 48_000, 2, UI_CAPABILITY_PROBE_TIMEOUT_MS) : null;
  const mp4Video = await resolveVideoEncoderConfig('mp4', 1280, 720, 8_000_000, 30, probeOpts);
  const mp4Audio = mp4Video ? await resolveAudioEncoderConfig('mp4', 48_000, 2, UI_CAPABILITY_PROBE_TIMEOUT_MS) : null;
  return {
    mp4: Boolean(mp4Video && mp4Audio),
    webm: Boolean(webmVideo && webmAudio),
  };
};
