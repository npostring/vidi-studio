export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

const fract = (x: number) => x - Math.floor(x);

export const hash01 = (...vals: number[]) => {
  let h = 0;
  for (let i = 0; i < vals.length; i++) {
    h += Math.sin(vals[i] * 12.9898 + h * 78.233) * 43758.5453;
  }
  return fract(Math.sin(h) * 43758.5453);
};
