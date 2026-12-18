export type DeterministicRng = () => number;

const UINT32_MAX = 0x100000000;

export const hashSeed = (...values: number[]): number => {
  let h = 0x811c9dc5;
  for (const value of values) {
    const normalized = Number.isFinite(value) ? Math.round(value * 1000) : 0;
    h ^= normalized >>> 0;
    h = Math.imul(h, 0x01000193);
    // Mix upper bits as integers so timestamps or seeds exceeding 32-bit do not lose high-order entropy
    h ^= Math.floor(normalized / UINT32_MAX) >>> 0;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

export const createDeterministicRng = (seed: number): DeterministicRng => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_MAX;
  };
};

export const sampleRange = (rng: DeterministicRng, min: number, max: number): number =>
  min + (max - min) * rng();
