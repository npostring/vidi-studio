import type { CSSProperties } from 'react';
import type { AppLayoutProps } from '../components/AppLayout';
import type { MarkerShape, NoteLineStyle, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { AspectPreset, ExportFormat, ExportFps, ShortEdgeResolution } from '../core/settings/settingsSchema';
import type { PresetDef, PresetMenuKey } from '../app/presets';
import type { MidiData } from '../core/audio/MidiParser';
import type { ColorSetOption } from './useColorSetManager';

type TrackItem = { index: number; name: string; color: number; markerShape: MarkerShape; lineStyle?: NoteLineStyle };
type TipFn = (en: string, ja: string) => string;

type Args = {
  isPreviewMaximized: boolean;
  mobileBannerText: string | null;
  leftPaneWidth: number;
  rightPaneWidth: number;
  appShellRef: React.RefObject<HTMLDivElement | null>;
  onShellClick: () => void;
  onCenterPaneWheel: React.WheelEventHandler<HTMLDivElement>;
  uiLang: 'ja' | 'en';
  presetControlRef: React.RefObject<HTMLDivElement | null>;
  presetMenuOpen: boolean;
  setPresetMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activePreset: PresetMenuKey;
  presetMenuKeys: PresetMenuKey[];
  getPresetDef: (key: PresetMenuKey) => PresetDef;
  applyVisualPreset: (key: PresetMenuKey) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (key: string) => void;
  colorSetEnabled: boolean;
  activeColorSetKey: string;
  activeColorSetLabel: string;
  customTrackColors: number[];
  colorSetOptions: ColorSetOption[];
  onSelectColorSet: (key: string) => void;
  onCustomTrackColorChange: (slot: number, color: number) => void;
  onColorSetChange: (key: string, colors: number[]) => void;
  onAddColorSet: (name: string) => void;
  onDeleteCustomColorSet: (key: string) => void;
  tip: TipFn;
  dragTrackId: number | null;
  dropTrackId: number | null;
  trackOrder: number[];
  trackList: TrackItem[];
  selectedTrack: number | null;
  mutedTracks: Record<number, boolean>;
  soloTracks: Record<number, boolean>;
  text: {
    tracksEmpty: string;
    tooltipRepeat: string;
    tooltipUnmuteAudio: string;
    tooltipMuteAudio: string;
    infoTermsTitle: string;
    infoTermsBody: string;
    infoPrivacyTitle: string;
    infoPrivacyBody: string;
    infoChangelogTitle: string;
  };
  toHexColor: (n: number) => string;
  finalizeDrop: (targetTrackId: number) => void;
  onTrackClick: (trackId: number) => void;
  onDragStart: (trackId: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (trackId: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDrop: (trackId: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onMuteToggle: (trackId: number) => void;
  onSoloToggle: (trackId: number) => void;
  onColorClick: (trackId: number, e: React.MouseEvent<HTMLElement>) => void;
  startPaneResizeLeft: (e: React.PointerEvent<HTMLDivElement>) => void;
  hasRequiredInputs: boolean;
  previewFileDropActive: boolean;
  previewRef: React.MutableRefObject<HTMLDivElement | null>;
  handlePreviewClick: () => void;
  handlePreviewDoubleClick: () => void;
  handlePreviewFileDragEnter: (e: React.DragEvent<HTMLDivElement>) => void;
  handlePreviewFileDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  handlePreviewFileDragLeave: (e: React.DragEvent<HTMLDivElement>) => void;
  handlePreviewFileDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  inputGateNode: React.ReactNode;
  previewCanvasSize: { width: number; height: number };
  canvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  cropPadX: number;
  cropPadY: number;
  safeAreaSize: { width: number; height: number };
  playHint: { playing: boolean; key: number } | null;
  seekHint: { dir: 'fwd' | 'bwd'; amount: number; key: number } | null;
  volumeHint: { percent: number; key: number } | null;
  uploadToast: { message: string; key: number } | null;
  isExporting: boolean;
  progress: number;
  verticalRangeRef: React.MutableRefObject<HTMLDivElement | null>;
  startVerticalScrollEdit: (e: React.PointerEvent<HTMLDivElement>) => void;
  startVerticalZoomSliderEdit: () => void;
  endVerticalZoomSliderEdit: () => void;
  verticalTopPct: number;
  verticalVisibleRatio: number;
  handleVerticalZoom: (v: number) => void;
  pitchSlider: number;
  resetOnCtrlClick: (reset: () => void) => React.MouseEventHandler<HTMLElement>;
  playbackSeekRef: React.MutableRefObject<HTMLDivElement | null>;
  startPlaybackSeekEdit: (e: React.PointerEvent<HTMLDivElement>) => void;
  startExportRangeEdit: (edge: 'start' | 'end' | 'range', e: React.PointerEvent<HTMLElement>) => void;
  playbackSeekPct: number;
  exportStartTime: number;
  exportEndTime: number;
  audioFadeEnabled: boolean;
  setAudioFadeEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  audioFadeDuration: number;
  setAudioFadeDuration: React.Dispatch<React.SetStateAction<number>>;
  handleHorizZoom: (v: number) => void;
  scrollSlider: number;
  repeatMode: boolean;
  setRepeatMode: React.Dispatch<React.SetStateAction<boolean>>;
  togglePlay: () => void;
  isPlaying: boolean;
  formatTime: (s: number) => string;
  currentTime: number;
  duration: number;
  isMuted: boolean;
  setIsMuted: React.Dispatch<React.SetStateAction<boolean>>;
  volume: number;
  setVolume: React.Dispatch<React.SetStateAction<number>>;
  defaultVolume: number;
  midiData: MidiData | null;
  liveBpm: number;
  sourceBpm: number;
  applyBpmOverride: (value: number) => void;
  bpmOverrideDisabled: boolean;
  togglePreviewMaximize: () => void;
  activeSettingsTab: 'style' | 'fx' | 'project';
  setActiveSettingsTab: React.Dispatch<React.SetStateAction<'style' | 'fx' | 'project'>>;
  sectionOpen: Record<'style_appearance' | 'style_background' | 'fx_post' | 'fx_camera' | 'fx_ambient' | 'project_sync' | 'project_screen' | 'project_storage', boolean>;
  toggleSection: (id: 'style_appearance' | 'style_background' | 'fx_post' | 'fx_camera' | 'fx_ambient' | 'project_sync' | 'project_screen' | 'project_storage') => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  markerControlRef: React.MutableRefObject<HTMLDivElement | null>;
  defaultMarkerShape: MarkerShape;
  applyGlobalTrackMarker: (forcedShape?: MarkerShape) => void;
  toggleEmojiMarkerPicker: (e: React.MouseEvent<HTMLButtonElement>) => void;
  liveRoundness: number;
  previewScrubOption: (patch: Partial<PreviewRenderOptions>) => void;
  commitScrubOption: (patch: Partial<PreviewRenderOptions>) => void;
  allTrackColorControlRef: React.MutableRefObject<HTMLDivElement | null>;
  allTrackColorSwatch: number;
  setAllTrackColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  allTrackColorPickerOpen: boolean;
  setAllTrackColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  allTrackColorAdvancedOpen: boolean;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  applyGlobalTrackColor: (forcedColor?: number) => void;
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    colorLabel: string,
    valueLabel: string,
    onClose?: () => void,
  ) => React.ReactNode;
  bgColorControlRef: React.MutableRefObject<HTMLDivElement | null>;
  hasBackgroundImage: boolean;
  setBgPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  bgPickerOpen: boolean;
  setBgPickerAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  bgPickerAdvancedOpen: boolean;
  bgPalette: number[];
  handleImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  clearBackgroundImage: () => void;
  liveBgImageOpacity: number;
  livePerspective: number;
  playheadColorControlRef: React.MutableRefObject<HTMLDivElement | null>;
  playheadColorPickerOpen: boolean;
  setPlayheadColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  playheadColorAdvancedOpen: boolean;
  setPlayheadColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  liveBloomIntensity: number;
  liveBloomRadius: number;
  liveCameraReactionSourceTrack: number | null;
  liveCameraReactionPunch: number;
  liveCameraReactionShake: number;
  liveAmbientDirection: 'top_down' | 'right_left';
  liveAmbientParticleAmount: number;
  liveAmbientParticleSize: number;
  liveAmbientDriftSpeed: number;
  liveAmbientOpacity: number;
  particleColorControlRef: React.MutableRefObject<HTMLDivElement | null>;
  particleColorPickerOpen: boolean;
  setParticleColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  particleColorAdvancedOpen: boolean;
  setParticleColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  aspectPreset: AspectPreset;
  setAspectPreset: React.Dispatch<React.SetStateAction<AspectPreset>>;
  shortEdgeResolution: ShortEdgeResolution;
  setShortEdgeResolution: React.Dispatch<React.SetStateAction<ShortEdgeResolution>>;
  exportFps: ExportFps;
  setExportFps: React.Dispatch<React.SetStateAction<ExportFps>>;
  exportFormat: ExportFormat;
  setExportFormat: React.Dispatch<React.SetStateAction<ExportFormat>>;
  usePreviewRendererForExport: boolean;
  setUsePreviewRendererForExport: React.Dispatch<React.SetStateAction<boolean>>;
  supportsMp4Export: boolean;
  exportBitrateMbps: number;
  setExportBitrateMbps: React.Dispatch<React.SetStateAction<number>>;
  shortEdgePresets: ShortEdgeResolution[];
  exportFpsPresets: ExportFps[];
  exportBitratePresets: readonly number[];
  exportQualityLabels: Record<number, string>;
  liveIntroDelay: number;
  liveOffset: number;
  appVersion: string;
  currentYear: number;
  onExportVideo: () => void;
  onCancelExport: () => void;
  isExportReady: boolean;
  startPaneResizeRight: (e: React.PointerEvent<HTMLDivElement>) => void;
  colorPickerTrack: number | null;
  colorPickerPos: { x: number; y: number } | null;
  setTrackColor: (trackId: number, color: number) => void;
  setColorPickerTrack: (value: number | null) => void;
  setColorPickerPos: (value: { x: number; y: number } | null) => void;
  trackColorAdvancedOpen: boolean;
  setTrackColorAdvancedOpen: (value: boolean | ((prev: boolean) => boolean)) => void;
  getResolvedTrackSetting: (trackId: number, fallbackVisualIndex?: number) => { color: number };
  markerEmojiPickerOpen: boolean;
  markerEmojiPickerPos: { x: number; y: number } | null;
  markerEmojiPickerRef: React.RefObject<HTMLDivElement | null>;
  selectEmojiMarker: (emoji: string) => void;
  statusMessage: string;
  infoTermsModalOpen: boolean;
  setInfoTermsModalOpen: (value: boolean) => void;
  privacyPolicyModalOpen: boolean;
  setPrivacyPolicyModalOpen: (value: boolean) => void;
  changelogModalOpen: boolean;
  setChangelogModalOpen: (value: boolean) => void;
  errorDialogOpen: boolean;
  setErrorDialogOpen: (value: boolean) => void;
  errorDialogTitle: string;
  errorDialogMessage: string | null;
  errorDialogDetails: string | null;
  errorDialogDetailsLabel: string;
  errorDialogCloseLabel: string;
};

export function useAppLayoutProps(args: Args): AppLayoutProps {
  const shellStyle = {
    '--left-pane-width': `${args.leftPaneWidth}px`,
    '--right-pane-width': `${args.rightPaneWidth}px`,
    '--left-splitter-width': '1px',
    '--right-splitter-width': '1px',
  } as CSSProperties;

  return {
    isPreviewMaximized: args.isPreviewMaximized,
    mobileBannerText: args.mobileBannerText,
    appShellRef: args.appShellRef,
    shellStyle,
    onShellClick: args.onShellClick,
    onCenterPaneWheel: args.onCenterPaneWheel,
    headerProps: {
      visible: !args.isPreviewMaximized,
      uiLang: args.uiLang,
      appVersion: args.appVersion,
      presetControlRef: args.presetControlRef,
      presetMenuOpen: args.presetMenuOpen,
      setPresetMenuOpen: args.setPresetMenuOpen,
      activePreset: args.activePreset,
      presetMenuKeys: args.presetMenuKeys,
      getPresetDef: args.getPresetDef,
      applyVisualPreset: args.applyVisualPreset,
      onSaveCustomPreset: args.onSaveCustomPreset,
      onDeleteCustomPreset: args.onDeleteCustomPreset,
      colorSetEnabled: args.colorSetEnabled,
      activeColorSetKey: args.activeColorSetKey,
      activeColorSetLabel: args.activeColorSetLabel,
      customTrackColors: args.customTrackColors,
      colorSetOptions: args.colorSetOptions,
      colorPickerPalette: args.colorPickerPalette,
      customColorSlots: args.customColorSlots,
      saveCustomColor: args.saveCustomColor,
      toHexColor: args.toHexColor,
      onSelectColorSet: args.onSelectColorSet,
      onCustomTrackColorChange: args.onCustomTrackColorChange,
      onColorSetChange: args.onColorSetChange,
      onAddColorSet: args.onAddColorSet,
      onDeleteCustomColorSet: args.onDeleteCustomColorSet,
    },
    trackWorkspaceProps: {
      visible: !args.isPreviewMaximized,
      width: args.leftPaneWidth,
      dragTrackId: args.dragTrackId,
      dropTrackId: args.dropTrackId,
      trackList: args.trackList,
      selectedTrack: args.selectedTrack,
      mutedTracks: args.mutedTracks,
      soloTracks: args.soloTracks,
      options: args.options,
      setOptions: args.setOptions,
      tip: args.tip,
      text: args.text,
      toHexColor: args.toHexColor,
      colorPickerPalette: args.colorPickerPalette,
      customColorSlots: args.customColorSlots,
      saveCustomColor: args.saveCustomColor,
      renderAdvancedColorEditor: args.renderAdvancedColorEditor,
      onPanelDropFinalize: args.finalizeDrop,
      onTrackClick: args.onTrackClick,
      onDragStart: args.onDragStart,
      onDragOver: args.onDragOver,
      onDrop: args.onDrop,
      onDragEnd: args.onDragEnd,
      onMuteToggle: args.onMuteToggle,
      onSoloToggle: args.onSoloToggle,
      onColorClick: args.onColorClick,
      startPaneResizeLeft: args.startPaneResizeLeft,
    },
    previewWorkspaceProps: {
      previewFileDropActive: args.previewFileDropActive,
      previewRef: args.previewRef,
      handlePreviewClick: args.handlePreviewClick,
      handlePreviewDoubleClick: args.handlePreviewDoubleClick,
      handlePreviewFileDragEnter: args.handlePreviewFileDragEnter,
      handlePreviewFileDragOver: args.handlePreviewFileDragOver,
      handlePreviewFileDragLeave: args.handlePreviewFileDragLeave,
      handlePreviewFileDrop: args.handlePreviewFileDrop,
      previewCanvasSize: args.previewCanvasSize,
      canvasRef: args.canvasRef,
      cropPadX: args.cropPadX,
      cropPadY: args.cropPadY,
      safeAreaSize: args.safeAreaSize,
      playHint: args.playHint,
      seekHint: args.seekHint,
      volumeHint: args.volumeHint,
      uploadToast: args.uploadToast,
      isExporting: args.isExporting,
      progress: args.progress,
      onCancelExport: args.onCancelExport,
      verticalRangeRef: args.verticalRangeRef,
      tip: args.tip,
      startVerticalScrollEdit: args.startVerticalScrollEdit,
      startVerticalZoomSliderEdit: args.startVerticalZoomSliderEdit,
      endVerticalZoomSliderEdit: args.endVerticalZoomSliderEdit,
      verticalTopPct: args.verticalTopPct,
      verticalVisibleRatio: args.verticalVisibleRatio,
      handleVerticalZoom: args.handleVerticalZoom,
      pitchSlider: args.pitchSlider,
      resetOnCtrlClick: args.resetOnCtrlClick,
      isPreviewMaximized: args.isPreviewMaximized,
      playbackControls: {
        playbackSeekRef: args.playbackSeekRef,
        startPlaybackSeekEdit: args.startPlaybackSeekEdit,
        startExportRangeEdit: args.startExportRangeEdit,
        playbackSeekPct: args.playbackSeekPct,
        exportStartTime: args.exportStartTime,
        exportEndTime: args.exportEndTime,
        handleHorizZoom: args.handleHorizZoom,
        scrollSlider: args.scrollSlider,
        repeatMode: args.repeatMode,
        setRepeatMode: args.setRepeatMode,
        text: args.text,
        togglePlay: args.togglePlay,
        isPlaying: args.isPlaying,
        formatTime: args.formatTime,
        currentTime: args.currentTime,
        duration: args.duration,
        isMuted: args.isMuted,
        setIsMuted: args.setIsMuted,
        volume: args.volume,
        setVolume: args.setVolume,
        defaultVolume: args.defaultVolume,
        midiData: args.midiData,
        liveBpm: args.liveBpm,
        sourceBpm: args.sourceBpm,
        applyBpmOverride: args.applyBpmOverride,
        bpmOverrideDisabled: args.bpmOverrideDisabled,
        togglePreviewMaximize: args.togglePreviewMaximize,
      },
    },
    inspectorWorkspaceProps: {
      visible: !args.isPreviewMaximized,
      rightPaneWidth: args.rightPaneWidth,
      activeSettingsTab: args.activeSettingsTab,
      setActiveSettingsTab: args.setActiveSettingsTab,
      sectionOpen: args.sectionOpen,
      toggleSection: args.toggleSection,
      tip: args.tip,
      options: args.options,
      setOptions: args.setOptions,
      markerControlRef: args.markerControlRef,
      defaultMarkerShape: args.defaultMarkerShape,
      applyGlobalTrackMarker: args.applyGlobalTrackMarker,
      toggleEmojiMarkerPicker: args.toggleEmojiMarkerPicker,
      liveRoundness: args.liveRoundness,
      previewScrubOption: args.previewScrubOption,
      commitScrubOption: args.commitScrubOption,
      allTrackColorControlRef: args.allTrackColorControlRef,
      allTrackColorSwatch: args.allTrackColorSwatch,
      setAllTrackColorPickerOpen: args.setAllTrackColorPickerOpen,
      allTrackColorPickerOpen: args.allTrackColorPickerOpen,
      setAllTrackColorAdvancedOpen: args.setAllTrackColorAdvancedOpen,
      allTrackColorAdvancedOpen: args.allTrackColorAdvancedOpen,
      colorPickerPalette: args.colorPickerPalette,
      customColorSlots: args.customColorSlots,
      saveCustomColor: args.saveCustomColor,
      toHexColor: args.toHexColor,
      applyGlobalTrackColor: args.applyGlobalTrackColor,
      renderAdvancedColorEditor: args.renderAdvancedColorEditor,
      bgColorControlRef: args.bgColorControlRef,
      hasBackgroundImage: args.hasBackgroundImage,
      setBgPickerOpen: args.setBgPickerOpen,
      bgPickerOpen: args.bgPickerOpen,
      setBgPickerAdvancedOpen: args.setBgPickerAdvancedOpen,
      bgPickerAdvancedOpen: args.bgPickerAdvancedOpen,
      bgPalette: args.bgPalette,
      handleImageUpload: args.handleImageUpload,
      clearBackgroundImage: () => args.clearBackgroundImage(),
      liveBgImageOpacity: args.liveBgImageOpacity,
      livePerspective: args.livePerspective,
      playheadColorControlRef: args.playheadColorControlRef,
      playheadColorPickerOpen: args.playheadColorPickerOpen,
      setPlayheadColorPickerOpen: args.setPlayheadColorPickerOpen,
      playheadColorAdvancedOpen: args.playheadColorAdvancedOpen,
      setPlayheadColorAdvancedOpen: args.setPlayheadColorAdvancedOpen,
      trackOrder: args.trackOrder,
      trackList: args.trackList,
      liveBloomIntensity: args.liveBloomIntensity,
      liveBloomRadius: args.liveBloomRadius,
      liveCameraReactionSourceTrack: args.liveCameraReactionSourceTrack,
      liveCameraReactionPunch: args.liveCameraReactionPunch,
      liveCameraReactionShake: args.liveCameraReactionShake,
      liveAmbientDirection: args.liveAmbientDirection,
      liveAmbientParticleAmount: args.liveAmbientParticleAmount,
      liveAmbientParticleSize: args.liveAmbientParticleSize,
      liveAmbientDriftSpeed: args.liveAmbientDriftSpeed,
      liveAmbientOpacity: args.liveAmbientOpacity,
      audioFadeEnabled: args.audioFadeEnabled,
      setAudioFadeEnabled: args.setAudioFadeEnabled,
      audioFadeDuration: args.audioFadeDuration,
      setAudioFadeDuration: args.setAudioFadeDuration,
      particleColorControlRef: args.particleColorControlRef,
      particleColorPickerOpen: args.particleColorPickerOpen,
      setParticleColorPickerOpen: args.setParticleColorPickerOpen,
      particleColorAdvancedOpen: args.particleColorAdvancedOpen,
      setParticleColorAdvancedOpen: args.setParticleColorAdvancedOpen,
      aspectPreset: args.aspectPreset,
      setAspectPreset: args.setAspectPreset,
      shortEdgeResolution: args.shortEdgeResolution,
      setShortEdgeResolution: args.setShortEdgeResolution,
      exportFps: args.exportFps,
      setExportFps: args.setExportFps,
      exportFormat: args.exportFormat,
      setExportFormat: args.setExportFormat,
      usePreviewRendererForExport: args.usePreviewRendererForExport,
      setUsePreviewRendererForExport: args.setUsePreviewRendererForExport,
      supportsMp4Export: args.supportsMp4Export,
      exportBitrateMbps: args.exportBitrateMbps,
      setExportBitrateMbps: args.setExportBitrateMbps,
      shortEdgePresets: args.shortEdgePresets,
      exportFpsPresets: args.exportFpsPresets,
      exportBitratePresets: args.exportBitratePresets,
      exportQualityLabels: args.exportQualityLabels,
      liveIntroDelay: args.liveIntroDelay,
      liveOffset: args.liveOffset,
      infoTermsTitle: args.text.infoTermsTitle,
      onOpenTermsModal: () => args.setInfoTermsModalOpen(true),
      privacyPolicyTitle: args.text.infoPrivacyTitle,
      onOpenPrivacyPolicy: () => args.setPrivacyPolicyModalOpen(true),
      changelogTitle: args.text.infoChangelogTitle,
      onOpenChangelogModal: () => args.setChangelogModalOpen(true),
      currentYear: args.currentYear,
      onExportVideo: args.onExportVideo,
      isExportReady: args.isExportReady,
      isExporting: args.isExporting,
      startPaneResizeRight: args.startPaneResizeRight,
    },
    overlaysProps: {
      colorPickerTrack: args.colorPickerTrack,
      colorPickerPos: args.colorPickerPos,
      colorPickerPalette: args.colorPickerPalette,
      customColorSlots: args.customColorSlots,
      saveCustomColor: args.saveCustomColor,
      toHexColor: args.toHexColor,
      setTrackColor: args.setTrackColor,
      setColorPickerTrack: args.setColorPickerTrack,
      setColorPickerPos: args.setColorPickerPos,
      trackColorAdvancedOpen: args.trackColorAdvancedOpen,
      setTrackColorAdvancedOpen: args.setTrackColorAdvancedOpen,
      getResolvedTrackSetting: args.getResolvedTrackSetting,
      renderAdvancedColorEditor: args.renderAdvancedColorEditor,
      markerEmojiPickerOpen: args.markerEmojiPickerOpen,
      markerEmojiPickerPos: args.markerEmojiPickerPos,
      markerEmojiPickerRef: args.markerEmojiPickerRef,
      tip: args.tip,
      onSelectEmoji: args.selectEmojiMarker,
      statusMessage: args.statusMessage,
      infoTermsModalOpen: args.infoTermsModalOpen,
      setInfoTermsModalOpen: args.setInfoTermsModalOpen,
      infoTermsTitle: args.text.infoTermsTitle,
      infoTermsBody: args.text.infoTermsBody,
      privacyPolicyModalOpen: args.privacyPolicyModalOpen,
      setPrivacyPolicyModalOpen: args.setPrivacyPolicyModalOpen,
      privacyPolicyTitle: args.text.infoPrivacyTitle,
      privacyPolicyBody: args.text.infoPrivacyBody,
      uiLang: args.uiLang,
      changelogModalOpen: args.changelogModalOpen,
      setChangelogModalOpen: args.setChangelogModalOpen,
      changelogTitle: args.text.infoChangelogTitle,
      errorDialogOpen: args.errorDialogOpen,
      setErrorDialogOpen: args.setErrorDialogOpen,
      errorDialogTitle: args.errorDialogTitle,
      errorDialogMessage: args.errorDialogMessage,
      errorDialogDetails: args.errorDialogDetails,
      errorDialogDetailsLabel: args.errorDialogDetailsLabel,
      errorDialogCloseLabel: args.errorDialogCloseLabel,
    },
    inputGateNode: args.inputGateNode,
    hasRequiredInputs: args.hasRequiredInputs,
  };
}
