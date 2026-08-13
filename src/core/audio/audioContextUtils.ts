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

export const isPlaybackAbortError = (error: unknown) => (
  typeof error === 'object'
  && error !== null
  && (error as { name?: unknown }).name === 'AbortError'
);
