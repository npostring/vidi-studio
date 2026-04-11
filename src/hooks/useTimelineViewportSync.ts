import { useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { DEFAULT_HORIZ_RATIO } from '../app/previewMath';
import type { MidiData } from '../core/audio/MidiParser';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';

type UseTimelineViewportSyncArgs = {
  audioRef: MutableRefObject<HTMLAudioElement | null>;
  repeatMode: boolean;
  selectedTrack: number | null;
  selectedTrackRef: MutableRefObject<number | null>;
  scrollSlider: number;
  scrollSliderRef: MutableRefObject<number>;
  viewDuration: number;
  viewDurationRef: MutableRefObject<number>;
  midiPitchCenter: number;
  midiPitchCenterRef: MutableRefObject<number>;
  pitchSlider: number;
  pitchSliderRef: MutableRefObject<number>;
  audioFile: File | null;
  midiData: MidiData | null;
  timelineBootstrappedRef: MutableRefObject<boolean>;
  duration: number;
  currentTime: number;
  options: PreviewRenderOptions;
  bgPickerOpen: boolean;
  setBgPickerOpen: Dispatch<SetStateAction<boolean>>;
  setBgPickerAdvancedOpen: Dispatch<SetStateAction<boolean>>;
  applyHorizontalViewport: (start: number, durationValue: number, totalOverride?: number) => void;
};

export const useTimelineViewportSync = ({
  audioRef,
  repeatMode,
  selectedTrack,
  selectedTrackRef,
  scrollSlider,
  scrollSliderRef,
  viewDuration,
  viewDurationRef,
  midiPitchCenter,
  midiPitchCenterRef,
  pitchSlider,
  pitchSliderRef,
  audioFile,
  midiData,
  timelineBootstrappedRef,
  duration,
  currentTime,
  options,
  bgPickerOpen,
  setBgPickerOpen,
  setBgPickerAdvancedOpen,
  applyHorizontalViewport,
}: UseTimelineViewportSyncArgs) => {
  useEffect(() => {
    if (audioRef.current) audioRef.current.loop = repeatMode;
  }, [audioRef, repeatMode]);

  useEffect(() => { selectedTrackRef.current = selectedTrack; }, [selectedTrack, selectedTrackRef]);
  useEffect(() => { scrollSliderRef.current = scrollSlider; }, [scrollSlider, scrollSliderRef]);
  useEffect(() => { viewDurationRef.current = viewDuration; }, [viewDuration, viewDurationRef]);
  useEffect(() => { midiPitchCenterRef.current = midiPitchCenter; }, [midiPitchCenter, midiPitchCenterRef]);
  useEffect(() => { pitchSliderRef.current = pitchSlider; }, [pitchSlider, pitchSliderRef]);
  useEffect(() => { timelineBootstrappedRef.current = false; }, [audioFile, midiData, timelineBootstrappedRef]);

  useEffect(() => {
    if (!duration) return;
    if (timelineBootstrappedRef.current && viewDuration > 0 && viewDuration <= duration) return;
    timelineBootstrappedRef.current = true;
    const defaultDuration = duration * DEFAULT_HORIZ_RATIO;
    applyHorizontalViewport(0, defaultDuration, duration);
  }, [applyHorizontalViewport, duration, timelineBootstrappedRef, viewDuration]);

  useEffect(() => {
    if (!duration) return;
    const liveViewDuration = viewDurationRef.current;
    const centeredStart = currentTime - liveViewDuration / 2;
    applyHorizontalViewport(centeredStart, liveViewDuration);
  }, [applyHorizontalViewport, currentTime, duration, viewDurationRef]);

  useEffect(() => {
    if (options.backgroundImageBitmap && bgPickerOpen) {
      setBgPickerOpen(false);
      setBgPickerAdvancedOpen(false);
    }
  }, [options.backgroundImageBitmap, bgPickerOpen, setBgPickerAdvancedOpen, setBgPickerOpen]);
};
