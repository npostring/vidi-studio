import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import './App.css'
import { AdvancedColorEditor } from './components/AdvancedColorEditor'
import { AppLayout } from './components/AppLayout'
import {
  APP_VERSION,
  DEFAULT_VOLUME,
  PREVIEW_CLICK_DELAY_MS,
} from './app/appConstants'
import { formatTime, toHexColor } from './app/formatters'
import {
  DEFAULT_HORIZ_RATIO,
  PITCH_MIN_SPAN,
  TOTAL_PITCH_RANGE,
  horizRatioFromSlider,
} from './app/previewMath'
import {
  BG_PALETTE,
  COLOR_PICKER_PALETTE,
  EXPORT_BITRATE_PRESETS,
  EXPORT_FPS_PRESETS,
  EXPORT_QUALITY_LABELS,
  SHORT_EDGE_PRESETS,
  TRACK_COLORS_UI,
} from './app/presets'
import { UI_TEXT, detectUiLang, type UiLang } from './app/uiText'
import { useAppDerivedState } from './hooks/useAppDerivedState'
import { useExportJob } from './hooks/useExportJob'
import { useBackgroundImageUpload } from './hooks/useBackgroundImageUpload'
import { useGlobalInteractionHandlers } from './hooks/useGlobalInteractionHandlers'
import { useMediaImport } from './hooks/useMediaImport'
import { useAppStateSynchronization } from './hooks/useAppStateSynchronization'
import { usePreviewGestures } from './hooks/usePreviewGestures'
import { usePreviewLayout } from './hooks/usePreviewLayout'
import { usePreviewMaximizeControls } from './hooks/usePreviewMaximizeControls'
import { usePreviewRendererLifecycle } from './hooks/usePreviewRendererLifecycle'
import { usePitchViewport } from './hooks/usePitchViewport'
import { usePlaybackTransport } from './hooks/usePlaybackTransport'
import { usePopoverDismiss } from './hooks/usePopoverDismiss'
import { usePresetManager } from './hooks/usePresetManager'
import { useColorSetManager } from './hooks/useColorSetManager'
import { useSettingsPersistence } from './hooks/useSettingsPersistence'
import { useTrackBulkActions } from './hooks/useTrackBulkActions'
import { useTrackListInteractions } from './hooks/useTrackListInteractions'
import { useTimelineViewportSync } from './hooks/useTimelineViewportSync'
import { useVolumeHotkeys } from './hooks/useVolumeHotkeys'
import { useAppRefs } from './hooks/useAppRefs'
import { useTrackColorPicker } from './hooks/useTrackColorPicker'
import { useAppState } from './hooks/useAppState'
import { useHorizontalViewport } from './hooks/useHorizontalViewport'
import { usePreviewScrubOptions } from './hooks/usePreviewScrubOptions'
import type { PreviewRenderOptions } from './core/engine/renderOptions'
import type { MidiData } from './core/audio/MidiParser'
import { useBuildExportOptions } from './hooks/useBuildExportOptions'
import { useResetOnCtrlClick } from './hooks/useResetOnCtrlClick'
import { useInputGateNode } from './hooks/useInputGateNode'
import { useShellDismiss } from './hooks/useShellDismiss'
import { useAppLayoutProps } from './hooks/useAppLayoutProps'
import { useCustomColorPalette } from './hooks/useCustomColorPalette'
import { clamp } from './utils/number'
import type { ExportFormat } from './core/settings/settingsSchema'
import { DEV_AUDIO_FILE, DEV_MIDI_FILE, DEV_MODE_ENABLED } from './app/devMode'

const createPreviewRenderer = async (options: PreviewRenderOptions) => {
  const mod = await import('./core/engine/VidiRenderer');
  return new mod.VidiRenderer(options);
};

const scaleMidiByBpm = (source: MidiData, targetBpm: number): MidiData => {
  const sourceBpm = Number.isFinite(source.bpm) && source.bpm > 0 ? source.bpm : 120;
  const safeTarget = Number.isFinite(targetBpm) && targetBpm > 0 ? targetBpm : sourceBpm;
  const scale = sourceBpm / safeTarget;
  if (Math.abs(scale - 1) < 1e-9) return source;

  return {
    ...source,
    notes: source.notes.map(note => ({
      ...note,
      time: note.time * scale,
      duration: note.duration * scale,
    })),
    pitchBend: new Map(
      Array.from(source.pitchBend.entries()).map(([trackId, events]) => ([
        trackId,
        events.map(event => ({ ...event, time: event.time * scale })),
      ]))
    ),
    cc1: new Map(
      Array.from(source.cc1.entries()).map(([trackId, events]) => ([
        trackId,
        events.map(event => ({ ...event, time: event.time * scale })),
      ]))
    ),
    duration: source.duration * scale,
    bpm: Math.round(safeTarget),
  };
};

const detectSupportsMp4Export = () => {
  if (typeof window === 'undefined') return true;
  const ua = window.navigator.userAgent;
  const isFirefox = /firefox/i.test(ua) && !/seamonkey/i.test(ua);
  return !isFirefox;
};

function App() {
  const [uiLang] = useState<UiLang>(detectUiLang);
  const [isMobileClient, setIsMobileClient] = useState(false);
  const [supportsMp4Export] = useState(detectSupportsMp4Export);
  const defaultMediaLoadedRef = useRef(false);
  const text = UI_TEXT[uiLang];
  const tip = useCallback((en: string, ja: string) => (uiLang === 'ja' ? ja : en), [uiLang]);
  const { customColorSlots, saveCustomColor } = useCustomColorPalette();
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mobileMedia = window.matchMedia('(max-width: 900px), (pointer: coarse)');
    const updateMobileState = () => setIsMobileClient(mobileMedia.matches);
    updateMobileState();
    if (typeof mobileMedia.addEventListener === 'function') {
      mobileMedia.addEventListener('change', updateMobileState);
      return () => mobileMedia.removeEventListener('change', updateMobileState);
    }
    mobileMedia.addListener(updateMobileState);
    return () => mobileMedia.removeListener(updateMobileState);
  }, []);
  const {
    options,
    setOptions,
    scrollSlider,
    setScrollSlider,
    pitchSlider,
    setPitchSlider,
    midiData,
    setMidiData,
    bpmOverride,
    setBpmOverride,
    midiFileName,
    setMidiFileName,
    audioFile,
    setAudioFile,
    isExporting,
    setIsExporting,
    progress,
    setProgress,
    isPlaying,
    setIsPlaying,
    currentTime,
    setCurrentTime,
    duration,
    setDuration,
    volume,
    setVolume,
    isMuted,
    setIsMuted,
    statusMessage,
    setStatusMessage,
    errorDialogOpen,
    setErrorDialogOpen,
    errorDialogTitle,
    setErrorDialogTitle,
    errorDialogMessage,
    setErrorDialogMessage,
    errorDialogDetails,
    setErrorDialogDetails,
    colorPickerTrack,
    setColorPickerTrack,
    colorPickerPos,
    setColorPickerPos,
    bgPickerOpen,
    setBgPickerOpen,
    bgPickerAdvancedOpen,
    setBgPickerAdvancedOpen,
    trackSettings,
    setTrackSettings,
    mutedTracks,
    setMutedTracks,
    soloTracks,
    setSoloTracks,
    defaultMarkerShape,
    setDefaultMarkerShape,
    trackOrder,
    setTrackOrder,
    selectedTrack,
    setSelectedTrack,
    dragTrackId,
    setDragTrackId,
    dropTrackId,
    setDropTrackId,
    getDefaultTrackColor,
    setDefaultTrackColors,
    setTrackColor,
    getResolvedTrackSetting,
    buildResolvedTrackVisualOptions,
    reorderTracks,
    midiPitchCenter,
    setMidiPitchCenter,
    repeatMode,
    setRepeatMode,
    seekHint,
    setSeekHint,
    playHint,
    setPlayHint,
    volumeHint,
    setVolumeHint,
    activeSettingsTab,
    setActiveSettingsTab,
    sectionOpen,
    scrubPreview,
    setScrubPreview,
    toggleSection,
    audioDropActive,
    setAudioDropActive,
    midiDropActive,
    setMidiDropActive,
    previewFileDropActive,
    setPreviewFileDropActive,
    allTrackColorPickerOpen,
    setAllTrackColorPickerOpen,
    allTrackColorAdvancedOpen,
    setAllTrackColorAdvancedOpen,
    trackColorAdvancedOpen,
    setTrackColorAdvancedOpen,
    playheadColorPickerOpen,
    setPlayheadColorPickerOpen,
    playheadColorAdvancedOpen,
    setPlayheadColorAdvancedOpen,
    particleColorPickerOpen,
    setParticleColorPickerOpen,
    particleColorAdvancedOpen,
    setParticleColorAdvancedOpen,
    trackColorSource,
    setTrackColorSource,
    customTrackColors,
    setCustomTrackColors,
    markerEmojiPickerOpen,
    setMarkerEmojiPickerOpen,
    markerEmojiPickerPos,
    setMarkerEmojiPickerPos,
    aspectPreset,
    setAspectPreset,
    shortEdgeResolution,
    setShortEdgeResolution,
    exportBitrateMbps,
    setExportBitrateMbps,
    exportFps,
    setExportFps,
    exportFormat,
    setExportFormat,
    usePreviewRendererForExport,
    setUsePreviewRendererForExport,
    isPreviewMaximized,
    setIsPreviewMaximized,
    leftPaneWidth,
    setLeftPaneWidth,
    rightPaneWidth,
    setRightPaneWidth,
    viewStartTime,
    setViewStartTime,
    viewDuration,
    setViewDuration,
    previewCanvasSize,
    setPreviewCanvasSize,
    safeAreaSize,
    setSafeAreaSize,
    exportRange,
    setExportRange,
    audioFadeEnabled,
    setAudioFadeEnabled,
    audioFadeDuration,
    setAudioFadeDuration,
    uploadToast,
    uploadToastTimerRef,
    showUploadToast,
    infoTermsModalOpen,
    setInfoTermsModalOpen,
    privacyPolicyModalOpen,
    setPrivacyPolicyModalOpen,
    changelogModalOpen,
    setChangelogModalOpen,
  } = useAppState();

  useEffect(() => {
    setBpmOverride(null);
  }, [midiData, setBpmOverride]);

  useEffect(() => {
    setExportRange({ start: 0, end: duration });
  }, [duration, setExportRange]);

  const sourceBpm = midiData?.bpm ?? 120;
  const liveBpm = bpmOverride ?? sourceBpm;
  const effectiveMidiData = useMemo(() => {
    if (!midiData) return null;
    return bpmOverride === null ? midiData : scaleMidiByBpm(midiData, bpmOverride);
  }, [bpmOverride, midiData]);

  const applyBpmOverride = useCallback((next: number) => {
    if (!midiData) return;
    const snapped = Math.round(next);
    if (!Number.isFinite(snapped) || snapped <= 0) return;
    if (Math.abs(snapped - midiData.bpm) < 0.0001) {
      setBpmOverride(null);
      return;
    }
    setBpmOverride(snapped);
  }, [midiData, setBpmOverride]);

  const lastErrorRef = useRef<{ key: string; at: number } | null>(null);
  const formatErrorDetails = useCallback((context: string, error: unknown) => {
    let summary = 'Unknown error';
    let detailBody = '';

    if (error instanceof Error) {
      summary = (error.message || error.name || 'Unknown error').trim();
      const parts = [`name: ${error.name || 'Error'}`, `message: ${error.message || '(empty)'}`];
      const stack = typeof error.stack === 'string' ? error.stack.trim() : '';
      if (stack) parts.push(`stack:\n${stack}`);
      detailBody = parts.join('\n');
    } else if (typeof error === 'string') {
      summary = error.trim() || 'Unknown error';
      detailBody = error;
    } else {
      try {
        detailBody = JSON.stringify(error, null, 2);
      } catch {
        detailBody = String(error);
      }
      summary = detailBody.split('\n')[0]?.trim() || 'Unknown error';
    }

    const details = [text.errorDialogContext(context), detailBody].join('\n\n');
    return { summary, details };
  }, [text]);

  const reportError = useCallback((context: string, error: unknown) => {
    const { summary, details } = formatErrorDetails(context, error);
    const dedupeKey = `${context}::${summary}`;
    const now = Date.now();
    const last = lastErrorRef.current;
    if (last && last.key === dedupeKey && now - last.at < 2500) return;
    lastErrorRef.current = { key: dedupeKey, at: now };

    setStatusMessage(`${text.errorDialogTitle}: ${context} - ${summary}`);
    setErrorDialogTitle(text.errorDialogTitle);
    setErrorDialogMessage(summary);
    setErrorDialogDetails(details);
    setErrorDialogOpen(true);
  }, [
    formatErrorDetails,
    setErrorDialogDetails,
    setErrorDialogMessage,
    setErrorDialogOpen,
    setErrorDialogTitle,
    setStatusMessage,
    text,
  ]);

  const {
    canvasRef,
    rendererRef,
    backgroundImageFileRef,
    audioRef,
    analyzerRef,
    midiDataRef,
    sourceMidiDataRef,
    optionsRef,
    playbackSeekRef,
    verticalRangeRef,
    audioUrlRef,
    introDelayRef,
    videoTimeRef,
    isIntroPhaseRef,
    introStartWallRef,
    isPlayingRef,
    repeatModeRef,
    audioDurationRef,
    playbackRangeRef,
    togglePlayRef,
    playHintTimerRef,
    audioCtxRef,
    audioGainRef,
    previewRef,
    appShellRef,
    bgColorControlRef,
    allTrackColorControlRef,
    playheadColorControlRef,
    particleColorControlRef,
    markerControlRef,
    presetControlRef,
    markerEmojiPickerRef,
    selectedTrackRef,
    volumeRef,
    isMutedRef,
    scrollSliderRef,
    viewDurationRef,
    midiPitchCenterRef,
    pitchSliderRef,
    seekHintTimerRef,
    volumeHintTimerRef,
    previewRafRef,
    timelineBootstrappedRef,
    previewResizeRafRef,
    previewLayoutRef,
    isMountedRef,
    viewportSizeRef,
    previewClickTimerRef,
    previewDropDepthRef,
    currentTimeUiLastUpdateRef,
    dragTrackIdRef,
  } = useAppRefs(options);

  const { openTrackColorPicker } = useTrackColorPicker({
    colorPickerTrack,
    setColorPickerTrack,
    setColorPickerPos,
    setTrackColorAdvancedOpen,
    setBgPickerOpen,
    setBgPickerAdvancedOpen,
    setAllTrackColorPickerOpen,
    setAllTrackColorAdvancedOpen,
  });

  const {
    onTrackClick,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onMuteToggle,
    onSoloToggle,
    onColorClick,
    finalizeDrop,
  } = useTrackListInteractions({
    dragTrackId,
    dropTrackId,
    mutedTracks,
    soloTracks,
    dragTrackIdRef,
    setSelectedTrack,
    setActiveSettingsTab,
    setDragTrackId,
    setDropTrackId,
    setMutedTracks,
    setSoloTracks,
    reorderTracks,
    openTrackColorPicker,
  });

  const renderAdvancedColorEditor = (
    currentColor: number,
    onChange: (next: number) => void,
    colorLabel: string,
    valueLabel: string,
    onClose?: () => void,
  ) => (
    <AdvancedColorEditor
      tip={tip}
      currentColor={currentColor}
      onChange={onChange}
      onClose={onClose}
      colorLabel={colorLabel}
      valueLabel={valueLabel}
    />
  );

  const { applyHorizontalViewport } = useHorizontalViewport({
    duration,
    optionsRef,
    viewDurationRef,
    setViewStartTime,
    setViewDuration,
    setScrollSlider,
    setOptions,
  });

  const {
    applyPitchViewport,
    fitPitchViewportToMidi,
    handlePitchCenterScroll,
    handlePitchRange,
  } = usePitchViewport({
    setOptions,
    setPitchSlider,
    setMidiPitchCenter,
    midiPitchCenterRef,
    optionsRef,
    pitchSliderRef,
  });

  const presetStatusLabel = useCallback((presetName: string) => text.statusPreset(presetName), [text]);
  const { serializeCurrentSettings, applyPersistedSettings } = useSettingsPersistence({
    options,
    aspectPreset,
    shortEdgeResolution,
    defaultMarkerShape,
    trackSettings,
    scrollSlider,
    pitchSlider,
    volume,
    isMuted,
    repeatMode,
    activeSettingsTab,
    exportBitrateMbps,
    exportFps,
    exportFormat,
    usePreviewRendererForExport,
    trackColorSource,
    customTrackColors,
    setOptions,
    setDefaultMarkerShape,
    setDefaultTrackColors,
    setTrackSettings,
    setScrollSlider,
    setPitchSlider,
    setVolume,
    setIsMuted,
    setRepeatMode,
    setActiveSettingsTab,
    setAspectPreset,
    setShortEdgeResolution,
    setExportBitrateMbps,
    setExportFps,
    setExportFormat,
    setUsePreviewRendererForExport,
    setTrackColorSource,
    setCustomTrackColors,
    clamp,
  });

  const {
    activePreset,
    presetMenuOpen,
    setPresetMenuOpen,
    presetMenuKeys,
    getPresetDef,
    applyVisualPreset,
    buildCustomPresetDefFromPersisted,
    addCustomPreset,
    updateCustomPreset,
    deleteCustomPreset,
  } = usePresetManager({
    defaultMarkerShape,
    setDefaultMarkerShape,
    trackOrder,
    customTrackColors,
    applyPersistedSettings,
    setDefaultTrackColors,
    setTrackColorSource,
    setCustomTrackColors,
    setTrackSettings,
    setOptions,
    setStatusMessage,
    presetStatusLabel,
    uiLang,
  });

  useEffect(() => {
    if (!activePreset.startsWith('saved:')) return;
    updateCustomPreset(activePreset, buildCustomPresetDefFromPersisted(serializeCurrentSettings()));
  }, [activePreset, buildCustomPresetDefFromPersisted, serializeCurrentSettings, updateCustomPreset]);

  const applyCustomTrackColors = useCallback((colors: number[]) => {
    if (colors.length === 0) return;
    setCustomTrackColors(colors);
    setTrackColorSource('custom');
    setDefaultTrackColors(colors);
    setTrackSettings(prev => {
      const next = { ...prev };
      trackOrder.forEach((id, index) => {
        next[id] = { ...prev[id], color: colors[index % colors.length] };
      });
      return next;
    });
  }, [setCustomTrackColors, setDefaultTrackColors, setTrackColorSource, setTrackSettings, trackOrder]);

  const updateCustomTrackColor = useCallback((slot: number, color: number) => {
    applyCustomTrackColors(customTrackColors.map((current, index) => index === slot ? color : current));
  }, [applyCustomTrackColors, customTrackColors]);

  const selectColorSet = useCallback((colors: number[]) => {
    applyCustomTrackColors(colors);
    setAllTrackColorPickerOpen(false);
  }, [applyCustomTrackColors, setAllTrackColorPickerOpen]);

  const {
    activeColorSetKey,
    activeColorSetLabel,
    colorSetOptions,
    addCustomColorSet,
    updateCustomColorSet,
    deleteCustomColorSet: deleteNamedColorSet,
    selectColorSet: selectNamedColorSet,
  } = useColorSetManager({
    colors: trackColorSource === 'custom'
      ? customTrackColors
      : (getPresetDef(activePreset).palette ?? TRACK_COLORS_UI),
    enabled: trackColorSource === 'custom',
    onSelectColorSet: selectColorSet,
  });

  const updateColorSet = useCallback((key: string, colors: number[]) => {
    if (!key.startsWith('saved-color-set:')) return;
    updateCustomColorSet(key, colors);
  }, [updateCustomColorSet]);

  const addColorSet = useCallback((name: string) => {
    addCustomColorSet(name, customTrackColors);
    setStatusMessage(text.statusColorSet(name));
  }, [addCustomColorSet, customTrackColors, setStatusMessage, text]);

  const saveCustomPreset = useCallback((name: string) => {
    const def = buildCustomPresetDefFromPersisted(serializeCurrentSettings());
    def.label = name;
    def.labelJa = name;
    const palette = trackColorSource === 'custom'
      ? [...customTrackColors]
      : (getPresetDef(activePreset).palette ?? TRACK_COLORS_UI);
    def.trackColorSource = 'custom';
    def.trackColorSet = palette;
    def.palette = palette;
    if (def.settings) {
      def.settings = {
        ...def.settings,
        trackColorSource: 'custom',
        trackColorSet: palette,
      };
    }
    addCustomPreset(def);
    setStatusMessage(text.statusPreset(name));
  }, [activePreset, addCustomPreset, buildCustomPresetDefFromPersisted, customTrackColors, getPresetDef, serializeCurrentSettings, setStatusMessage, text, trackColorSource]);

  const { buildExportOptions } = useBuildExportOptions({
    aspectPreset,
    shortEdgeResolution,
    exportBitrateMbps,
    exportFps,
    usePreviewRendererForExport,
    optionsRef,
  });

  const { startExport, terminateExportWorker } = useExportJob({
    audioFile,
    midiDataRef,
    backgroundImageFileRef,
    optionsRef,
    isMountedRef,
    text,
    buildExportOptions,
    setIsExporting,
    setProgress,
    setStatusMessage,
    reportError,
  });
  useEffect(() => {
    if (!supportsMp4Export && exportFormat !== 'webm') {
      setExportFormat('webm');
    }
  }, [supportsMp4Export, exportFormat, setExportFormat]);

  const { applyPreviewViewport } = usePreviewLayout({
    aspectPreset,
    previewRef,
    canvasRef,
    rendererRef,
    viewportSizeRef,
    previewLayoutRef,
    setPreviewCanvasSize,
    setSafeAreaSize,
  });

  const { previewScrubOption, commitScrubOption } = usePreviewScrubOptions({
    options,
    setOptions,
    setScrubPreview,
    optionsRef,
    rendererRef,
  });

  const { trackList } = useAppStateSynchronization({
    midiData: effectiveMidiData,
    sourceMidiData: midiData,
    trackOrder,
    getResolvedTrackSetting,
    buildResolvedTrackVisualOptions,
    defaultMarkerShape,
    mutedTracks,
    soloTracks,
    isPlaying,
    repeatMode,
    volume,
    isMuted,
    options,
    setOptions,
    setDuration,
    optionsRef,
    midiDataRef,
    sourceMidiDataRef,
    rendererRef,
    introDelayRef,
    audioDurationRef,
    isPlayingRef,
    repeatModeRef,
    volumeRef,
    isMutedRef,
    applyPreviewViewport,
  });

  usePopoverDismiss({
    bgPickerOpen,
    allTrackColorPickerOpen,
    playheadColorPickerOpen,
    particleColorPickerOpen,
    markerEmojiPickerOpen,
    colorPickerTrack,
    presetMenuOpen,
    setBgPickerOpen,
    setBgPickerAdvancedOpen,
    setAllTrackColorPickerOpen,
    setAllTrackColorAdvancedOpen,
    setPlayheadColorPickerOpen,
    setPlayheadColorAdvancedOpen,
    setParticleColorPickerOpen,
    setParticleColorAdvancedOpen,
    setMarkerEmojiPickerOpen,
    setMarkerEmojiPickerPos,
    setPresetMenuOpen,
    setColorPickerTrack,
    setColorPickerPos,
    setTrackColorAdvancedOpen,
    bgColorControlRef,
    allTrackColorControlRef,
    playheadColorControlRef,
    particleColorControlRef,
    markerControlRef,
    markerEmojiPickerRef,
    presetControlRef,
  });

  const { togglePreviewMaximize, clearPreviewClickTimer } = usePreviewMaximizeControls({
    isPreviewMaximized,
    setIsPreviewMaximized,
    previewClickTimerRef,
  });

  useVolumeHotkeys({
    isMutedRef,
    volumeRef,
    volumeHintTimerRef,
    setVolume,
    setIsMuted,
    setVolumeHint,
    clamp,
  });

  usePreviewRendererLifecycle({
    canvasRef,
    previewRef,
    isMountedRef,
    rendererRef,
    optionsRef,
    midiDataRef,
    audioRef,
    audioCtxRef,
    audioUrlRef,
    playbackRangeRef,
    audioGainRef,
    backgroundImageFileRef,
    isPlayingRef,
    repeatModeRef,
    volumeRef,
    isMutedRef,
    introDelayRef,
    videoTimeRef,
    isIntroPhaseRef,
    introStartWallRef,
    currentTimeUiLastUpdateRef,
    viewportSizeRef,
    playHintTimerRef,
    seekHintTimerRef,
    volumeHintTimerRef,
    uploadToastTimerRef,
    previewClickTimerRef,
    previewRafRef,
    previewResizeRafRef,
    setCurrentTime,
    setIsPlaying,
    createPreviewRenderer,
    applyPreviewViewport,
    terminateExportWorker,
    reportError,
  });

  const {
    handleAudioUpload,
    handleMidiUpload,
    handleGateDragOver,
    handleAudioDrop,
    handleMidiDrop,
    handlePreviewFileDragEnter,
    handlePreviewFileDragOver,
    handlePreviewFileDragLeave,
    handlePreviewFileDrop,
    processAudioFile,
    processMidiFile,
  } = useMediaImport({
    audioFile,
    setAudioFile,
    setMidiData,
    setMidiFileName,
    setTrackOrder,
    setTrackSettings,
    setStatusMessage,
    reportError,
    showUploadToast,
    text,
    duration,
    defaultHorizRatio: DEFAULT_HORIZ_RATIO,
    setDuration,
    setCurrentTime,
    setIsPlaying,
    applyHorizontalViewport,
    fitPitchViewportToMidi,
    setScrollSlider,
    setViewStartTime,
    setViewDuration,
    audioRef,
    analyzerRef,
    audioCtxRef,
    audioGainRef,
    playbackRangeRef,
    volumeRef,
    isMutedRef,
    audioUrlRef,
    sourceMidiDataRef,
    isMountedRef,
    repeatModeRef,
    introDelayRef,
    audioDurationRef,
    videoTimeRef,
    isIntroPhaseRef,
    introStartWallRef,
    timelineBootstrappedRef,
    previewDropDepthRef,
    setAudioDropActive,
    setMidiDropActive,
    setPreviewFileDropActive,
  });

  useEffect(() => {
    if (!import.meta.env.DEV || !DEV_MODE_ENABLED || defaultMediaLoadedRef.current) return;
    defaultMediaLoadedRef.current = true;

    const loadDevAsset = async (fileName: string, type: string) => {
      const encodedPath = fileName
        .split('/')
        .map(segment => encodeURIComponent(segment))
        .join('/');
      const response = await fetch(`${import.meta.env.BASE_URL}${encodedPath}`);
      if (!response.ok) {
        throw new Error(`Failed to load development asset: ${fileName} (${response.status})`);
      }
      const blob = await response.blob();
      return new File([blob], fileName.split('/').pop() || fileName, { type });
    };

    const loadDefaultMedia = async () => {
      const midiFile = await loadDevAsset(DEV_MIDI_FILE, 'audio/midi');
      const audioFile = await loadDevAsset(DEV_AUDIO_FILE, 'audio/mpeg');
      await processMidiFile(midiFile);
      await processAudioFile(audioFile);
    };

    void loadDefaultMedia().catch(error => reportError('Development media load', error));
  }, [defaultMediaLoadedRef, processAudioFile, processMidiFile, reportError]);

  const {
    togglePlay,
    handlePreviewClick,
    handlePreviewDoubleClick,
    seekToVideoTime,
    seekBy,
    showSeekHint,
  } = usePlaybackTransport({
    isPlaying,
    isPlayingRef,
    isExporting,
    volume,
    isMuted,
    audioRef,
    audioCtxRef,
    audioGainRef,
    playbackRangeRef,
    audioDurationRef,
    introDelayRef,
    videoTimeRef,
    isIntroPhaseRef,
    introStartWallRef,
    playHintTimerRef,
    seekHintTimerRef,
    previewClickTimerRef,
    togglePlayRef,
    clearPreviewClickTimer,
    togglePreviewMaximize,
    setIsPlaying,
    setCurrentTime,
    setPlayHint,
    setSeekHint,
    setStatusMessage,
    reportError,
    playbackBlockedText: text.statusPlaybackBlocked,
    previewClickDelayMs: PREVIEW_CLICK_DELAY_MS,
  });

  const { handleImageUpload, clearBackgroundImage } = useBackgroundImageUpload({
    backgroundImageFileRef,
    backgroundImageBitmap: options.backgroundImageBitmap ?? null,
    isMountedRef,
    setOptions,
    setStatusMessage,
    reportError,
    setBgPickerOpen,
    setBgPickerAdvancedOpen,
    text,
  });

  useTimelineViewportSync({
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
  });

  const resetOnCtrlClick = useResetOnCtrlClick();
  const exportStartTime = duration > 0 ? clamp(exportRange.start, 0, duration) : 0;
  const exportEndTime = duration > 0
    ? Math.max(exportStartTime, Math.min(duration, exportRange.end || duration))
    : 0;
  useEffect(() => {
    playbackRangeRef.current = {
      start: exportStartTime,
      end: exportEndTime,
      fadeIn: audioFadeEnabled ? audioFadeDuration : 0,
      fadeOut: audioFadeEnabled ? audioFadeDuration : 0,
    };
  }, [audioFadeDuration, audioFadeEnabled, exportEndTime, exportStartTime, playbackRangeRef]);

  const {
    handleHorizZoom,
    handleVerticalZoom,
    startVerticalZoomSliderEdit,
    endVerticalZoomSliderEdit,
    startPlaybackSeekEdit,
    startExportRangeEdit,
    startVerticalScrollEdit,
    startPaneResize,
  } = usePreviewGestures({
    duration,
    exportStartTime,
    exportEndTime,
    setExportRange,
    currentTime,
    videoTimeRef,
    playbackRangeRef,
    viewStartTime,
    viewDuration,
    isPlayingRef,
    playbackSeekRef,
    verticalRangeRef,
    optionsPitchMin: options.pitchMin ?? 0,
    optionsPitchMax: options.pitchMax ?? 127,
    optionsRef,
    midiPitchCenterRef,
    pitchMinSpan: PITCH_MIN_SPAN,
    totalPitchRange: TOTAL_PITCH_RANGE,
    leftPaneWidth,
    rightPaneWidth,
    clamp,
    horizRatioFromSlider,
    applyHorizontalViewport,
    applyPitchViewport,
    seekToVideoTime,
    setLeftPaneWidth,
    setRightPaneWidth,
  });

  const { handleCenterPaneWheel } = useGlobalInteractionHandlers({
    appShellRef,
    selectedTrackRef,
    scrollSliderRef,
    pitchSliderRef,
    midiPitchCenterRef,
    togglePlayRef,
    setRepeatMode,
    setMutedTracks,
    setSoloTracks,
    mutedTracks,
    soloTracks,
    setIsPreviewMaximized,
    seekBy,
    showSeekHint,
    handleHorizZoom,
    handlePitchRange,
    handlePitchCenterScroll,
  });

  const isExportReady = !!audioFile && !!midiData;
  const effectiveExportFormat: ExportFormat = supportsMp4Export ? exportFormat : 'webm';
  const hasRequiredInputs = !!audioFile && !!midiData;
  const playbackSeekPct = duration > 0 ? clamp((currentTime / duration) * 100, 0, 100) : 0;
  const {
    liveIntroDelay,
    liveOffset,
    livePerspective,
    liveRoundness,
    liveBgImageOpacity,
    liveCameraReactionPunch,
    liveCameraReactionShake,
    liveAmbientParticleAmount,
    liveAmbientParticleSize,
    liveAmbientDriftSpeed,
    liveAmbientOpacity,
    liveAmbientDirection,
    liveCameraReactionSourceTrack,
    liveBloomIntensity,
    liveBloomRadius,
    allTrackColorSwatch,
    hasBackgroundImage,
    verticalVisibleRatio,
    verticalTopPct,
    cropPadX,
    cropPadY,
  } = useAppDerivedState({
    options,
    scrubPreview,
    trackOrder,
    selectedTrack,
    trackList,
    getResolvedTrackSetting,
    previewCanvasSize,
    safeAreaSize,
  });

  const {
    applyGlobalTrackColor,
    applyGlobalTrackMarker,
    selectEmojiMarker,
    toggleEmojiMarkerPicker,
  } = useTrackBulkActions({
    trackOrder,
    selectedTrack,
    defaultMarkerShape,
    getDefaultTrackColor,
    getResolvedTrackSetting,
    setTrackSettings,
    setDefaultMarkerShape,
    setOptions,
    setStatusMessage,
    setMarkerEmojiPickerOpen,
    setMarkerEmojiPickerPos,
    text,
  });

  const setTrackColorAndOptions = useCallback((trackId: number, color: number) => {
    setTrackColor(trackId, color);
    setOptions(prev => ({
      ...prev,
      trackColors: {
        ...(prev.trackColors ?? {}),
        [trackId]: color,
      },
    }));
  }, [setOptions, setTrackColor]);

  const currentYear = new Date().getFullYear();
  const inputGateNode = useInputGateNode({
    audioFile,
    midiData,
    midiFileName,
    audioDropActive,
    midiDropActive,
    title: text.startProject,
    subtitle: text.gateSubtitle,
    shouldHighlight: !hasRequiredInputs,
    tip,
    onGateDragOver: handleGateDragOver,
    setAudioDropActive,
    onAudioDrop: handleAudioDrop,
    onAudioUpload: handleAudioUpload,
    setMidiDropActive,
    onMidiDrop: handleMidiDrop,
    onMidiUpload: handleMidiUpload,
  });

  const onShellClick = useShellDismiss({
    setColorPickerTrack,
    setColorPickerPos,
    setTrackColorAdvancedOpen,
    setBgPickerOpen,
    setBgPickerAdvancedOpen,
    setAllTrackColorPickerOpen,
    setAllTrackColorAdvancedOpen,
    setPresetMenuOpen,
  });

  const layoutProps = useAppLayoutProps({
    isPreviewMaximized,
    mobileBannerText: isMobileClient ? text.mobileDesktopRecommended : null,
    leftPaneWidth,
    rightPaneWidth,
    appShellRef,
    onShellClick,
    onCenterPaneWheel: handleCenterPaneWheel,
    uiLang,
    presetControlRef,
    presetMenuOpen,
    setPresetMenuOpen,
    activePreset,
    presetMenuKeys,
    getPresetDef,
    applyVisualPreset,
    onSaveCustomPreset: saveCustomPreset,
    onDeleteCustomPreset: deleteCustomPreset,
    colorSetEnabled: trackColorSource === 'custom',
    activeColorSetKey,
    activeColorSetLabel,
    customTrackColors,
    colorSetOptions,
    onSelectColorSet: selectNamedColorSet,
    onCustomTrackColorChange: updateCustomTrackColor,
    onColorSetChange: updateColorSet,
    onAddColorSet: addColorSet,
    onDeleteCustomColorSet: deleteNamedColorSet,
    tip,
    dragTrackId,
    dropTrackId,
    trackOrder,
    trackList,
    selectedTrack,
    mutedTracks,
    soloTracks,
    text,
    toHexColor,
    finalizeDrop,
    onTrackClick,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onMuteToggle,
    onSoloToggle,
    onColorClick,
    startPaneResizeLeft: startPaneResize('left'),
    hasRequiredInputs,
    previewFileDropActive,
    previewRef,
    handlePreviewClick,
    handlePreviewDoubleClick,
    handlePreviewFileDragEnter,
    handlePreviewFileDragOver,
    handlePreviewFileDragLeave,
    handlePreviewFileDrop,
    inputGateNode,
    previewCanvasSize,
    canvasRef,
    cropPadX,
    cropPadY,
    safeAreaSize,
    playHint,
    seekHint,
    volumeHint,
    uploadToast,
    isExporting,
    progress,
    verticalRangeRef,
    startVerticalScrollEdit,
    startVerticalZoomSliderEdit,
    endVerticalZoomSliderEdit,
    verticalTopPct,
    verticalVisibleRatio,
    handleVerticalZoom,
    pitchSlider,
    resetOnCtrlClick,
    playbackSeekRef,
    startPlaybackSeekEdit,
    startExportRangeEdit,
    playbackSeekPct,
    exportStartTime,
    exportEndTime,
    audioFadeEnabled,
    setAudioFadeEnabled,
    audioFadeDuration,
    setAudioFadeDuration,
    handleHorizZoom,
    scrollSlider,
    repeatMode,
    setRepeatMode,
    togglePlay,
    isPlaying,
    formatTime,
    currentTime,
    duration,
    isMuted,
    setIsMuted,
    volume,
    setVolume,
    defaultVolume: DEFAULT_VOLUME,
    midiData,
    togglePreviewMaximize,
    activeSettingsTab,
    setActiveSettingsTab,
    sectionOpen,
    toggleSection,
    options,
    setOptions,
    markerControlRef,
    defaultMarkerShape,
    applyGlobalTrackMarker,
    toggleEmojiMarkerPicker,
    liveRoundness,
    previewScrubOption,
    commitScrubOption,
    allTrackColorControlRef,
    allTrackColorSwatch,
    setAllTrackColorPickerOpen,
    allTrackColorPickerOpen,
    setAllTrackColorAdvancedOpen,
    allTrackColorAdvancedOpen,
    colorPickerPalette: COLOR_PICKER_PALETTE,
    customColorSlots,
    saveCustomColor,
    applyGlobalTrackColor,
    renderAdvancedColorEditor,
    bgColorControlRef,
    hasBackgroundImage,
    setBgPickerOpen,
    bgPickerOpen,
    setBgPickerAdvancedOpen,
    bgPickerAdvancedOpen,
    bgPalette: BG_PALETTE,
    handleImageUpload,
    clearBackgroundImage,
    liveBgImageOpacity,
    livePerspective,
    playheadColorControlRef,
    playheadColorPickerOpen,
    setPlayheadColorPickerOpen,
    playheadColorAdvancedOpen,
    setPlayheadColorAdvancedOpen,
    liveBloomIntensity,
    liveBloomRadius,
    liveCameraReactionSourceTrack,
    liveCameraReactionPunch,
    liveCameraReactionShake,
    liveAmbientDirection,
    liveAmbientParticleAmount,
    liveAmbientParticleSize,
    liveAmbientDriftSpeed,
    liveAmbientOpacity,
    particleColorControlRef,
    particleColorPickerOpen,
    setParticleColorPickerOpen,
    particleColorAdvancedOpen,
    setParticleColorAdvancedOpen,
    aspectPreset,
    setAspectPreset,
    shortEdgeResolution,
    setShortEdgeResolution,
    exportFps,
    setExportFps,
    exportFormat: effectiveExportFormat,
    setExportFormat,
    usePreviewRendererForExport,
    setUsePreviewRendererForExport,
    supportsMp4Export,
    exportBitrateMbps,
    setExportBitrateMbps,
    shortEdgePresets: SHORT_EDGE_PRESETS,
    exportFpsPresets: EXPORT_FPS_PRESETS,
    exportBitratePresets: EXPORT_BITRATE_PRESETS,
    exportQualityLabels: EXPORT_QUALITY_LABELS,
    liveIntroDelay,
    liveOffset,
    liveBpm,
    sourceBpm,
    applyBpmOverride,
    bpmOverrideDisabled: !midiData,
    appVersion: APP_VERSION,
    currentYear,
    onExportVideo: () => startExport(effectiveExportFormat, {
      start: exportStartTime,
      end: exportEndTime,
      fadeIn: audioFadeEnabled ? audioFadeDuration : 0,
      fadeOut: audioFadeEnabled ? audioFadeDuration : 0,
    }),
    isExportReady,
    onCancelExport: () => {
      terminateExportWorker();
      setIsExporting(false);
      setProgress(0);
    },
    startPaneResizeRight: startPaneResize('right'),
    colorPickerTrack,
    colorPickerPos,
    setTrackColor: setTrackColorAndOptions,
    setColorPickerTrack,
    setColorPickerPos,
    trackColorAdvancedOpen,
    setTrackColorAdvancedOpen,
    getResolvedTrackSetting,
    markerEmojiPickerOpen,
    markerEmojiPickerPos,
    markerEmojiPickerRef,
    selectEmojiMarker,
    statusMessage,
    infoTermsModalOpen,
    setInfoTermsModalOpen,
    privacyPolicyModalOpen,
    setPrivacyPolicyModalOpen,
    changelogModalOpen,
    setChangelogModalOpen,
    errorDialogOpen,
    setErrorDialogOpen,
    errorDialogTitle: errorDialogTitle ?? text.errorDialogTitle,
    errorDialogMessage,
    errorDialogDetails,
    errorDialogDetailsLabel: text.errorDialogDetails,
    errorDialogCloseLabel: text.errorDialogClose,
  });

  return <AppLayout {...layoutProps} />;
}

export default App
