import type { ElementEntrance } from './renderOptions';

export const ELEMENT_ENTRANCE_OPTIONS: Array<{ value: ElementEntrance; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'fade', label: 'Fade' },
  { value: 'slide', label: 'Slide' },
  { value: 'scale', label: 'Scale' },
];

export type ElementAnimationState = {
  key: string;
  changedAt: number;
  visible: boolean;
};

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const easeInOutCubic = (value: number) => (
  value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2
);
export const ELEMENT_ENTER_SECONDS = 1;
export const ELEMENT_EXIT_START_SECONDS = 2;
export const ELEMENT_EXIT_SECONDS = 0.75;

export const getElementAnimation = (
  state: ElementAnimationState,
  key: string,
  visible: boolean,
  time: number,
  entrance: ElementEntrance = 'fade',
) => {
  if (state.key !== key || state.visible !== visible || time < state.changedAt) {
    state.key = key;
    state.changedAt = time;
    state.visible = visible;
  }
  const rawProgress = clamp01(Math.max(0, time - state.changedAt) / (visible ? ELEMENT_ENTER_SECONDS : ELEMENT_EXIT_SECONDS));
  const progress = easeInOutCubic(rawProgress);
  if (entrance === 'none') return { opacity: visible ? 1 : 0, offsetY: 0, scale: 1 };
  if (entrance === 'slide') {
    return {
      opacity: visible ? progress : 1 - progress,
      offsetY: visible ? (1 - progress) * 18 : progress * 18,
      scale: 1,
    };
  }
  if (entrance === 'scale') {
    return {
      opacity: visible ? progress : 1 - progress,
      offsetY: 0,
      scale: visible ? 0.92 + progress * 0.08 : 1 - progress * 0.08,
    };
  }
  return { opacity: visible ? progress : 1 - progress, offsetY: 0, scale: 1 };
};
