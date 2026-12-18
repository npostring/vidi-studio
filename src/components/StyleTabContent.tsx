import { memo, type ChangeEvent, type MutableRefObject } from 'react';
import type { MarkerShape, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../hooks/useInspectorState';
import { BackgroundStyleSection } from './style/BackgroundStyleSection';
import { NoteStyleSection } from './style/NoteStyleSection';

type StyleTabContentProps = {
  tip: (en: string, ja: string) => string;
  sectionOpen: Record<InspectorSectionId, boolean>;
  toggleSection: (id: InspectorSectionId) => void;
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
  bgColorControlRef: MutableRefObject<HTMLDivElement | null>;
  hasBackgroundImage: boolean;
  setBgPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  bgPickerOpen: boolean;
  setBgPickerAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  bgPickerAdvancedOpen: boolean;
  bgPalette: number[];
  handleImageUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  clearBackgroundImage: () => void;
  liveBgImageOpacity: number;
  livePerspective: number;
  playheadColorControlRef: MutableRefObject<HTMLDivElement | null>;
  playheadColorPickerOpen: boolean;
  setPlayheadColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  playheadColorAdvancedOpen: boolean;
  setPlayheadColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
};

export const StyleTabContent = memo(function StyleTabContent(props: StyleTabContentProps) {
  return (
    <>
      <NoteStyleSection
        tip={props.tip}
        isOpen={props.sectionOpen.style_appearance}
        toggleSection={props.toggleSection}
        options={props.options}
        setOptions={props.setOptions}
        markerControlRef={props.markerControlRef}
        defaultMarkerShape={props.defaultMarkerShape}
        applyGlobalTrackMarker={props.applyGlobalTrackMarker}
        toggleEmojiMarkerPicker={props.toggleEmojiMarkerPicker}
        liveRoundness={props.liveRoundness}
        previewScrubOption={props.previewScrubOption}
        commitScrubOption={props.commitScrubOption}
        allTrackColorControlRef={props.allTrackColorControlRef}
        allTrackColorSwatch={props.allTrackColorSwatch}
        setAllTrackColorPickerOpen={props.setAllTrackColorPickerOpen}
        allTrackColorPickerOpen={props.allTrackColorPickerOpen}
        setAllTrackColorAdvancedOpen={props.setAllTrackColorAdvancedOpen}
        allTrackColorAdvancedOpen={props.allTrackColorAdvancedOpen}
        colorPickerPalette={props.colorPickerPalette}
        customColorSlots={props.customColorSlots}
        saveCustomColor={props.saveCustomColor}
        toHexColor={props.toHexColor}
        applyGlobalTrackColor={props.applyGlobalTrackColor}
      />
      <BackgroundStyleSection
        tip={props.tip}
        isOpen={props.sectionOpen.style_background}
        toggleSection={props.toggleSection}
        options={props.options}
        setOptions={props.setOptions}
        previewScrubOption={props.previewScrubOption}
        commitScrubOption={props.commitScrubOption}
        colorPickerPalette={props.colorPickerPalette}
        customColorSlots={props.customColorSlots}
        saveCustomColor={props.saveCustomColor}
        toHexColor={props.toHexColor}
        bgColorControlRef={props.bgColorControlRef}
        hasBackgroundImage={props.hasBackgroundImage}
        setBgPickerOpen={props.setBgPickerOpen}
        bgPickerOpen={props.bgPickerOpen}
        setBgPickerAdvancedOpen={props.setBgPickerAdvancedOpen}
        bgPickerAdvancedOpen={props.bgPickerAdvancedOpen}
        bgPalette={props.bgPalette}
        handleImageUpload={props.handleImageUpload}
        clearBackgroundImage={props.clearBackgroundImage}
        liveBgImageOpacity={props.liveBgImageOpacity}
        livePerspective={props.livePerspective}
        playheadColorControlRef={props.playheadColorControlRef}
        playheadColorPickerOpen={props.playheadColorPickerOpen}
        setPlayheadColorPickerOpen={props.setPlayheadColorPickerOpen}
        playheadColorAdvancedOpen={props.playheadColorAdvancedOpen}
        setPlayheadColorAdvancedOpen={props.setPlayheadColorAdvancedOpen}
      />
    </>
  );
});
