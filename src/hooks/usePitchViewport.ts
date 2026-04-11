import { useCallback } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { MidiData } from '../core/audio/MidiParser';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { clamp } from '../utils/number';
import {
  PITCH_MAX_SPAN,
  PITCH_MIN_SPAN,
  TOTAL_PITCH_RANGE,
  V_MIN_RATIO,
  pitchSliderFromVerticalRatio,
} from '../app/previewMath';

type UsePitchViewportArgs = {
  setOptions: Dispatch<SetStateAction<PreviewRenderOptions>>;
  setPitchSlider: Dispatch<SetStateAction<number>>;
  setMidiPitchCenter: Dispatch<SetStateAction<number>>;
  midiPitchCenterRef: MutableRefObject<number>;
  optionsRef: MutableRefObject<PreviewRenderOptions>;
  pitchSliderRef: MutableRefObject<number>;
};

export const usePitchViewport = ({
  setOptions,
  setPitchSlider,
  setMidiPitchCenter,
  midiPitchCenterRef,
  optionsRef,
  pitchSliderRef,
}: UsePitchViewportArgs) => {
  const applyPitchViewport = useCallback((start: number, durationValue: number) => {
    const minSpan = Math.max(PITCH_MIN_SPAN, TOTAL_PITCH_RANGE * V_MIN_RATIO);
    const nextDuration = clamp(durationValue, minSpan, TOTAL_PITCH_RANGE);
    const roundedSpan = clamp(Math.round(nextDuration), PITCH_MIN_SPAN, TOTAL_PITCH_RANGE);
    const unclampedCenter = start + nextDuration / 2;
    const clampedCenter = clamp(unclampedCenter, roundedSpan / 2, TOTAL_PITCH_RANGE - roundedSpan / 2);
    let nextMin = Math.round(clampedCenter - roundedSpan / 2);
    let nextMax = nextMin + roundedSpan;
    if (nextMin < 0) {
      nextMin = 0;
      nextMax = roundedSpan;
    }
    if (nextMax > TOTAL_PITCH_RANGE) {
      nextMax = TOTAL_PITCH_RANGE;
      nextMin = TOTAL_PITCH_RANGE - roundedSpan;
    }
    const ratio = (nextMax - nextMin) / TOTAL_PITCH_RANGE;
    const nextCenter = Math.round(nextMin + (nextMax - nextMin) / 2);
    midiPitchCenterRef.current = nextCenter;
    setOptions(prev => ({ ...prev, pitchMin: nextMin, pitchMax: nextMax }));
    setPitchSlider(pitchSliderFromVerticalRatio(ratio));
    setMidiPitchCenter(nextCenter);
  }, [midiPitchCenterRef, setMidiPitchCenter, setOptions, setPitchSlider]);

  const fitPitchViewportToMidi = useCallback((data: MidiData) => {
    if (!data.notes.length) return;
    let minP = 127;
    let maxP = 0;
    for (const note of data.notes) {
      if (note.pitch < minP) minP = note.pitch;
      if (note.pitch > maxP) maxP = note.pitch;
    }
    const noteSpan = Math.max(1, maxP - minP);
    const pad = clamp(Math.max(4, Math.ceil(noteSpan * 0.08)), 4, 12);
    const start = minP - pad;
    const durationValue = (maxP + pad) - start;
    applyPitchViewport(start, durationValue);
  }, [applyPitchViewport]);

  const applyPitchWindow = useCallback((center: number, sliderVal: number = pitchSliderRef.current) => {
    const span = Math.round(PITCH_MIN_SPAN + (PITCH_MAX_SPAN - PITCH_MIN_SPAN) * sliderVal);
    const halfSpan = span / 2;
    let pMin = Math.round(center - halfSpan);
    let pMax = pMin + span;
    if (pMin < 0) {
      pMin = 0;
      pMax = span;
    }
    if (pMax > 127) {
      pMax = 127;
      pMin = 127 - span;
    }
    setOptions(prev => ({ ...prev, pitchMin: pMin, pitchMax: pMax }));
    const actualCenter = Math.round((pMin + pMax) / 2);
    midiPitchCenterRef.current = actualCenter;
    if (actualCenter !== center) setMidiPitchCenter(actualCenter);
  }, [midiPitchCenterRef, pitchSliderRef, setMidiPitchCenter, setOptions]);

  const handlePitchCenterScroll = useCallback((center: number) => {
    const clamped = clamp(center, 0, 127);
    midiPitchCenterRef.current = clamped;
    setMidiPitchCenter(clamped);
    applyPitchWindow(clamped);
  }, [applyPitchWindow, midiPitchCenterRef, setMidiPitchCenter]);

  const handlePitchRange = useCallback((v: number) => {
    const clamped = clamp(v, 0, 1);
    const span = Math.round(PITCH_MIN_SPAN + (PITCH_MAX_SPAN - PITCH_MIN_SPAN) * clamped);
    const currentMin = optionsRef.current.pitchMin ?? 0;
    const currentMax = optionsRef.current.pitchMax ?? 127;
    const fallbackCenter = (currentMin + currentMax) / 2;
    const refCenter = midiPitchCenterRef.current;
    const currentCenter = Number.isFinite(refCenter) ? clamp(refCenter, 0, 127) : fallbackCenter;
    setPitchSlider(clamped);
    applyPitchViewport(currentCenter - span / 2, span);
  }, [applyPitchViewport, midiPitchCenterRef, optionsRef, setPitchSlider]);

  return {
    applyPitchViewport,
    fitPitchViewportToMidi,
    applyPitchWindow,
    handlePitchCenterScroll,
    handlePitchRange,
  };
};
