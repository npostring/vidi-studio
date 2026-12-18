import { clamp01 } from '../../utils/number';
import type { ElementEntrance } from './renderOptions';

export const ELEMENT_ENTRANCE_OPTIONS: Array<{ value: ElementEntrance; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'fade', label: 'Fade' },
  { value: 'slide', label: 'Slide' },
  { value: 'scale', label: 'Scale' },
];

const easeInOutCubic = (value: number) => (
  value < 0.5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2
);

export const ELEMENT_ENTER_SECONDS = 1;
export const ELEMENT_EXIT_SECONDS = 0.75;

export const getElementAnimation = (
  active: boolean,
  time: number,
  endTime: number | undefined,
  entrance: ElementEntrance = 'none',
  startTime = 0,
) => {
  const safeStart = Number.isFinite(startTime) ? startTime : 0;
  const safeTime = Number.isFinite(time) ? time : safeStart;
  const relativeTime = safeTime - safeStart;
  const relativeEndTime = typeof endTime === 'number' && Number.isFinite(endTime)
    ? endTime - safeStart
    : undefined;
  if (!active || relativeTime < 0 || (typeof relativeEndTime === 'number' && relativeTime >= relativeEndTime)) {
    return { opacity: 0, offsetY: 0, scale: 1 };
  }
  if (entrance === 'none') return { opacity: 1, offsetY: 0, scale: 1 };

  const enterProgress = easeInOutCubic(clamp01(Math.max(0, relativeTime) / ELEMENT_ENTER_SECONDS));
  const exitProgress = typeof relativeEndTime === 'number'
    ? easeInOutCubic(clamp01((relativeTime - (relativeEndTime - ELEMENT_EXIT_SECONDS)) / ELEMENT_EXIT_SECONDS))
    : 0;
  // Combine entrance and exit continuously so short display windows (< 1.75s) do not jump discontinuously
  const displacement = Math.max(1 - enterProgress, exitProgress);
  const opacity = enterProgress * (1 - exitProgress);

  if (entrance === 'slide') {
    return {
      opacity,
      offsetY: displacement * 18,
      scale: 1,
    };
  }
  if (entrance === 'scale') {
    return {
      opacity,
      offsetY: 0,
      scale: 1 - displacement * 0.08,
    };
  }
  return { opacity, offsetY: 0, scale: 1 };
};
