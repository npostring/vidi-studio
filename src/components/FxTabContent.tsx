import { memo, type MutableRefObject } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../hooks/useInspectorState';
import { CameraEffectsSection } from './fx/CameraEffectsSection';
import { ParticleEffectsSection } from './fx/ParticleEffectsSection';
import { PostEffectsSection } from './fx/PostEffectsSection';

type TrackListItem = {
  index: number;
  name: string;
};

type FxTabContentProps = {
  tip: (en: string, ja: string) => string;
  sectionOpen: Record<InspectorSectionId, boolean>;
  toggleSection: (id: InspectorSectionId) => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  trackOrder: number[];
  trackList: TrackListItem[];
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
  previewScrubOption: (patch: ScrubPreview) => void;
  commitScrubOption: (patch: ScrubPreview) => void;
  particleColorControlRef: MutableRefObject<HTMLDivElement | null>;
  particleColorPickerOpen: boolean;
  setParticleColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  particleColorAdvancedOpen: boolean;
  setParticleColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  toHexColor: (n: number) => string;
};

export const FxTabContent = memo(function FxTabContent(props: FxTabContentProps) {
  return (
    <>
      <PostEffectsSection
        tip={props.tip}
        isOpen={props.sectionOpen.fx_post}
        toggleSection={props.toggleSection}
        options={props.options}
        setOptions={props.setOptions}
        liveBloomIntensity={props.liveBloomIntensity}
        liveBloomRadius={props.liveBloomRadius}
        audioFadeEnabled={props.audioFadeEnabled}
        setAudioFadeEnabled={props.setAudioFadeEnabled}
        audioFadeDuration={props.audioFadeDuration}
        setAudioFadeDuration={props.setAudioFadeDuration}
        previewScrubOption={props.previewScrubOption}
        commitScrubOption={props.commitScrubOption}
      />
      <CameraEffectsSection
        tip={props.tip}
        isOpen={props.sectionOpen.fx_camera}
        toggleSection={props.toggleSection}
        options={props.options}
        setOptions={props.setOptions}
        trackOrder={props.trackOrder}
        trackList={props.trackList}
        liveCameraReactionSourceTrack={props.liveCameraReactionSourceTrack}
        liveCameraReactionPunch={props.liveCameraReactionPunch}
        liveCameraReactionShake={props.liveCameraReactionShake}
        previewScrubOption={props.previewScrubOption}
        commitScrubOption={props.commitScrubOption}
      />
      <ParticleEffectsSection
        tip={props.tip}
        isOpen={props.sectionOpen.fx_ambient}
        toggleSection={props.toggleSection}
        options={props.options}
        setOptions={props.setOptions}
        liveAmbientDirection={props.liveAmbientDirection}
        liveAmbientParticleAmount={props.liveAmbientParticleAmount}
        liveAmbientParticleSize={props.liveAmbientParticleSize}
        liveAmbientDriftSpeed={props.liveAmbientDriftSpeed}
        liveAmbientOpacity={props.liveAmbientOpacity}
        previewScrubOption={props.previewScrubOption}
        commitScrubOption={props.commitScrubOption}
        particleColorControlRef={props.particleColorControlRef}
        particleColorPickerOpen={props.particleColorPickerOpen}
        setParticleColorPickerOpen={props.setParticleColorPickerOpen}
        particleColorAdvancedOpen={props.particleColorAdvancedOpen}
        setParticleColorAdvancedOpen={props.setParticleColorAdvancedOpen}
        colorPickerPalette={props.colorPickerPalette}
        customColorSlots={props.customColorSlots}
        saveCustomColor={props.saveCustomColor}
        toHexColor={props.toHexColor}
      />
    </>
  );
});
