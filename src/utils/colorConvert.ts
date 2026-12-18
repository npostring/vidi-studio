import { clamp } from './number';

export type RgbColor = { r: number; g: number; b: number };
export type HsvColor = { h: number; s: number; v: number };

export const toHexValue = (color: number): string => {
  const safe = clamp(Math.trunc(Number.isFinite(color) ? color : 0), 0, 0xffffff);
  return safe.toString(16).padStart(6, '0').slice(-6).toUpperCase();
};

export const parseHexColor = (value: string): number | null => {
  const normalized = value.trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(normalized)) {
    const expanded = normalized
      .split('')
      .map(ch => `${ch}${ch}`)
      .join('');
    return Number.parseInt(expanded, 16);
  }
  if (/^[0-9a-f]{6}$/i.test(normalized)) {
    return Number.parseInt(normalized, 16);
  }
  return null;
};

export const colorToRgb = (color: number): RgbColor => {
  const safe = clamp(Math.trunc(Number.isFinite(color) ? color : 0), 0, 0xffffff);
  return {
    r: (safe >> 16) & 0xff,
    g: (safe >> 8) & 0xff,
    b: safe & 0xff,
  };
};

export const rgbToColor = ({ r, g, b }: RgbColor): number => {
  const sr = clamp(Math.round(Number.isFinite(r) ? r : 0), 0, 255);
  const sg = clamp(Math.round(Number.isFinite(g) ? g : 0), 0, 255);
  const sb = clamp(Math.round(Number.isFinite(b) ? b : 0), 0, 255);
  return (sr << 16) | (sg << 8) | sb;
};

export const rgbToHsv = ({ r, g, b }: RgbColor): HsvColor => {
  const red = clamp(r, 0, 255) / 255;
  const green = clamp(g, 0, 255) / 255;
  const blue = clamp(b, 0, 255) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let h = 0;

  if (delta > 0) {
    if (max === red) h = 60 * (((green - blue) / delta) % 6);
    else if (max === green) h = 60 * ((blue - red) / delta + 2);
    else h = 60 * ((red - green) / delta + 4);
  }

  return {
    h: h < 0 ? h + 360 : h,
    s: max === 0 ? 0 : delta / max,
    v: max,
  };
};

export const hsvToRgb = ({ h, s, v }: HsvColor): RgbColor => {
  const safeH = Number.isFinite(h) ? h : 0;
  const safeS = clamp(s, 0, 1);
  const safeV = clamp(v, 0, 1);
  const hue = ((safeH % 360) + 360) % 360;
  const sector = hue / 60;
  const chroma = safeV * safeS;
  const x = chroma * (1 - Math.abs((sector % 2) - 1));
  const match = safeV - chroma;
  let red = 0;
  let green = 0;
  let blue = 0;

  if (sector < 1) [red, green, blue] = [chroma, x, 0];
  else if (sector < 2) [red, green, blue] = [x, chroma, 0];
  else if (sector < 3) [red, green, blue] = [0, chroma, x];
  else if (sector < 4) [red, green, blue] = [0, x, chroma];
  else if (sector < 5) [red, green, blue] = [x, 0, chroma];
  else [red, green, blue] = [chroma, 0, x];

  return {
    r: Math.round((red + match) * 255),
    g: Math.round((green + match) * 255),
    b: Math.round((blue + match) * 255),
  };
};
