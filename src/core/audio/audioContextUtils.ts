const connectedMediaElements = new WeakSet<HTMLMediaElement>();

export const safeCloseAudioContext = async (ctx: AudioContext | null) => {
  if (!ctx) return;
  try {
    if (ctx.state !== 'closed') {
      await ctx.close();
    }
  } catch (err) {
    console.warn('AudioContext close failed:', err);
  }
};

/**
 * Lazily construct the WebAudio graph on actual playback start (user gesture)
 * to comply with Safari/iOS Autoplay Policy and avoid holding audio devices on file load.
 */
export const ensureMediaAudioGraph = (
  audio: HTMLAudioElement,
  audioCtxRef: { current: AudioContext | null },
  audioGainRef: { current: GainNode | null },
  initialGain: number,
): AudioContext | null => {
  if (audioCtxRef.current && audioGainRef.current && connectedMediaElements.has(audio)) {
    return audioCtxRef.current;
  }
  if (typeof AudioContext === 'undefined') {
    return null;
  }
  if (audioCtxRef.current && !connectedMediaElements.has(audio)) {
    void safeCloseAudioContext(audioCtxRef.current);
    audioCtxRef.current = null;
    audioGainRef.current = null;
  }
  const ctx = new AudioContext();
  const source = ctx.createMediaElementSource(audio);
  const gain = ctx.createGain();
  gain.gain.value = initialGain;
  source.connect(gain);
  gain.connect(ctx.destination);
  audio.volume = 1;
  connectedMediaElements.add(audio);
  audioCtxRef.current = ctx;
  audioGainRef.current = gain;
  return ctx;
};

export const isPlaybackAbortError = (error: unknown) => (
  typeof error === 'object'
  && error !== null
  && (error as { name?: unknown }).name === 'AbortError'
);
