import { useEffect, useMemo } from 'react';
import { horizRatioFromSlider, PITCH_MIN_SPAN, TOTAL_PITCH_RANGE } from '../app/previewMath';
import type { MidiData } from '../core/audio/MidiParser';
import { clamp } from '../utils/number';
import type { useAppRefs } from './useAppRefs';
import type { useAppState } from './useAppState';
import { useGlobalInteractionHandlers } from './useGlobalInteractionHandlers';
import { useHorizontalViewport } from './useHorizontalViewport';
import { usePitchViewport } from './usePitchViewport';
import type { usePlaybackTransport } from './usePlaybackTransport';
import { usePreviewGestures } from './usePreviewGestures';
import { useTimelineViewportSync } from './useTimelineViewportSync';

type UseViewportAndGestureWiringArgs = {
  state: ReturnType<typeof useAppState>;
  refs: ReturnType<typeof useAppRefs>;
  effectiveMidiData: MidiData | null;
  isShortcutBlocked: boolean;
  transport: ReturnType<typeof usePlaybackTransport>;
};

export const useViewportAndGestureWiring = ({
  state,
  refs,
  effectiveMidiData,
  isShortcutBlocked,
  transport,
}: UseViewportAndGestureWiringArgs) => {
  const { playbackRangeRef } = refs;

  const { applyHorizontalViewport } = useHorizontalViewport({
    duration: state.duration,
    optionsRef: refs.optionsRef,
    viewDurationRef: refs.viewDurationRef,
    setViewStartTime: state.setViewStartTime,
    setViewDuration: state.setViewDuration,
    setScrollSlider: state.setScrollSlider,
    setOptions: state.setOptions,
  });

  const pitchViewport = usePitchViewport({
    setOptions: state.setOptions,
    setPitchSlider: state.setPitchSlider,
    setMidiPitchCenter: state.setMidiPitchCenter,
    midiPitchCenterRef: refs.midiPitchCenterRef,
    optionsRef: refs.optionsRef,
    pitchSliderRef: refs.pitchSliderRef,
  });

  useTimelineViewportSync({
    audioRef: refs.audioRef,
    selectedTrack: state.selectedTrack,
    selectedTrackRef: refs.selectedTrackRef,
    scrollSlider: state.scrollSlider,
    scrollSliderRef: refs.scrollSliderRef,
    viewDuration: state.viewDuration,
    viewDurationRef: refs.viewDurationRef,
    midiPitchCenter: state.midiPitchCenter,
    midiPitchCenterRef: refs.midiPitchCenterRef,
    pitchSlider: state.pitchSlider,
    pitchSliderRef: refs.pitchSliderRef,
    audioFile: state.audioFile,
    midiData: effectiveMidiData,
    timelineBootstrappedRef: refs.timelineBootstrappedRef,
    duration: state.duration,
    options: state.options,
    bgPickerOpen: state.bgPickerOpen,
    setBgPickerOpen: state.setBgPickerOpen,
    setBgPickerAdvancedOpen: state.setBgPickerAdvancedOpen,
    applyHorizontalViewport,
  });

  const exportStartTime = state.duration > 0 ? clamp(state.exportRange.start, 0, state.duration) : 0;
  const exportEndTime = state.duration > 0
    ? Math.max(exportStartTime, Math.min(state.duration, state.exportRange.end || state.duration))
    : 0;

  useEffect(() => {
    playbackRangeRef.current = {
      start: exportStartTime,
      end: exportEndTime,
      fadeIn: state.audioFadeEnabled ? state.audioFadeDuration : 0,
      fadeOut: state.audioFadeEnabled ? state.audioFadeDuration : 0,
    };
  }, [exportEndTime, exportStartTime, playbackRangeRef, state.audioFadeDuration, state.audioFadeEnabled]);

  const gestures = usePreviewGestures({
    duration: state.duration,
    exportStartTime,
    exportEndTime,
    setExportRange: state.setExportRange,
    videoTimeRef: refs.videoTimeRef,
    playbackRangeRef,
    viewStartTime: state.viewStartTime,
    viewDuration: state.viewDuration,
    isPlayingRef: refs.isPlayingRef,
    playbackSeekRef: refs.playbackSeekRef,
    verticalRangeRef: refs.verticalRangeRef,
    optionsPitchMin: state.options.pitchMin ?? 0,
    optionsPitchMax: state.options.pitchMax ?? 127,
    optionsRef: refs.optionsRef,
    midiPitchCenterRef: refs.midiPitchCenterRef,
    pitchMinSpan: PITCH_MIN_SPAN,
    totalPitchRange: TOTAL_PITCH_RANGE,
    leftPaneWidth: state.leftPaneWidth,
    rightPaneWidth: state.rightPaneWidth,
    horizRatioFromSlider,
    applyHorizontalViewport,
    applyPitchViewport: pitchViewport.applyPitchViewport,
    seekToVideoTime: transport.seekToVideoTime,
    setLeftPaneWidth: state.setLeftPaneWidth,
    setRightPaneWidth: state.setRightPaneWidth,
  });

  const { startPaneResize } = gestures;
  const startPaneResizeLeft = useMemo(() => startPaneResize('left'), [startPaneResize]);
  const startPaneResizeRight = useMemo(() => startPaneResize('right'), [startPaneResize]);

  const { handleCenterPaneWheel } = useGlobalInteractionHandlers({
    appShellRef: refs.appShellRef,
    selectedTrackRef: refs.selectedTrackRef,
    scrollSliderRef: refs.scrollSliderRef,
    pitchSliderRef: refs.pitchSliderRef,
    midiPitchCenterRef: refs.midiPitchCenterRef,
    togglePlayRef: refs.togglePlayRef,
    isShortcutBlocked,
    setRepeatMode: state.setRepeatMode,
    setMutedTracks: state.setMutedTracks,
    setSoloTracks: state.setSoloTracks,
    mutedTracks: state.mutedTracks,
    soloTracks: state.soloTracks,
    setIsPreviewMaximized: state.setIsPreviewMaximized,
    seekBy: transport.seekBy,
    showSeekHint: transport.showSeekHint,
    handleHorizZoom: gestures.handleHorizZoom,
    handlePitchRange: pitchViewport.handlePitchRange,
    handlePitchCenterScroll: pitchViewport.handlePitchCenterScroll,
  });

  return {
    applyHorizontalViewport,
    pitchViewport,
    gestures,
    startPaneResizeLeft,
    startPaneResizeRight,
    handleCenterPaneWheel,
    exportStartTime,
    exportEndTime,
  };
};
