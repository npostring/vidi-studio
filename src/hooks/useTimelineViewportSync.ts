import { useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { DEFAULT_HORIZ_RATIO } from '../app/previewMath';
import type { MidiData } from '../core/audio/MidiParser';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';

type UseTimelineViewportSyncArgs = {
  audioRef?: MutableRefObject<HTMLAudioElement | null>;
  repeatMode?: boolean;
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
  currentTime?: number;
  options: PreviewRenderOptions;
  bgPickerOpen: boolean;
  setBgPickerOpen: Dispatch<SetStateAction<boolean>>;
  setBgPickerAdvancedOpen: Dispatch<SetStateAction<boolean>>;
  applyHorizontalViewport: (start: number, durationValue: number, totalOverride?: number) => void;
};

export const useTimelineViewportSync = ({
  audioRef,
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
  options,
  bgPickerOpen,
  setBgPickerOpen,
  setBgPickerAdvancedOpen,
  applyHorizontalViewport,
}: UseTimelineViewportSyncArgs) => {
  // Keep native HTMLAudioElement loop disabled so introDelay and exportRange looping work accurately
  useEffect(() => {
    if (audioRef?.current) audioRef.current.loop = false;
  }, [audioFile, audioRef]);

  useEffect(() => { selectedTrackRef.current = selectedTrack; }, [selectedTrack, selectedTrackRef]);
  useEffect(() => { scrollSliderRef.current = scrollSlider; }, [scrollSlider, scrollSliderRef]);
  useEffect(() => { viewDurationRef.current = viewDuration; }, [viewDuration, viewDurationRef]);
  useEffect(() => { midiPitchCenterRef.current = midiPitchCenter; }, [midiPitchCenter, midiPitchCenterRef]);
  useEffect(() => { pitchSliderRef.current = pitchSlider; }, [pitchSlider, pitchSliderRef]);

  useEffect(() => {
    if (!audioFile && !midiData) {
      timelineBootstrappedRef.current = false;
    }
  }, [audioFile, midiData, timelineBootstrappedRef]);

  useEffect(() => {
    if (duration <= 0) return;
    if (timelineBootstrappedRef.current && viewDuration > 0) return;
    timelineBootstrappedRef.current = true;
    const defaultDuration = duration * DEFAULT_HORIZ_RATIO;
    applyHorizontalViewport(0, defaultDuration, duration);
  }, [applyHorizontalViewport, duration, timelineBootstrappedRef, viewDuration]);

  useEffect(() => {
    if (options.backgroundImageBitmap && bgPickerOpen) {
      setBgPickerOpen(false);
      setBgPickerAdvancedOpen(false);
    }
  }, [options.backgroundImageBitmap, bgPickerOpen, setBgPickerAdvancedOpen, setBgPickerOpen]);
};
