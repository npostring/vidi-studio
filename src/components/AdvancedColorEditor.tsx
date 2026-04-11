import type { PointerEvent as ReactPointerEvent } from 'react';
import { clamp } from '../utils/number';

type AdvancedColorEditorProps = {
  currentColor: number;
  onChange: (next: number) => void;
  wheelLabel: string;
  brightnessLabel: string;
  wheelClassName?: string;
};

const hsvToRgbHex = (h: number, s: number, v: number) => {
  const c = v * s;
  const hh = (h % 360) / 60;
  const x = c * (1 - Math.abs((hh % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh >= 0 && hh < 1) { r = c; g = x; b = 0; }
  else if (hh < 2) { r = x; g = c; b = 0; }
  else if (hh < 3) { r = 0; g = c; b = x; }
  else if (hh < 4) { r = 0; g = x; b = c; }
  else if (hh < 5) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  const m = v - c;
  const rr = Math.round((r + m) * 255);
  const gg = Math.round((g + m) * 255);
  const bb = Math.round((b + m) * 255);
  return (rr << 16) | (gg << 8) | bb;
};

const rgbHexToHsv = (color: number) => {
  const r = ((color >> 16) & 0xff) / 255;
  const g = ((color >> 8) & 0xff) / 255;
  const b = (color & 0xff) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta > 0) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : delta / max;
  return { h, s, v: max };
};

const getWheelColorFromPointer = (e: ReactPointerEvent<HTMLDivElement>, value = 1) => {
  const rect = e.currentTarget.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = e.clientX - cx;
  const dy = e.clientY - cy;
  const radius = rect.width / 2;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > radius) return null;
  const hue = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360;
  const sat = clamp(dist / radius, 0, 1);
  return hsvToRgbHex(hue, sat, clamp(value, 0, 1));
};

const setColorBrightness = (color: number, brightness: number) => {
  const { h, s } = rgbHexToHsv(color);
  return hsvToRgbHex(h, s, clamp(brightness, 0, 1));
};

export function AdvancedColorEditor({
  currentColor,
  onChange,
  wheelLabel,
  brightnessLabel,
  wheelClassName = 'color-popup-wheel',
}: AdvancedColorEditorProps) {
  const hsv = rgbHexToHsv(currentColor);
  return (
    <div className="color-popup-advanced">
      <div
        className={wheelClassName}
        role="slider"
        aria-label={wheelLabel}
        onPointerDown={(e) => {
          const color = getWheelColorFromPointer(e, hsv.v);
          if (color !== null) onChange(color);
        }}
        onPointerMove={(e) => {
          if ((e.buttons & 1) === 0) return;
          const color = getWheelColorFromPointer(e, hsv.v);
          if (color !== null) onChange(color);
        }}
      />
      <div className="color-popup-brightness">
        <span className="color-popup-brightness-label">{brightnessLabel}</span>
        <input
          className="color-popup-brightness-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={Math.round(hsv.v * 100)}
          onChange={(e) => onChange(setColorBrightness(currentColor, Number(e.currentTarget.value) / 100))}
        />
      </div>
    </div>
  );
}
