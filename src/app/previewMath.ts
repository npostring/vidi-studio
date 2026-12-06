import { SCROLL_SPEED_MAX, SCROLL_SPEED_MIN } from '../core/config/defaults';
import { clamp } from '../utils/number';

export { SCROLL_SPEED_MAX, SCROLL_SPEED_MIN };
export const H_ZOOM_BASE_WIDTH_MULTIPLIER = 10;
export const DEFAULT_HORIZ_RATIO = 1 / H_ZOOM_BASE_WIDTH_MULTIPLIER;
export const SCROLL_SPEED_BASE = 100;
export const PITCH_MIN_SPAN = 36;
export const PITCH_MAX_SPAN = 127;
export const V_MIN_RATIO = PITCH_MIN_SPAN / PITCH_MAX_SPAN;
export const TOTAL_PITCH_RANGE = 127;

export const horizRatioFromSlider = (slider: number) => (
  DEFAULT_HORIZ_RATIO * Math.pow(10, -2 * clamp(slider, -1, 1))
);

export const sliderFromHorizRatio = (ratio: number) => {
  const r = Math.max(Number.EPSILON, ratio);
  return clamp(-Math.log10(r / DEFAULT_HORIZ_RATIO) / 2, -1, 1);
};

export const sliderFromScrollSpeed = (speed: number) => (
  clamp(
    Math.log(clamp(speed, SCROLL_SPEED_MIN, SCROLL_SPEED_MAX)) / Math.log(SCROLL_SPEED_BASE),
    -1,
    1
  )
);

export const scrollSpeedFromSlider = (slider: number) => (
  Math.pow(SCROLL_SPEED_BASE, clamp(slider, -1, 1))
);

export const pitchSliderFromVerticalRatio = (ratio: number) => (
  clamp(
    (clamp(ratio, V_MIN_RATIO, 1) * PITCH_MAX_SPAN - PITCH_MIN_SPAN) / (PITCH_MAX_SPAN - PITCH_MIN_SPAN),
    0,
    1
  )
);
