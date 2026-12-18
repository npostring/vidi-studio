export const easeOutExpo = (t: number): number => {
  if (!Number.isFinite(t) || t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.pow(2, -10 * t);
};

const fract = (x: number): number => x - Math.floor(x);

export const hash01 = (...vals: number[]): number => {
  let h = 0;
  for (let i = 0; i < vals.length; i++) {
    const v = Number.isFinite(vals[i]) ? vals[i] : 0;
    h += Math.sin(v * 12.9898 + h * 78.233) * 43758.5453;
  }
  return fract(Math.sin(h) * 43758.5453);
};
