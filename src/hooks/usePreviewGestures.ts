import { useCallback, useRef } from 'react';
import type { MutableRefObject, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';

type ResizeMode = 'left' | 'right';

type UsePreviewGesturesArgs = {
  duration: number;
  currentTime: number;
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
  clamp: (value: number, min: number, max: number) => number;
  horizRatioFromSlider: (slider: number) => number;
  applyHorizontalViewport: (start: number, viewDuration: number, totalDuration?: number) => void;
  applyPitchViewport: (start: number, span: number) => void;
  seekToVideoTime: (time: number) => void;
  setLeftPaneWidth: (value: number) => void;
  setRightPaneWidth: (value: number) => void;
};

export const usePreviewGestures = ({
  duration,
  currentTime,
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
  clamp,
  horizRatioFromSlider,
  applyHorizontalViewport,
  applyPitchViewport,
  seekToVideoTime,
  setLeftPaneWidth,
  setRightPaneWidth,
}: UsePreviewGesturesArgs) => {
  const verticalZoomAnchorCenterRef = useRef<number | null>(null);
  const bindGlobalPointerDrag = useCallback((
    onMove: (ev: PointerEvent) => void,
    onFinalize: (reason: 'pointerup' | 'pointercancel' | 'blur') => void,
  ) => {
    const finalize = (reason: 'pointerup' | 'pointercancel' | 'blur') => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', onBlur);
      if (reason !== 'pointerup') {
        console.warn(`[listener cleanup anomaly] drag finalized via ${reason}`);
      }
      onFinalize(reason);
    };
    const onPointerUp = () => finalize('pointerup');
    const onPointerCancel = () => finalize('pointercancel');
    const onBlur = () => finalize('blur');

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onPointerUp, { once: true });
    window.addEventListener('pointercancel', onPointerCancel, { once: true });
    window.addEventListener('blur', onBlur, { once: true });
  }, []);

  const handleHorizZoom = useCallback((v: number) => {
    const clamped = Math.max(-1, Math.min(1, +v.toFixed(2)));
    if (duration > 0) {
      const centerTime = isPlayingRef.current ? currentTime : (viewStartTime + viewDuration / 2);
      const nextDuration = duration * horizRatioFromSlider(clamped);
      applyHorizontalViewport(centerTime - nextDuration / 2, nextDuration);
    }
  }, [applyHorizontalViewport, currentTime, duration, horizRatioFromSlider, isPlayingRef, viewDuration, viewStartTime]);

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
  }, [applyPitchViewport, clamp, midiPitchCenterRef, optionsPitchMax, optionsPitchMin, optionsRef, pitchMinSpan, totalPitchRange]);

  const startVerticalZoomSliderEdit = useCallback(() => {
    const currentMin = optionsRef.current.pitchMin ?? optionsPitchMin;
    const currentMax = optionsRef.current.pitchMax ?? optionsPitchMax;
    const fallbackCenter = (currentMin + currentMax) / 2;
    const centerRef = midiPitchCenterRef.current;
    verticalZoomAnchorCenterRef.current = Number.isFinite(centerRef)
      ? clamp(centerRef, 0, totalPitchRange)
      : fallbackCenter;
  }, [clamp, midiPitchCenterRef, optionsPitchMax, optionsPitchMin, optionsRef, totalPitchRange]);

  const endVerticalZoomSliderEdit = useCallback(() => {
    verticalZoomAnchorCenterRef.current = null;
  }, []);

  const startPlaybackSeekEdit = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!playbackSeekRef.current || !duration) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = playbackSeekRef.current.getBoundingClientRect();
    const barWidth = Math.max(1, rect.width);

    const applyFromClientX = (clientX: number) => {
      const ratio = clamp((clientX - rect.left) / barWidth, 0, 1);
      seekToVideoTime(ratio * duration);
    };

    applyFromClientX(e.clientX);
    bindGlobalPointerDrag((ev) => applyFromClientX(ev.clientX), () => { });
  }, [bindGlobalPointerDrag, clamp, duration, playbackSeekRef, seekToVideoTime]);

  const startVerticalScrollEdit = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (!verticalRangeRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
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
    }, () => { });
  }, [
    applyPitchViewport,
    bindGlobalPointerDrag,
    clamp,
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
        setLeftPaneWidth(clamp(startLeft + dx, 188, 420));
        return;
      }
      setRightPaneWidth(clamp(startRight - dx, 280, 460));
    }, () => { });
  }, [bindGlobalPointerDrag, clamp, leftPaneWidth, rightPaneWidth, setLeftPaneWidth, setRightPaneWidth]);

  return {
    handleHorizZoom,
    handleVerticalZoom,
    startVerticalZoomSliderEdit,
    endVerticalZoomSliderEdit,
    startPlaybackSeekEdit,
    startVerticalScrollEdit,
    startPaneResize,
  };
};
