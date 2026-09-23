import type { MutableRefObject } from 'react';
import type { MarkerShape, NoteLineStyle, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { AspectPreset, ExportFormat, ExportFps, ShortEdgeResolution } from '../core/settings/settingsSchema';
import type { InspectorSectionId, ScrubPreview } from '../hooks/useInspectorState';
import { InspectorPanel } from './InspectorPanel';
import { StyleTabContent } from './StyleTabContent';
import { FxTabContent } from './FxTabContent';
import { ProjectTabContent } from './ProjectTabContent';

type InspectorWorkspaceProps = {
  visible: boolean;
  rightPaneWidth: number;
  activeSettingsTab: 'style' | 'fx' | 'project';
  setActiveSettingsTab: React.Dispatch<React.SetStateAction<'style' | 'fx' | 'project'>>;
  sectionOpen: Record<InspectorSectionId, boolean>;
  toggleSection: (id: InspectorSectionId) => void;
  tip: (en: string, ja: string) => string;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  markerControlRef: MutableRefObject<HTMLDivElement | null>;
  defaultMarkerShape: MarkerShape;
  applyGlobalTrackMarker: (forcedShape?: MarkerShape) => void;
  toggleEmojiMarkerPicker: (e: React.MouseEvent<HTMLButtonElement>) => void;
  liveRoundness: number;
  previewScrubOption: (patch: ScrubPreview) => void;
  commitScrubOption: (patch: ScrubPreview) => void;
  allTrackColorControlRef: MutableRefObject<HTMLDivElement | null>;
  allTrackColorSwatch: number;
  setAllTrackColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  allTrackColorPickerOpen: boolean;
  setAllTrackColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  allTrackColorAdvancedOpen: boolean;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  toHexColor: (n: number) => string;
  applyGlobalTrackColor: (forcedColor?: number) => void;
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    colorLabel: string,
    valueLabel: string,
    onClose?: () => void,
  ) => React.ReactNode;
  bgColorControlRef: MutableRefObject<HTMLDivElement | null>;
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
  playheadColorControlRef: MutableRefObject<HTMLDivElement | null>;
  playheadColorPickerOpen: boolean;
  setPlayheadColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  playheadColorAdvancedOpen: boolean;
  setPlayheadColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  trackOrder: number[];
  trackList: Array<{ index: number; name: string; color: number; markerShape: MarkerShape; lineStyle?: NoteLineStyle }>;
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
  particleColorControlRef: MutableRefObject<HTMLDivElement | null>;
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
  infoTermsTitle: string;
  currentYear: number;
  onOpenTermsModal: () => void;
  privacyPolicyTitle: string;
  onOpenPrivacyPolicy: () => void;
  changelogTitle: string;
  onOpenChangelogModal: () => void;
  onExportVideo: () => void;
  isExportReady: boolean;
  isExporting: boolean;
  startPaneResizeRight: (e: React.PointerEvent<HTMLDivElement>) => void;
};

export function InspectorWorkspace(props: InspectorWorkspaceProps) {
  const {
    visible,
    rightPaneWidth,
    activeSettingsTab,
    setActiveSettingsTab,
    sectionOpen,
    toggleSection,
    tip,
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
    colorPickerPalette,
    customColorSlots,
    saveCustomColor,
    toHexColor,
    applyGlobalTrackColor,
    renderAdvancedColorEditor,
    bgColorControlRef,
    hasBackgroundImage,
    setBgPickerOpen,
    bgPickerOpen,
    setBgPickerAdvancedOpen,
    bgPickerAdvancedOpen,
    bgPalette,
    handleImageUpload,
    clearBackgroundImage,
    liveBgImageOpacity,
    livePerspective,
    playheadColorControlRef,
    playheadColorPickerOpen,
    setPlayheadColorPickerOpen,
    playheadColorAdvancedOpen,
    setPlayheadColorAdvancedOpen,
    trackOrder,
    trackList,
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
    audioFadeEnabled,
    setAudioFadeEnabled,
    audioFadeDuration,
    setAudioFadeDuration,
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
    exportFormat,
    setExportFormat,
    usePreviewRendererForExport,
    setUsePreviewRendererForExport,
    supportsMp4Export,
    exportBitrateMbps,
    setExportBitrateMbps,
    shortEdgePresets,
    exportFpsPresets,
    exportBitratePresets,
    exportQualityLabels,
    liveIntroDelay,
    liveOffset,
    infoTermsTitle,
    onOpenTermsModal,
    privacyPolicyTitle,
    onOpenPrivacyPolicy,
    changelogTitle,
    onOpenChangelogModal,
    currentYear,
    onExportVideo,
    isExportReady,
    isExporting,
    startPaneResizeRight,
  } = props;

  if (!visible) return null;

  return (
    <>
      <div className="pane-resizer pane-resizer--right" role="separator" aria-label={tip('Resize inspector panel', 'インスペクターパネルの幅を変更')} onPointerDown={startPaneResizeRight} />
      <InspectorPanel
        visible={visible}
        width={rightPaneWidth}
        activeTab={activeSettingsTab}
        onTabChange={setActiveSettingsTab}
        onPanelClick={e => e.stopPropagation()}
        content={(
          <>
            {activeSettingsTab === 'style' && (
              <StyleTabContent
                tip={tip}
                sectionOpen={sectionOpen}
                toggleSection={toggleSection}
                options={options}
                setOptions={setOptions}
                markerControlRef={markerControlRef}
                defaultMarkerShape={defaultMarkerShape}
                applyGlobalTrackMarker={applyGlobalTrackMarker}
                toggleEmojiMarkerPicker={toggleEmojiMarkerPicker}
                liveRoundness={liveRoundness}
                previewScrubOption={previewScrubOption}
                commitScrubOption={commitScrubOption}
                allTrackColorControlRef={allTrackColorControlRef}
                allTrackColorSwatch={allTrackColorSwatch}
                setAllTrackColorPickerOpen={setAllTrackColorPickerOpen}
                allTrackColorPickerOpen={allTrackColorPickerOpen}
                setAllTrackColorAdvancedOpen={setAllTrackColorAdvancedOpen}
                allTrackColorAdvancedOpen={allTrackColorAdvancedOpen}
                colorPickerPalette={colorPickerPalette}
                customColorSlots={customColorSlots}
                saveCustomColor={saveCustomColor}
                toHexColor={toHexColor}
                applyGlobalTrackColor={applyGlobalTrackColor}
                renderAdvancedColorEditor={renderAdvancedColorEditor}
                bgColorControlRef={bgColorControlRef}
                hasBackgroundImage={hasBackgroundImage}
                setBgPickerOpen={setBgPickerOpen}
                bgPickerOpen={bgPickerOpen}
                setBgPickerAdvancedOpen={setBgPickerAdvancedOpen}
                bgPickerAdvancedOpen={bgPickerAdvancedOpen}
                bgPalette={bgPalette}
                handleImageUpload={handleImageUpload}
                clearBackgroundImage={clearBackgroundImage}
                liveBgImageOpacity={liveBgImageOpacity}
                livePerspective={livePerspective}
                playheadColorControlRef={playheadColorControlRef}
                playheadColorPickerOpen={playheadColorPickerOpen}
                setPlayheadColorPickerOpen={setPlayheadColorPickerOpen}
                playheadColorAdvancedOpen={playheadColorAdvancedOpen}
                setPlayheadColorAdvancedOpen={setPlayheadColorAdvancedOpen}
              />
            )}
            {activeSettingsTab === 'fx' && (
              <FxTabContent
                tip={tip}
                sectionOpen={sectionOpen}
                toggleSection={toggleSection}
                options={options}
                setOptions={setOptions}
                trackOrder={trackOrder}
                trackList={trackList}
                liveBloomIntensity={liveBloomIntensity}
                liveBloomRadius={liveBloomRadius}
                liveCameraReactionSourceTrack={liveCameraReactionSourceTrack}
                liveCameraReactionPunch={liveCameraReactionPunch}
                liveCameraReactionShake={liveCameraReactionShake}
                liveAmbientDirection={liveAmbientDirection}
                liveAmbientParticleAmount={liveAmbientParticleAmount}
                liveAmbientParticleSize={liveAmbientParticleSize}
                liveAmbientDriftSpeed={liveAmbientDriftSpeed}
                liveAmbientOpacity={liveAmbientOpacity}
                audioFadeEnabled={audioFadeEnabled}
                setAudioFadeEnabled={setAudioFadeEnabled}
                audioFadeDuration={audioFadeDuration}
                setAudioFadeDuration={setAudioFadeDuration}
                previewScrubOption={previewScrubOption}
                commitScrubOption={commitScrubOption}
                particleColorControlRef={particleColorControlRef}
                particleColorPickerOpen={particleColorPickerOpen}
                setParticleColorPickerOpen={setParticleColorPickerOpen}
                particleColorAdvancedOpen={particleColorAdvancedOpen}
                setParticleColorAdvancedOpen={setParticleColorAdvancedOpen}
                colorPickerPalette={colorPickerPalette}
                customColorSlots={customColorSlots}
                saveCustomColor={saveCustomColor}
                toHexColor={toHexColor}
                renderAdvancedColorEditor={renderAdvancedColorEditor}
              />
            )}
            {activeSettingsTab === 'project' && (
              <ProjectTabContent
                tip={tip}
                sectionOpen={sectionOpen}
                toggleSection={toggleSection}
                aspectPreset={aspectPreset}
                setAspectPreset={setAspectPreset}
                shortEdgeResolution={shortEdgeResolution}
                setShortEdgeResolution={setShortEdgeResolution}
                exportFps={exportFps}
                setExportFps={setExportFps}
                exportFormat={exportFormat}
                setExportFormat={setExportFormat}
                usePreviewRendererForExport={usePreviewRendererForExport}
                setUsePreviewRendererForExport={setUsePreviewRendererForExport}
                supportsMp4Export={supportsMp4Export}
                exportBitrateMbps={exportBitrateMbps}
                setExportBitrateMbps={setExportBitrateMbps}
                shortEdgePresets={shortEdgePresets}
                exportFpsPresets={exportFpsPresets}
                exportBitratePresets={exportBitratePresets}
                exportQualityLabels={exportQualityLabels}
                liveIntroDelay={liveIntroDelay}
                liveOffset={liveOffset}
                previewScrubOption={previewScrubOption}
                commitScrubOption={commitScrubOption}
                infoTermsTitle={infoTermsTitle}
                onOpenTermsModal={onOpenTermsModal}
                privacyPolicyTitle={privacyPolicyTitle}
                onOpenPrivacyPolicy={onOpenPrivacyPolicy}
                changelogTitle={changelogTitle}
                onOpenChangelogModal={onOpenChangelogModal}
                currentYear={currentYear}
              />
            )}
          </>
        )}
        footer={<div className="inspector-footer"><button className="export-btn inspector-export-btn" onClick={onExportVideo} disabled={!isExportReady || isExporting}>{exportFormat === 'webm' ? 'Export WebM' : 'Export MP4'}</button></div>}
      />
    </>
  );
}
