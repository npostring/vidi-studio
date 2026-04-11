import { clamp } from '../utils/number';

export const H_MIN_RATIO = 0.01;
export const H_ZOOM_BASE_WIDTH_MULTIPLIER = 10;
export const DEFAULT_HORIZ_RATIO = clamp(1 / H_ZOOM_BASE_WIDTH_MULTIPLIER, H_MIN_RATIO, 1);
export const PITCH_MIN_SPAN = 36;
export const PITCH_MAX_SPAN = 127;
export const V_MIN_RATIO = PITCH_MIN_SPAN / PITCH_MAX_SPAN;
export const TOTAL_PITCH_RANGE = 127;

export const horizZoomParamFromSlider = (slider: number) => Math.pow(10, clamp(slider, -1, 1));

export const horizRatioFromSlider = (slider: number) => (
  clamp(1 / (H_ZOOM_BASE_WIDTH_MULTIPLIER * horizZoomParamFromSlider(slider)), H_MIN_RATIO, 1)
);

export const sliderFromHorizRatio = (ratio: number) => {
  const r = clamp(ratio, H_MIN_RATIO, 1);
  const zoomParam = 1 / (H_ZOOM_BASE_WIDTH_MULTIPLIER * r);
  return clamp(Math.log10(zoomParam), -1, 1);
};

export const sliderFromScrollSpeed = (speed: number) => (
  clamp(Math.log10(clamp(speed, 0.1, 10)), -1, 1)
);

export const pitchSliderFromVerticalRatio = (ratio: number) => (
  clamp(
    (clamp(ratio, V_MIN_RATIO, 1) * PITCH_MAX_SPAN - PITCH_MIN_SPAN) / (PITCH_MAX_SPAN - PITCH_MIN_SPAN),
    0,
    1
  )
);
