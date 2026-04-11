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
