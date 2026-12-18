import { useCallback, useMemo, type ComponentProps } from 'react';
import type { FloatingOverlays } from '../components/FloatingOverlays';
import type { FxTabContent } from '../components/FxTabContent';
import type { InspectorWorkspaceProps } from '../components/InspectorWorkspace';
import type { ProjectTabContentProps } from '../components/ProjectTabContent';
import type { StyleTabContent } from '../components/StyleTabContent';
import type { MarkerShape, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { AspectPreset, ExportFormat, ExportFps, SettingsTab, ShortEdgeResolution } from '../core/settings/settingsSchema';
import type { LayoutTrackItem } from './useHeaderAndTrackProps';
import type { InspectorSectionId } from './useInspectorState';
import { useOverlayProps, type UseOverlayPropsArgs } from './useOverlayProps';

export type UseInspectorAndOverlayPropsArgs = UseOverlayPropsArgs & {
  isPreviewMaximized: boolean;
  rightPaneWidth: number;
  activeSettingsTab: SettingsTab;
  setActiveSettingsTab: React.Dispatch<React.SetStateAction<SettingsTab>>;
  sectionOpen: Record<InspectorSectionId, boolean>;
  toggleSection: (id: InspectorSectionId) => void;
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
  toHexColor: (n: number) => string;
  applyGlobalTrackColor: (forcedColor?: number) => void;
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
  trackOrder: number[];
  trackList: LayoutTrackItem[];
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
  audioFadeEnabled: boolean;
  setAudioFadeEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  audioFadeDuration: number;
  setAudioFadeDuration: React.Dispatch<React.SetStateAction<number>>;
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
  supportsMp4Export: boolean;
  supportsWebmExport: boolean;
  exportBitrateMbps: number;
  setExportBitrateMbps: React.Dispatch<React.SetStateAction<number>>;
  shortEdgePresets: ShortEdgeResolution[];
  exportFpsPresets: ExportFps[];
  exportBitratePresets: readonly number[];
  exportQualityLabels: Record<number, string>;
  liveIntroDelay: number;
  liveOffset: number;
  onResetSavedSettings?: () => void;
  currentYear: number;
  onExportVideo: () => void;
  isExportReady: boolean;
  isExporting: boolean;
  startPaneResizeRight: (e: React.PointerEvent<HTMLDivElement>) => void;
};

export const useInspectorAndOverlayProps = (args: UseInspectorAndOverlayPropsArgs): {
  inspectorWorkspaceProps: InspectorWorkspaceProps;
  overlaysProps: ComponentProps<typeof FloatingOverlays>;
} => {
  const { setInfoTermsModalOpen, setPrivacyPolicyModalOpen, setChangelogModalOpen } = args;
  const onOpenTermsModal = useCallback(() => setInfoTermsModalOpen(true), [setInfoTermsModalOpen]);
  const onOpenPrivacyPolicy = useCallback(() => setPrivacyPolicyModalOpen(true), [setPrivacyPolicyModalOpen]);
  const onOpenChangelogModal = useCallback(() => setChangelogModalOpen(true), [setChangelogModalOpen]);

  const styleTabProps = useMemo<ComponentProps<typeof StyleTabContent>>(() => ({
    tip: args.tip,
    sectionOpen: args.sectionOpen,
    toggleSection: args.toggleSection,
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
    bgColorControlRef: args.bgColorControlRef,
    hasBackgroundImage: args.hasBackgroundImage,
    setBgPickerOpen: args.setBgPickerOpen,
    bgPickerOpen: args.bgPickerOpen,
    setBgPickerAdvancedOpen: args.setBgPickerAdvancedOpen,
    bgPickerAdvancedOpen: args.bgPickerAdvancedOpen,
    bgPalette: args.bgPalette,
    handleImageUpload: args.handleImageUpload,
    clearBackgroundImage: args.clearBackgroundImage,
    liveBgImageOpacity: args.liveBgImageOpacity,
    livePerspective: args.livePerspective,
    playheadColorControlRef: args.playheadColorControlRef,
    playheadColorPickerOpen: args.playheadColorPickerOpen,
    setPlayheadColorPickerOpen: args.setPlayheadColorPickerOpen,
    playheadColorAdvancedOpen: args.playheadColorAdvancedOpen,
    setPlayheadColorAdvancedOpen: args.setPlayheadColorAdvancedOpen,
  }), [
    args.allTrackColorAdvancedOpen, args.allTrackColorControlRef, args.allTrackColorPickerOpen,
    args.allTrackColorSwatch, args.applyGlobalTrackColor, args.applyGlobalTrackMarker,
    args.bgColorControlRef, args.bgPalette, args.bgPickerAdvancedOpen, args.bgPickerOpen,
    args.clearBackgroundImage, args.colorPickerPalette, args.commitScrubOption,
    args.customColorSlots, args.defaultMarkerShape, args.handleImageUpload,
    args.hasBackgroundImage, args.liveBgImageOpacity, args.livePerspective, args.liveRoundness,
    args.markerControlRef, args.options, args.playheadColorAdvancedOpen,
    args.playheadColorControlRef, args.playheadColorPickerOpen, args.previewScrubOption,
    args.saveCustomColor, args.sectionOpen, args.setAllTrackColorAdvancedOpen,
    args.setAllTrackColorPickerOpen, args.setBgPickerAdvancedOpen, args.setBgPickerOpen,
    args.setOptions, args.setPlayheadColorAdvancedOpen, args.setPlayheadColorPickerOpen,
    args.tip, args.toHexColor, args.toggleEmojiMarkerPicker, args.toggleSection,
  ]);

  const fxTabProps = useMemo<ComponentProps<typeof FxTabContent>>(() => ({
    tip: args.tip,
    sectionOpen: args.sectionOpen,
    toggleSection: args.toggleSection,
    options: args.options,
    setOptions: args.setOptions,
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
    previewScrubOption: args.previewScrubOption,
    commitScrubOption: args.commitScrubOption,
    particleColorControlRef: args.particleColorControlRef,
    particleColorPickerOpen: args.particleColorPickerOpen,
    setParticleColorPickerOpen: args.setParticleColorPickerOpen,
    particleColorAdvancedOpen: args.particleColorAdvancedOpen,
    setParticleColorAdvancedOpen: args.setParticleColorAdvancedOpen,
    colorPickerPalette: args.colorPickerPalette,
    customColorSlots: args.customColorSlots,
    saveCustomColor: args.saveCustomColor,
    toHexColor: args.toHexColor,
  }), [
    args.audioFadeDuration, args.audioFadeEnabled, args.colorPickerPalette, args.commitScrubOption,
    args.customColorSlots, args.liveAmbientDirection, args.liveAmbientDriftSpeed,
    args.liveAmbientOpacity, args.liveAmbientParticleAmount, args.liveAmbientParticleSize,
    args.liveBloomIntensity, args.liveBloomRadius, args.liveCameraReactionPunch,
    args.liveCameraReactionShake, args.liveCameraReactionSourceTrack, args.options,
    args.particleColorAdvancedOpen, args.particleColorControlRef, args.particleColorPickerOpen,
    args.previewScrubOption, args.saveCustomColor, args.sectionOpen, args.setAudioFadeDuration,
    args.setAudioFadeEnabled, args.setOptions, args.setParticleColorAdvancedOpen,
    args.setParticleColorPickerOpen, args.tip, args.toHexColor, args.toggleSection,
    args.trackList, args.trackOrder,
  ]);

  const projectTabProps = useMemo<ProjectTabContentProps>(() => ({
    tip: args.tip,
    sectionOpen: args.sectionOpen,
    toggleSection: args.toggleSection,
    aspectPreset: args.aspectPreset,
    setAspectPreset: args.setAspectPreset,
    shortEdgeResolution: args.shortEdgeResolution,
    setShortEdgeResolution: args.setShortEdgeResolution,
    exportFps: args.exportFps,
    setExportFps: args.setExportFps,
    exportFormat: args.exportFormat,
    setExportFormat: args.setExportFormat,
    supportsMp4Export: args.supportsMp4Export,
    supportsWebmExport: args.supportsWebmExport,
    exportBitrateMbps: args.exportBitrateMbps,
    setExportBitrateMbps: args.setExportBitrateMbps,
    shortEdgePresets: args.shortEdgePresets,
    exportFpsPresets: args.exportFpsPresets,
    exportBitratePresets: args.exportBitratePresets,
    exportQualityLabels: args.exportQualityLabels,
    liveIntroDelay: args.liveIntroDelay,
    liveOffset: args.liveOffset,
    previewScrubOption: args.previewScrubOption,
    commitScrubOption: args.commitScrubOption,
    onResetSavedSettings: args.onResetSavedSettings,
    infoTermsTitle: args.text.infoTermsTitle,
    onOpenTermsModal,
    privacyPolicyTitle: args.text.infoPrivacyTitle,
    onOpenPrivacyPolicy,
    changelogTitle: args.text.infoChangelogTitle,
    onOpenChangelogModal,
    currentYear: args.currentYear,
  }), [
    args.aspectPreset, args.commitScrubOption, args.currentYear, args.exportBitrateMbps,
    args.exportBitratePresets, args.exportFormat, args.exportFps, args.exportFpsPresets,
    args.exportQualityLabels, args.liveIntroDelay, args.liveOffset, args.onResetSavedSettings,
    args.previewScrubOption, args.sectionOpen, args.setAspectPreset, args.setExportBitrateMbps,
    args.setExportFormat, args.setExportFps, args.setShortEdgeResolution, args.shortEdgePresets,
    args.shortEdgeResolution, args.supportsMp4Export, args.supportsWebmExport, args.text,
    args.tip, args.toggleSection, onOpenChangelogModal, onOpenPrivacyPolicy, onOpenTermsModal,
  ]);

  const inspectorWorkspaceProps = useMemo<InspectorWorkspaceProps>(() => ({
    visible: !args.isPreviewMaximized,
    rightPaneWidth: args.rightPaneWidth,
    activeSettingsTab: args.activeSettingsTab,
    setActiveSettingsTab: args.setActiveSettingsTab,
    tip: args.tip,
    exportFormat: args.exportFormat,
    onExportVideo: args.onExportVideo,
    isExportReady: args.isExportReady,
    isExporting: args.isExporting,
    startPaneResizeRight: args.startPaneResizeRight,
    styleTabProps,
    fxTabProps,
    projectTabProps,
  }), [
    args.activeSettingsTab, args.exportFormat, args.isExportReady, args.isExporting,
    args.isPreviewMaximized, args.onExportVideo, args.rightPaneWidth, args.setActiveSettingsTab,
    args.startPaneResizeRight, args.tip, fxTabProps, projectTabProps, styleTabProps,
  ]);

  const overlaysProps = useOverlayProps(args);

  return { inspectorWorkspaceProps, overlaysProps };
};
