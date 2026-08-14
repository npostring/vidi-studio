export type PlaybackRange = {
  start: number;
  end: number;
  fadeIn: number;
  fadeOut: number;
};

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export const clampToPlaybackRange = (videoTime: number, range: PlaybackRange) => (
  range.end > range.start
    ? Math.max(range.start, Math.min(range.end, videoTime))
    : videoTime
);

export const getRangeGain = (videoTime: number, range: PlaybackRange, baseGain: number) => {
  if (range.end <= range.start || videoTime < range.start || videoTime > range.end) return baseGain;
  const fadeInGain = range.fadeIn > 0 ? clamp01((videoTime - range.start) / range.fadeIn) : 1;
  const fadeOutGain = range.fadeOut > 0 ? clamp01((range.end - videoTime) / range.fadeOut) : 1;
  return baseGain * Math.min(fadeInGain, fadeOutGain);
};
