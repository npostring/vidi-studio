import { easeOutExpo } from './mathUtils';

const easeInOutExpo = (t: number) => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5
    ? Math.pow(2, 20 * t - 10) / 2
    : (2 - Math.pow(2, -20 * t + 10)) / 2;
};
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export const computeSinkAmount = (dt: number, duration: number) => {
  const attackTime = 0.14;
  const releaseTime = 0.28;
  if (dt < 0) return 0;
  const attackProgress = Math.min(1, dt / attackTime);
  const attack = easeInOutSine(attackProgress);
  const releaseStart = Math.max(duration, attackTime);
  if (dt < releaseStart) return attack;
  const relProgress = Math.min(1, (dt - releaseStart) / releaseTime);
  return 1 - easeInOutSine(relProgress);
};

export const computeStretchScale = (dt: number, amount = 1) => {
  const peakTime = 0.06;
  const reboundTime = 0.04;
  const settleTime = 0.1;
  const peakScale = 1.75;
  const reboundScale = 0.8;
  const strength = Math.max(0, Math.min(2, amount));
  const scale = (base: number) => 1 + (base - 1) * strength;
  if (dt < 0) return 1;
  if (dt < peakTime) return scale(1 + (peakScale - 1) * easeInOutExpo(Math.min(1, dt / peakTime)));
  if (dt < peakTime + reboundTime) {
    const reboundT = (dt - peakTime) / reboundTime;
    return scale(peakScale + (reboundScale - peakScale) * easeInOutSine(reboundT));
  }
  if (dt < peakTime + reboundTime + settleTime) {
    const settleT = (dt - peakTime - reboundTime) / settleTime;
    return scale(reboundScale + (1 - reboundScale) * easeOutCubic(settleT));
  }
  return 1;
};

export const computeGlowAlpha = (dt: number, duration: number) => {
  const attackTime = 0.07;
  const releaseTime = 0.08;
  if (dt < 0) return 0;
  const releaseStart = Math.max(duration, attackTime);
  const attack = easeOutCubic(Math.min(1, dt / attackTime));
  if (dt < releaseStart) return 0.22 + 0.78 * attack;
  const relT = Math.min(1, (dt - releaseStart) / releaseTime);
  return 0.58 * (1 - easeInOutSine(relT));
};

export const computeMarkerState = (dt: number, duration: number, attack = 0.18, release = 0.22) => {
  if (dt < 0) return { visible: false, scale: 0, alpha: 0 };
  let scale: number;
  if (dt < duration) {
    if (dt < attack) {
      const t = Math.min(1, dt / attack);
      scale = 0.08 + 0.92 * easeOutExpo(t);
    } else {
      const settleT = Math.min(1, (dt - attack) / 0.16);
      scale = 1 - 0.18 * easeOutCubic(settleT);
    }
  } else {
    const relT = Math.min(1, (dt - duration) / release);
    scale = 1 - easeInOutExpo(relT);
  }
  return { visible: scale > 0.08, scale, alpha: 1 };
};

export const computeMarkerHorizontalScale = (scrollSpeed: number) => {
  const safeSpeed = Math.max(0.05, scrollSpeed);
  const zoomBias = Math.log2(safeSpeed);
  // Plus side: keep default-or-larger. Minus side: shrink more noticeably.
  if (zoomBias >= 0) {
    return Math.max(1, Math.min(1.12, 1 + zoomBias * 0.04));
  }
  return Math.max(0.72, Math.min(1, 1 + zoomBias * 0.12));
};

const DEFAULT_MARKER_PITCH_RANGE = 83;

export const computeMarkerVerticalScale = (pitchRange: number) => {
  const safeRange = Math.max(1, pitchRange);
  const ratio = DEFAULT_MARKER_PITCH_RANGE / safeRange;
  // Make vertical zoom response more visible while still bounded.
  if (ratio >= 1) {
    return Math.max(1, Math.min(1.22, 1 + (ratio - 1) * 0.28));
  }
  return Math.max(0.68, Math.min(1, 1 - (1 - ratio) * 0.9));
};

export const getDashedPattern = (noteH: number) => {
  const dash = Math.max(6, Math.min(10, Math.round(noteH)));
  const gap = Math.max(4, Math.round(dash * 0.75));
  return { dash, gap };
};
