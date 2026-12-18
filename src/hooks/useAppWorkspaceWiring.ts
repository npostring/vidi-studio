import { useCallback } from 'react';
import { DEFAULT_HORIZ_RATIO } from '../app/previewMath';
import type { UiText } from '../app/uiText';
import type { MidiData } from '../core/audio/MidiParser';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';
import type { ExportFormat } from '../core/settings/settingsSchema';
import { useAppDerivedState } from './useAppDerivedState';
import { useAppRefs } from './useAppRefs';
import { useAppState } from './useAppState';
import { useAppStateSynchronization } from './useAppStateSynchronization';
import { useBackgroundImageUpload } from './useBackgroundImageUpload';
import { useBuildExportOptions } from './useBuildExportOptions';
import { useDevMediaAutoLoad } from './useDevMediaAutoLoad';
import { useExportJob } from './useExportJob';
import { useMediaImport } from './useMediaImport';
import { usePlaybackTransport } from './usePlaybackTransport';
import { usePreviewLayout } from './usePreviewLayout';
import { usePreviewMaximizeControls } from './usePreviewMaximizeControls';
import { usePreviewRendererLifecycle } from './usePreviewRendererLifecycle';
import { usePreviewScrubOptions } from './usePreviewScrubOptions';
import { useTrackBulkActions } from './useTrackBulkActions';
import { useViewportAndGestureWiring } from './useViewportAndGestureWiring';
import { useVolumeHotkeys } from './useVolumeHotkeys';

type UseAppWorkspaceWiringArgs = {
  state: ReturnType<typeof useAppState>;
  refs: ReturnType<typeof useAppRefs>;
  effectiveMidiData: MidiData | null;
  effectiveExportFormat: ExportFormat;
  hasRequiredInputs: boolean;
  isShortcutBlocked: boolean;
  anyPopoverOpen: boolean;
  previewClickDelayMs: number;
  text: UiText;
  reportError: (context: string, error: unknown) => void;
  createPreviewRenderer: (options: PreviewRenderOptions) => Promise<VidiRendererType>;
};

export const useAppWorkspaceWiring = ({
  state,
  refs,
  effectiveMidiData,
  effectiveExportFormat,
  hasRequiredInputs,
  isShortcutBlocked,
  anyPopoverOpen,
  previewClickDelayMs,
  text,
  reportError,
  createPreviewRenderer,
}: UseAppWorkspaceWiringArgs) => {
  const { setOptions, setTrackColor, setIsExporting, setProgress } = state;

  const { togglePreviewMaximize, clearPreviewClickTimer } = usePreviewMaximizeControls({
    isPreviewMaximized: state.isPreviewMaximized,
    hasBlockingOverlay: isShortcutBlocked || anyPopoverOpen,
    setIsPreviewMaximized: state.setIsPreviewMaximized,
    previewClickTimerRef: refs.previewClickTimerRef,
  });

  const transport = usePlaybackTransport({
    ...refs,
    isExporting: state.isExporting,
    volume: state.volume,
    isMuted: state.isMuted,
    clearPreviewClickTimer,
    togglePreviewMaximize,
    setIsPlaying: state.setIsPlaying,
    setCurrentTime: state.setCurrentTime,
    setPlayHint: state.setPlayHint,
    setSeekHint: state.setSeekHint,
    setStatusMessage: state.setStatusMessage,
    reportError,
    playbackBlockedText: text.statusPlaybackBlocked,
    previewClickDelayMs,
  });

  const viewportWiring = useViewportAndGestureWiring({
    state,
    refs,
    effectiveMidiData,
    isShortcutBlocked,
    transport,
  });

  const { buildExportOptions } = useBuildExportOptions({
    aspectPreset: state.aspectPreset,
    shortEdgeResolution: state.shortEdgeResolution,
    exportBitrateMbps: state.exportBitrateMbps,
    exportFps: state.exportFps,
    optionsRef: refs.optionsRef,
  });

  const { startExport, terminateExportWorker } = useExportJob({
    audioFile: state.audioFile,
    midiDataRef: refs.midiDataRef,
    backgroundImageFileRef: refs.backgroundImageFileRef,
    optionsRef: refs.optionsRef,
    isMountedRef: refs.isMountedRef,
    text,
    buildExportOptions,
    onBeforeExportStart: transport.pausePlayback,
    setIsExporting: state.setIsExporting,
    setProgress: state.setProgress,
    setStatusMessage: state.setStatusMessage,
    reportError,
  });

  const { applyPreviewViewport } = usePreviewLayout({
    aspectPreset: state.aspectPreset,
    previewRef: refs.previewRef,
    canvasRef: refs.canvasRef,
    rendererRef: refs.rendererRef,
    viewportSizeRef: refs.viewportSizeRef,
    previewLayoutRef: refs.previewLayoutRef,
    setPreviewCanvasSize: state.setPreviewCanvasSize,
    setSafeAreaSize: state.setSafeAreaSize,
  });

  const { previewScrubOption, commitScrubOption } = usePreviewScrubOptions({
    options: state.options,
    setOptions: state.setOptions,
    setScrubPreview: state.setScrubPreview,
    optionsRef: refs.optionsRef,
    introDelayRef: refs.introDelayRef,
    rendererRef: refs.rendererRef,
  });

  const { trackList } = useAppStateSynchronization({
    ...state,
    ...refs,
    midiData: effectiveMidiData,
    sourceMidiData: state.midiData,
    applyPreviewViewport,
  });

  useVolumeHotkeys({
    isMutedRef: refs.isMutedRef,
    volumeRef: refs.volumeRef,
    volumeHintTimerRef: refs.volumeHintTimerRef,
    isShortcutBlocked,
    setVolume: state.setVolume,
    setIsMuted: state.setIsMuted,
    setVolumeHint: state.setVolumeHint,
  });

  usePreviewRendererLifecycle({
    ...refs,
    uploadToastTimerRef: state.uploadToastTimerRef,
    isExporting: state.isExporting,
    setCurrentTime: state.setCurrentTime,
    setIsPlaying: state.setIsPlaying,
    createPreviewRenderer,
    applyPreviewViewport,
    terminateExportWorker,
    reportError,
  });

  const mediaImport = useMediaImport({
    ...refs,
    audioFile: state.audioFile,
    setAudioFile: state.setAudioFile,
    setMidiData: state.setMidiData,
    setMidiFileName: state.setMidiFileName,
    setTrackOrder: state.setTrackOrder,
    setTrackSettings: state.setTrackSettings,
    setStatusMessage: state.setStatusMessage,
    reportError,
    showUploadToast: state.showUploadToast,
    text,
    duration: state.duration,
    defaultHorizRatio: DEFAULT_HORIZ_RATIO,
    setDuration: state.setDuration,
    setCurrentTime: state.setCurrentTime,
    setIsPlaying: state.setIsPlaying,
    applyHorizontalViewport: viewportWiring.applyHorizontalViewport,
    fitPitchViewportToMidi: viewportWiring.pitchViewport.fitPitchViewportToMidi,
    setScrollSlider: state.setScrollSlider,
    setViewStartTime: state.setViewStartTime,
    setViewDuration: state.setViewDuration,
    setAudioDropActive: state.setAudioDropActive,
    setMidiDropActive: state.setMidiDropActive,
    setPreviewFileDropActive: state.setPreviewFileDropActive,
  });

  useDevMediaAutoLoad({
    processMidiFile: mediaImport.processMidiFile,
    processAudioFile: mediaImport.processAudioFile,
    reportError,
  });

  const { handleImageUpload, clearBackgroundImage } = useBackgroundImageUpload({
    backgroundImageFileRef: refs.backgroundImageFileRef,
    backgroundImageBitmap: state.options.backgroundImageBitmap ?? null,
    optionsRef: refs.optionsRef,
    rendererRef: refs.rendererRef,
    isMountedRef: refs.isMountedRef,
    setOptions: state.setOptions,
    setStatusMessage: state.setStatusMessage,
    reportError,
    setBgPickerOpen: state.setBgPickerOpen,
    setBgPickerAdvancedOpen: state.setBgPickerAdvancedOpen,
    text,
  });

  const derived = useAppDerivedState({
    options: state.options,
    scrubPreview: state.scrubPreview,
    trackOrder: state.trackOrder,
    selectedTrack: state.selectedTrack,
    trackList,
    getResolvedTrackSetting: state.getResolvedTrackSetting,
    previewCanvasSize: state.previewCanvasSize,
    safeAreaSize: state.safeAreaSize,
  });

  const bulkActions = useTrackBulkActions({
    trackOrder: state.trackOrder,
    selectedTrack: state.selectedTrack,
    defaultMarkerShape: state.defaultMarkerShape,
    getDefaultTrackColor: state.getDefaultTrackColor,
    getResolvedTrackSetting: state.getResolvedTrackSetting,
    setDefaultTrackColors: state.setDefaultTrackColors,
    setTrackSettings: state.setTrackSettings,
    setDefaultMarkerShape: state.setDefaultMarkerShape,
    setOptions: state.setOptions,
    setStatusMessage: state.setStatusMessage,
    setMarkerEmojiPickerOpen: state.setMarkerEmojiPickerOpen,
    setMarkerEmojiPickerPos: state.setMarkerEmojiPickerPos,
    text,
  });

  const setTrackColorAndOptions = useCallback((trackId: number, color: number) => {
    setTrackColor(trackId, color);
    setOptions(prev => ({
      ...prev,
      trackColors: { ...(prev.trackColors ?? {}), [trackId]: color },
    }));
  }, [setOptions, setTrackColor]);

  const onExportVideo = useCallback(() => {
    if (!hasRequiredInputs) return;
    const fadeSec = state.audioFadeEnabled ? state.audioFadeDuration : 0;
    void startExport(effectiveExportFormat, {
      start: viewportWiring.exportStartTime,
      end: viewportWiring.exportEndTime,
      fadeIn: fadeSec,
      fadeOut: fadeSec,
    });
  }, [
    effectiveExportFormat, hasRequiredInputs, startExport,
    state.audioFadeDuration, state.audioFadeEnabled,
    viewportWiring.exportEndTime, viewportWiring.exportStartTime,
  ]);

  const onCancelExport = useCallback(() => {
    terminateExportWorker();
    setIsExporting(false);
    setProgress(0);
  }, [setIsExporting, setProgress, terminateExportWorker]);

  return {
    trackList,
    derived,
    gestures: viewportWiring.gestures,
    mediaImport,
    transport,
    bulkActions,
    previewScrubOption,
    commitScrubOption,
    handleImageUpload,
    clearBackgroundImage,
    handleCenterPaneWheel: viewportWiring.handleCenterPaneWheel,
    togglePreviewMaximize,
    startPaneResizeLeft: viewportWiring.startPaneResizeLeft,
    startPaneResizeRight: viewportWiring.startPaneResizeRight,
    exportStartTime: viewportWiring.exportStartTime,
    exportEndTime: viewportWiring.exportEndTime,
    setTrackColorAndOptions,
    onExportVideo,
    onCancelExport,
  };
};
