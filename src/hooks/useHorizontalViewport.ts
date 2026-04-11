import { useCallback } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { H_MIN_RATIO, sliderFromHorizRatio } from '../app/previewMath';
import { WORLD_WIDTH } from '../core/config/defaults';
import { clamp } from '../utils/number';

type Args = {
  duration: number;
  optionsRef: React.MutableRefObject<PreviewRenderOptions>;
  viewDurationRef: React.MutableRefObject<number>;
  setViewStartTime: React.Dispatch<React.SetStateAction<number>>;
  setViewDuration: React.Dispatch<React.SetStateAction<number>>;
  setScrollSlider: React.Dispatch<React.SetStateAction<number>>;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
};

export function useHorizontalViewport({
  duration,
  optionsRef,
  viewDurationRef,
  setViewStartTime,
  setViewDuration,
  setScrollSlider,
  setOptions,
}: Args) {
  const clampTimeWindow = useCallback((start: number, durationValue: number, total: number) => {
    if (total <= 0) {
      return { start: 0, duration: 1 };
    }
    const minDuration = Math.max(total * H_MIN_RATIO, 0.001);
    const nextDuration = clamp(durationValue, minDuration, total);
    const nextStart = clamp(start, 0, total - nextDuration);
    return { start: nextStart, duration: nextDuration };
  }, []);

  const applyHorizontalViewport = useCallback((start: number, durationValue: number, totalOverride?: number) => {
    const total = totalOverride ?? duration;
    const next = clampTimeWindow(start, durationValue, total);
    viewDurationRef.current = next.duration;
    setViewStartTime(next.start);
    setViewDuration(next.duration);
    const ratio = total > 0 ? next.duration / total : 1;
    const nextSlider = sliderFromHorizRatio(ratio);
    setScrollSlider(nextSlider);
    const logicalWidth = Math.max(1, optionsRef.current.width || WORLD_WIDTH);
    const nextScrollSpeed = Math.max(0.001, logicalWidth / (270 * Math.max(0.001, next.duration)));
    setOptions(prev => (
      Math.abs(prev.scrollSpeed - nextScrollSpeed) < 0.000001
        ? prev
        : { ...prev, scrollSpeed: nextScrollSpeed }
    ));
    return next;
  }, [clampTimeWindow, duration, optionsRef, setOptions, setScrollSlider, setViewDuration, setViewStartTime, viewDurationRef]);

  return { applyHorizontalViewport };
}
