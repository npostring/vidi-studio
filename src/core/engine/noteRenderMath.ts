import { easeOutExpo, hash01 } from './mathUtils';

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
  const safeAttack = Math.max(0.001, attack);
  const safeRelease = Math.max(0.001, release);
  const safeDuration = Math.max(0, duration);
  const activeScaleAt = (t: number) => {
    if (t < safeAttack) {
      return 0.08 + 0.92 * easeOutExpo(Math.min(1, t / safeAttack));
    }
    const settleT = Math.min(1, (t - safeAttack) / 0.16);
    return 1 - 0.18 * easeOutCubic(settleT);
  };
  let scale: number;
  if (dt < safeDuration) {
    scale = activeScaleAt(dt);
  } else {
    const releaseStartScale = activeScaleAt(safeDuration);
    const relT = Math.min(1, (dt - safeDuration) / safeRelease);
    scale = releaseStartScale * (1 - easeInOutExpo(relT));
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

export type BrushPoint = { x: number; y: number };

export type BrushStrokeSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  alpha: number;
};

export const getBrushStrokeVariant = (time: number) => Math.floor(Math.max(0, time) * 6) % 8;

export const getBrushStrokePath = (x: number, y: number, w: number, h: number, variant = 0, brushSeed = 0): BrushPoint[] => {
  const safeW = Math.max(0, w);
  const safeH = Math.max(0, h);
  const seed = Math.round(brushSeed + safeW * 17 + safeH * 7 + variant * 97);
  const random = (...parts: number[]) => hash01(seed, ...parts);
  const steps = Math.min(120, Math.max(3, Math.ceil(safeW / Math.max(5, safeH * 0.9))));
  const roughness = Math.max(0.5, Math.min(2.2, safeH * 0.24));
  const jitter = (index: number, edge: number) => (random(index, edge) - 0.5) * roughness;
  const waveAmplitude = Math.max(0.7, Math.min(2.8, safeH * 0.38));
  const waveCycles = 0.8 + random(31) * 1.1;
  const wave = (t: number, edge: number) => {
    const phase = random(edge, 32) * Math.PI * 2;
    const secondaryPhase = random(edge, 33) * Math.PI * 2;
    return (Math.sin(t * Math.PI * 2 * waveCycles + phase) * 0.72
      + Math.sin(t * Math.PI * waveCycles + secondaryPhase) * 0.28) * waveAmplitude;
  };
  const capJitter = (edge: number) => (random(edge, 11) - 0.5) * Math.min(Math.max(1, safeH), Math.max(1, safeW * 0.12));
  const points: BrushPoint[] = [];
  const leftTopX = x + capJitter(21);
  const rightTopX = x + safeW + capJitter(22);
  const rightBottomX = x + safeW + capJitter(23);
  const leftBottomX = x + capJitter(24);

  points.push({ x: leftTopX, y: y + wave(0, 1) + jitter(0, 1) });
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    points.push({ x: x + safeW * t, y: y + wave(t, 1) + jitter(i, 1) });
  }
  points.push({ x: rightTopX, y: y + wave(1, 1) + jitter(steps, 1) });
  points.push({ x: rightBottomX, y: y + safeH * 0.5 + jitter(0, 2) });
  for (let i = steps; i >= 0; i--) {
    const edgeX = i === steps ? rightBottomX : i === 0 ? leftBottomX : x + safeW * (i / steps);
    const t = i / steps;
    points.push({ x: edgeX, y: y + safeH + wave(t, 3) + jitter(i, 3) });
  }
  points.push({ x: leftBottomX, y: y + safeH * 0.5 + jitter(0, 4) });
  return points;
};

export const getBrushStrokeSegments = (x: number, y: number, w: number, h: number, variant = 0, brushSeed = 0): BrushStrokeSegment[] => {
  const safeW = Math.max(0, w);
  const safeH = Math.max(0, h);
  const seed = Math.round(brushSeed + safeW * 17 + safeH * 7 + variant * 97);
  const random = (...parts: number[]) => hash01(seed, ...parts);
  const rows = Math.max(2, Math.min(7, Math.round(safeH / 1.5)));
  const segments: BrushStrokeSegment[] = [];
  const maxSegmentsPerRow = 40;

  // Keep the texture stable while a note scrolls; x is intentionally excluded from the seed.
  for (let row = 0; row < rows; row++) {
    const edgeBand = Math.max(1, safeH * 0.5);
    const edge = row % 2 === 0 ? 0 : 1;
    const rowY = edge === 0
      ? y + (random(row, 0) - 0.5) * edgeBand
      : y + safeH + (random(row, 0) - 0.5) * edgeBand;
    const rowJitter = Math.min(1.6, Math.max(0.4, safeH * 0.24));
    let cursor = x - random(row, 1) * 1.5;
    let index = 0;
    while (cursor < x + safeW && index < maxSegmentsPerRow) {
      cursor += 0.35 + random(row, index, 2) * Math.max(0.8, safeH * 0.52);
      if (cursor >= x + safeW) break;
      const length = Math.max(1, safeH * (0.55 + random(row, index, 3) * 1.7));
      const end = Math.min(x + safeW, cursor + length);
      if (end - cursor > 0.45) {
        const y1 = rowY + (random(row, index, 4) - 0.5) * rowJitter;
        const y2 = rowY + (random(row, index, 5) - 0.5) * rowJitter;
        segments.push({
          x1: cursor,
          y1,
          x2: end,
          y2,
          width: Math.max(0.45, Math.min(2.2, safeH * (0.16 + random(row, index, 6) * 0.24))),
          alpha: 0.42 + random(row, index, 7) * 0.58,
        });
        if (random(row, index, 8) > 0.48) {
          const bristleStart = cursor + random(row, index, 9) * Math.max(0, end - cursor - 0.5);
          const bristleEnd = Math.min(x + safeW, bristleStart + Math.max(0.7, safeH * (0.22 + random(row, index, 10) * 0.65)));
          const bristleY = rowY + (random(row, index, 11) - 0.5) * safeH * 0.8;
          segments.push({
            x1: bristleStart,
            y1: bristleY,
            x2: bristleEnd,
            y2: bristleY + (random(row, index, 12) - 0.5) * 0.8,
            width: Math.max(0.3, Math.min(1, safeH * 0.14)),
            alpha: 0.18 + random(row, index, 13) * 0.34,
          });
        }
      }
      cursor = end;
      index++;
    }
  }
  return segments;
};
