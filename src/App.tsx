import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { APP_VERSION, DEFAULT_VOLUME, PREVIEW_CLICK_DELAY_MS } from './app/appConstants';
import { formatTime, toHexColor } from './app/formatters';
import { scaleMidiByBpm } from './app/midiBpmScale';
import {
  BG_PALETTE,
  COLOR_PICKER_PALETTE,
  EXPORT_BITRATE_PRESETS,
  EXPORT_FPS_PRESETS,
  EXPORT_QUALITY_LABELS,
  SHORT_EDGE_PRESETS,
} from './app/presets';
import { detectUiLang, UI_TEXT, type UiLang } from './app/uiText';
import { AppLayout } from './components/AppLayout';
import type { PreviewRenderOptions } from './core/engine/renderOptions';
import { useAppLayoutProps } from './hooks/useAppLayoutProps';
import { useAppRefs } from './hooks/useAppRefs';
import { useAppState } from './hooks/useAppState';
import { useAppWorkspaceWiring } from './hooks/useAppWorkspaceWiring';
import { useClientCapabilities } from './hooks/useClientCapabilities';
import { useCustomColorPalette } from './hooks/useCustomColorPalette';
import { useErrorReporter } from './hooks/useErrorReporter';
import { useInputGateNode } from './hooks/useInputGateNode';
import { usePopoverDismiss } from './hooks/usePopoverDismiss';
import { usePresetAndColorSetWiring } from './hooks/usePresetAndColorSetWiring';
import { useResetOnCtrlClick } from './hooks/useResetOnCtrlClick';
import { useShellDismiss } from './hooks/useShellDismiss';
import { useTrackColorPicker } from './hooks/useTrackColorPicker';
import { useTrackListInteractions } from './hooks/useTrackListInteractions';
import { clamp } from './utils/number';

const createPreviewRenderer = async (options: PreviewRenderOptions) => {
  const mod = await import('./core/engine/VidiRenderer');
  return new mod.VidiRenderer(options);
};

function App() {
  const [uiLang] = useState<UiLang>(detectUiLang);
  const text = UI_TEXT[uiLang];
  const tip = useCallback((en: string, ja: string) => (uiLang === 'ja' ? ja : en), [uiLang]);
  const { customColorSlots, saveCustomColor } = useCustomColorPalette();
  const state = useAppState();
  const refs = useAppRefs(state.options);

  const {
    isMobileClient,
    supportsMp4Export,
    supportsWebmExport,
    effectiveExportFormat,
  } = useClientCapabilities(state.exportFormat, state.setExportFormat);

  const { setBpmOverride, setExportRange } = state;

  useEffect(() => {
    if (!state.midiData) setBpmOverride(null);
  }, [state.midiData, setBpmOverride]);

  const prevDurationRef = useRef(state.duration);
  useEffect(() => {
    const prevDuration = prevDurationRef.current;
    prevDurationRef.current = state.duration;
    setExportRange(prev => {
      if (state.duration <= 0) return { start: 0, end: 0 };
      const wasFullRange = prev.end <= 0 || (prev.start <= 0.001 && Math.abs(prev.end - prevDuration) <= 0.01);
      if (wasFullRange) return { start: 0, end: state.duration };
      const start = Math.max(0, Math.min(state.duration, prev.start));
      const end = Math.max(start, Math.min(state.duration, prev.end));
      return { start, end };
    });
  }, [state.duration, setExportRange]);

  const sourceBpm = state.midiData?.bpm ?? 120;
  const liveBpm = state.bpmOverride ?? sourceBpm;
  const effectiveMidiData = useMemo(() => {
    if (!state.midiData) return null;
    return state.bpmOverride === null ? state.midiData : scaleMidiByBpm(state.midiData, state.bpmOverride);
  }, [state.bpmOverride, state.midiData]);

  const applyBpmOverride = useCallback((next: number | null) => {
    if (!state.midiData) return;
    if (next === null) {
      setBpmOverride(null);
      return;
    }
    const rounded = Math.round(next * 100) / 100;
    if (!Number.isFinite(rounded) || rounded <= 0) return;
    if (Math.abs(rounded - state.midiData.bpm) < 0.005) {
      setBpmOverride(null);
      return;
    }
    setBpmOverride(rounded);
  }, [state.midiData, setBpmOverride]);

  const { reportError } = useErrorReporter({
    text,
    setStatusMessage: state.setStatusMessage,
    setErrorDialogTitle: state.setErrorDialogTitle,
    setErrorDialogMessage: state.setErrorDialogMessage,
    setErrorDialogDetails: state.setErrorDialogDetails,
    setErrorDialogOpen: state.setErrorDialogOpen,
  });

  const presetWiring = usePresetAndColorSetWiring({
    ...state,
    uiLang,
    text,
  });

  const { openTrackColorPicker } = useTrackColorPicker({
    ...state,
    setPresetMenuOpen: presetWiring.setPresetMenuOpen,
  });

  const trackInteractions = useTrackListInteractions({
    ...state,
    dragTrackIdRef: refs.dragTrackIdRef,
    openTrackColorPicker,
  });

  const hasRequiredInputs = Boolean(state.audioFile && state.midiData);
  const anyModalOpen = state.infoTermsModalOpen || state.privacyPolicyModalOpen || state.changelogModalOpen || state.errorDialogOpen;
  const anyPopoverOpen = state.bgPickerOpen || state.allTrackColorPickerOpen || state.playheadColorPickerOpen
    || state.particleColorPickerOpen || state.markerEmojiPickerOpen || state.colorPickerTrack !== null || presetWiring.presetMenuOpen;
  const isShortcutBlocked = state.isExporting || !hasRequiredInputs || anyModalOpen;

  usePopoverDismiss({
    ...state,
    ...refs,
    presetMenuOpen: presetWiring.presetMenuOpen,
    setPresetMenuOpen: presetWiring.setPresetMenuOpen,
  });

  const workspace = useAppWorkspaceWiring({
    state,
    refs,
    effectiveMidiData,
    effectiveExportFormat,
    hasRequiredInputs,
    isShortcutBlocked,
    anyPopoverOpen,
    previewClickDelayMs: PREVIEW_CLICK_DELAY_MS,
    text,
    reportError,
    createPreviewRenderer,
  });

  const resetOnCtrlClick = useResetOnCtrlClick();

  const inputGateNode = useInputGateNode({
    audioFile: state.audioFile,
    midiData: state.midiData,
    midiFileName: state.midiFileName,
    audioDropActive: state.audioDropActive,
    midiDropActive: state.midiDropActive,
    title: text.startProject,
    subtitle: text.gateSubtitle,
    shouldHighlight: !hasRequiredInputs,
    tip,
    onGateDragOver: workspace.mediaImport.handleGateDragOver,
    setAudioDropActive: state.setAudioDropActive,
    onAudioDrop: workspace.mediaImport.handleAudioDrop,
    onAudioUpload: workspace.mediaImport.handleAudioUpload,
    setMidiDropActive: state.setMidiDropActive,
    onMidiDrop: workspace.mediaImport.handleMidiDrop,
    onMidiUpload: workspace.mediaImport.handleMidiUpload,
  });

  const onShellClick = useShellDismiss({
    ...state,
    setPresetMenuOpen: presetWiring.setPresetMenuOpen,
  });

  const playbackSeekPct = state.duration > 0 ? clamp((state.currentTime / state.duration) * 100, 0, 100) : 0;

  const layoutProps = useAppLayoutProps({
    ...state,
    ...refs,
    ...workspace.derived,
    ...trackInteractions,
    ...workspace.gestures,
    ...workspace.mediaImport,
    ...workspace.transport,
    ...workspace.bulkActions,
    mobileBannerText: isMobileClient ? text.mobileDesktopRecommended : null,
    onShellClick,
    onCenterPaneWheel: workspace.handleCenterPaneWheel,
    uiLang,
    presetMenuOpen: presetWiring.presetMenuOpen,
    setPresetMenuOpen: presetWiring.setPresetMenuOpen,
    activePreset: presetWiring.activePreset,
    presetMenuKeys: presetWiring.presetMenuKeys,
    getPresetDef: presetWiring.getPresetDef,
    applyVisualPreset: presetWiring.applyVisualPreset,
    onSaveCustomPreset: presetWiring.saveCustomPreset,
    onDeleteCustomPreset: presetWiring.deleteCustomPreset,
    colorSetEnabled: state.trackColorSource === 'custom',
    activeColorSetKey: presetWiring.activeColorSetKey,
    activeColorSetLabel: presetWiring.activeColorSetLabel,
    colorSetOptions: presetWiring.colorSetOptions,
    onSelectColorSet: presetWiring.selectNamedColorSet,
    onCustomTrackColorChange: presetWiring.updateCustomTrackColor,
    onColorSetChange: presetWiring.updateColorSet,
    onAddColorSet: presetWiring.addColorSet,
    onDeleteCustomColorSet: presetWiring.deleteNamedColorSet,
    onResetSavedSettings: presetWiring.resetSavedSettings,
    tip,
    trackList: workspace.trackList,
    text,
    toHexColor,
    startPaneResizeLeft: workspace.startPaneResizeLeft,
    startPaneResizeRight: workspace.startPaneResizeRight,
    hasRequiredInputs,
    inputGateNode,
    resetOnCtrlClick,
    playbackSeekPct,
    exportStartTime: workspace.exportStartTime,
    exportEndTime: workspace.exportEndTime,
    formatTime,
    defaultVolume: DEFAULT_VOLUME,
    liveBpm,
    sourceBpm,
    applyBpmOverride,
    bpmOverrideDisabled: !state.midiData || state.isExporting,
    togglePreviewMaximize: workspace.togglePreviewMaximize,
    previewScrubOption: workspace.previewScrubOption,
    commitScrubOption: workspace.commitScrubOption,
    colorPickerPalette: COLOR_PICKER_PALETTE,
    customColorSlots,
    saveCustomColor,
    bgPalette: BG_PALETTE,
    handleImageUpload: workspace.handleImageUpload,
    clearBackgroundImage: workspace.clearBackgroundImage,
    exportFormat: effectiveExportFormat,
    supportsMp4Export,
    supportsWebmExport,
    shortEdgePresets: SHORT_EDGE_PRESETS,
    exportFpsPresets: EXPORT_FPS_PRESETS,
    exportBitratePresets: EXPORT_BITRATE_PRESETS,
    exportQualityLabels: EXPORT_QUALITY_LABELS,
    appVersion: APP_VERSION,
    currentYear: new Date().getFullYear(),
    onExportVideo: workspace.onExportVideo,
    onCancelExport: workspace.onCancelExport,
    isExportReady: hasRequiredInputs,
    setTrackColor: workspace.setTrackColorAndOptions,
    errorDialogTitle: state.errorDialogTitle ?? text.errorDialogTitle,
    errorDialogDetailsLabel: text.errorDialogDetails,
    errorDialogCloseLabel: text.errorDialogClose,
  });

  return <AppLayout {...layoutProps} />;
}

export default App;
