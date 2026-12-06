import { useCallback, useEffect, useRef } from 'react';
import type { MutableRefObject, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { PlaybackRange } from '../core/audio/audioFade';
import { LEFT_PANE_WIDTH_BOUNDS, RIGHT_PANE_WIDTH_BOUNDS } from '../core/config/defaults';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { clamp } from '../utils/number';
import { safeSetPointerCapture } from '../utils/pointer';

type ResizeMode = 'left' | 'right';
type ExportRangeEdge = 'start' | 'end' | 'range';

type UsePreviewGesturesArgs = {
  duration: number;
  exportStartTime: number;
  exportEndTime: number;
  setExportRange: (range: { start: number; end: number }) => void;
  videoTimeRef: MutableRefObject<number>;
  playbackRangeRef: MutableRefObject<PlaybackRange>;
  viewStartTime: number;
  viewDuration: number;
  isPlayingRef: MutableRefObject<boolean>;
  playbackSeekRef: RefObject<HTMLDivElement | null>;
  verticalRangeRef: RefObject<HTMLDivElement | null>;
  optionsPitchMin: number;
  optionsPitchMax: number;
  optionsRef: MutableRefObject<PreviewRenderOptions>;
  midiPitchCenterRef: MutableRefObject<number>;
  pitchMinSpan: number;
  totalPitchRange: number;
  leftPaneWidth: number;
  rightPaneWidth: number;
  horizRatioFromSlider: (slider: number) => number;
  applyHorizontalViewport: (start: number, viewDuration: number, totalDuration?: number) => void;
  applyPitchViewport: (start: number, span: number) => void;
  seekToVideoTime: (time: number) => void;
  setLeftPaneWidth: (value: number) => void;
  setRightPaneWidth: (value: number) => void;
};

export const usePreviewGestures = ({
  duration,
  exportStartTime,
  exportEndTime,
  setExportRange,
  videoTimeRef,
  playbackRangeRef,
  viewStartTime,
  viewDuration,
  isPlayingRef,
  playbackSeekRef,
  verticalRangeRef,
  optionsPitchMin,
  optionsPitchMax,
  optionsRef,
  midiPitchCenterRef,
  pitchMinSpan,
  totalPitchRange,
  leftPaneWidth,
  rightPaneWidth,
  horizRatioFromSlider,
  applyHorizontalViewport,
  applyPitchViewport,
  seekToVideoTime,
  setLeftPaneWidth,
  setRightPaneWidth,
}: UsePreviewGesturesArgs) => {
  const verticalZoomAnchorCenterRef = useRef<number | null>(null);
  const activeDragCleanupRef = useRef<(() => void) | null>(null);
  const bindGlobalPointerDrag = useCallback((
    onMove: (ev: PointerEvent) => void,
  ) => {
    activeDragCleanupRef.current?.();
    const finalize = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', onBlur);
      if (activeDragCleanupRef.current === finalize) {
        activeDragCleanupRef.current = null;
      }
    };
    const onPointerUp = () => finalize();
    const onPointerCancel = () => finalize();
    const onBlur = () => finalize();

    activeDragCleanupRef.current = finalize;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onPointerUp, { once: true });
    window.addEventListener('pointercancel', onPointerCancel, { once: true });
    window.addEventListener('blur', onBlur, { once: true });
  }, []);

  useEffect(() => () => {
    activeDragCleanupRef.current?.();
  }, []);

  const handleHorizZoom = useCallback((v: number) => {
    const clamped = Math.max(-1, Math.min(1, +v.toFixed(2)));
    if (duration > 0) {
      const centerTime = isPlayingRef.current ? videoTimeRef.current : (viewStartTime + viewDuration / 2);
      const nextDuration = duration * horizRatioFromSlider(clamped);
      applyHorizontalViewport(centerTime - nextDuration / 2, nextDuration);
    }
  }, [applyHorizontalViewport, duration, horizRatioFromSlider, isPlayingRef, videoTimeRef, viewDuration, viewStartTime]);

  const handleVerticalZoom = useCallback((v: number) => {
    const slider = clamp(v, 0, 1);
    const nextSpan = Math.round(pitchMinSpan + (totalPitchRange - pitchMinSpan) * slider);
    const currentMin = optionsRef.current.pitchMin ?? optionsPitchMin;
    const currentMax = optionsRef.current.pitchMax ?? optionsPitchMax;
    const fallbackCenter = (currentMin + currentMax) / 2;
    const centerRef = midiPitchCenterRef.current;
    const liveCenter = Number.isFinite(centerRef)
      ? clamp(centerRef, 0, totalPitchRange)
      : fallbackCenter;
    const anchoredCenter = verticalZoomAnchorCenterRef.current;
    const currentCenter = Number.isFinite(anchoredCenter ?? NaN)
      ? (anchoredCenter as number)
      : liveCenter;
    applyPitchViewport(currentCenter - nextSpan / 2, nextSpan);
  }, [applyPitchViewport, midiPitchCenterRef, optionsPitchMax, optionsPitchMin, optionsRef, pitchMinSpan, totalPitchRange]);

  const startVerticalZoomSliderEdit = useCallback(() => {
    const currentMin = optionsRef.current.pitchMin ?? optionsPitchMin;
    const currentMax = optionsRef.current.pitchMax ?? optionsPitchMax;
    const fallbackCenter = (currentMin + currentMax) / 2;
    const centerRef = midiPitchCenterRef.current;
    verticalZoomAnchorCenterRef.current = Number.isFinite(centerRef)
      ? clamp(centerRef, 0, totalPitchRange)
      : fallbackCenter;
  }, [midiPitchCenterRef, optionsPitchMax, optionsPitchMin, optionsRef, totalPitchRange]);

  const endVerticalZoomSliderEdit = useCallback(() => {
    verticalZoomAnchorCenterRef.current = null;
  }, []);

  const startPlaybackSeekEdit = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!playbackSeekRef.current || !duration) return;
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    const rect = playbackSeekRef.current.getBoundingClientRect();
    const barWidth = Math.max(1, rect.width);

    const applyFromClientX = (clientX: number) => {
      const ratio = clamp((clientX - rect.left) / barWidth, 0, 1);
      seekToVideoTime(ratio * duration);
    };

    applyFromClientX(e.clientX);
    bindGlobalPointerDrag((ev) => applyFromClientX(ev.clientX));
  }, [bindGlobalPointerDrag, duration, playbackSeekRef, seekToVideoTime]);

  const startExportRangeEdit = useCallback((edge: ExportRangeEdge, e: ReactPointerEvent<HTMLElement>) => {
    if (!playbackSeekRef.current || !duration) return;
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    const rect = playbackSeekRef.current.getBoundingClientRect();
    const barWidth = Math.max(1, rect.width);
    const currentStart = clamp(exportStartTime, 0, duration);
    const currentEnd = clamp(exportEndTime || duration, currentStart, duration);
    const minimumRange = Math.min(0.1, duration);
    const rangeDuration = currentEnd - currentStart;
    const snapThreshold = Math.max(0.08, Math.min(0.4, (duration / barWidth) * 10));
    const snapTargets = edge === 'range'
      ? [0, Math.max(0, duration - rangeDuration)]
      : edge === 'start' ? [0, currentEnd] : [currentStart, duration];
    const locatorTime = edge === 'start' ? currentStart : currentEnd;
    const rangeStartX = rect.left + (currentStart / duration) * barWidth;
    const grabOffsetX = edge === 'range'
      ? rangeStartX - e.clientX
      : rect.left + (locatorTime / duration) * barWidth - e.clientX;

    const dragStartX = e.clientX;
    const applyRange = (start: number, end: number) => {
      playbackRangeRef.current = { ...playbackRangeRef.current, start, end };
      setExportRange({ start, end });
      if (!isPlayingRef.current) return;
      const current = videoTimeRef.current;
      if (current < start) seekToVideoTime(start);
      else if (current >= end) seekToVideoTime(end);
    };
    const applyFromClientX = (clientX: number, allowSnap: boolean) => {
      const rawTime = clamp(((clientX + grabOffsetX - rect.left) / barWidth) * duration, 0, duration);
      const nearestSnap = allowSnap
        ? snapTargets.reduce<number | null>((nearest, target) => (
            Math.abs(target - rawTime) <= snapThreshold
              && (nearest === null || Math.abs(target - rawTime) < Math.abs(nearest - rawTime))
              ? target
              : nearest
          ), null)
        : null;
      const nextTime = nearestSnap ?? rawTime;
      if (edge === 'range') {
        const nextStart = clamp(nextTime, 0, Math.max(0, duration - rangeDuration));
        applyRange(nextStart, nextStart + rangeDuration);
        return;
      }
      if (edge === 'start') {
        const nextStart = Math.min(nextTime, currentEnd - minimumRange);
        applyRange(nextStart, currentEnd);
      } else {
        applyRange(currentStart, Math.max(nextTime, currentStart + minimumRange));
      }
    };

    applyFromClientX(e.clientX, false);
    bindGlobalPointerDrag((ev) => applyFromClientX(ev.clientX, Math.abs(ev.clientX - dragStartX) > 4));
  }, [bindGlobalPointerDrag, duration, exportEndTime, exportStartTime, isPlayingRef, playbackRangeRef, playbackSeekRef, seekToVideoTime, setExportRange, videoTimeRef]);

  const startVerticalScrollEdit = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!verticalRangeRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    const rect = verticalRangeRef.current.getBoundingClientRect();
    const barHeight = Math.max(1, rect.height);
    const currentMin = optionsRef.current.pitchMin ?? optionsPitchMin;
    const currentMax = optionsRef.current.pitchMax ?? optionsPitchMax;
    const viewPitchStart = currentMin;
    const viewPitchDuration = Math.max(currentMax - currentMin, pitchMinSpan);
    const thumbHeight = Math.max(16, (viewPitchDuration / totalPitchRange) * barHeight);
    const maxThumbTop = Math.max(0, barHeight - thumbHeight);
    const thumbTop = maxThumbTop > 0
      ? (1 - (viewPitchStart / Math.max(0.001, totalPitchRange - viewPitchDuration))) * maxThumbTop
      : 0;
    const downY = e.clientY - rect.top;
    const insideThumb = downY >= thumbTop && downY <= (thumbTop + thumbHeight);
    const dragOffset = insideThumb ? (downY - thumbTop) : (thumbHeight / 2);

    bindGlobalPointerDrag((ev) => {
      const y = ev.clientY - rect.top;
      const nextThumbTop = clamp(y - dragOffset, 0, maxThumbTop);
      const nextStartPitch = maxThumbTop > 0
        ? (1 - (nextThumbTop / maxThumbTop)) * Math.max(0, totalPitchRange - viewPitchDuration)
        : 0;
      applyPitchViewport(nextStartPitch, viewPitchDuration);
    });
  }, [
    applyPitchViewport,
    bindGlobalPointerDrag,
    optionsPitchMax,
    optionsPitchMin,
    optionsRef,
    pitchMinSpan,
    totalPitchRange,
    verticalRangeRef,
  ]);

  const startPaneResize = useCallback((mode: ResizeMode) => (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startLeft = leftPaneWidth;
    const startRight = rightPaneWidth;

    bindGlobalPointerDrag((ev) => {
      const dx = ev.clientX - startX;
      if (mode === 'left') {
        setLeftPaneWidth(clamp(startLeft + dx, LEFT_PANE_WIDTH_BOUNDS.min, LEFT_PANE_WIDTH_BOUNDS.max));
        return;
      }
      setRightPaneWidth(clamp(startRight - dx, RIGHT_PANE_WIDTH_BOUNDS.min, RIGHT_PANE_WIDTH_BOUNDS.max));
    });
  }, [bindGlobalPointerDrag, leftPaneWidth, rightPaneWidth, setLeftPaneWidth, setRightPaneWidth]);

  return {
    handleHorizZoom,
    handleVerticalZoom,
    startVerticalZoomSliderEdit,
    endVerticalZoomSliderEdit,
    startPlaybackSeekEdit,
    startExportRangeEdit,
    startVerticalScrollEdit,
    startPaneResize,
  };
};
