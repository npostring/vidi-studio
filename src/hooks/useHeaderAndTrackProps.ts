import { useMemo, type ComponentProps } from 'react';
import type { PresetDef, PresetMenuKey } from '../app/presets';
import type { AppHeaderBar } from '../components/AppHeaderBar';
import type { TrackWorkspace } from '../components/TrackWorkspace';
import type { MarkerShape, NoteLineStyle, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { ColorSetOption } from './useColorSetManager';

export type LayoutTrackItem = {
  index: number;
  name: string;
  color: number;
  markerShape: MarkerShape;
  lineStyle?: NoteLineStyle;
};

type UseHeaderAndTrackPropsArgs = {
  isPreviewMaximized: boolean;
  uiLang: 'ja' | 'en';
  appVersion: string;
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
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  toHexColor: (n: number) => string;
  onSelectColorSet: (key: string) => void;
  onCustomTrackColorChange: (slot: number, color: number) => void;
  onColorSetChange: (key: string, colors: number[]) => void;
  onAddColorSet: (name: string) => void;
  onDeleteCustomColorSet: (key: string) => void;
  leftPaneWidth: number;
  dragTrackId: number | null;
  dropTrackId: number | null;
  trackList: LayoutTrackItem[];
  selectedTrack: number | null;
  mutedTracks: Record<number, boolean>;
  soloTracks: Record<number, boolean>;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  tip: (en: string, ja: string) => string;
  text: { tracksEmpty: string };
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
};

export const useHeaderAndTrackProps = (args: UseHeaderAndTrackPropsArgs): {
  headerProps: ComponentProps<typeof AppHeaderBar>;
  trackWorkspaceProps: ComponentProps<typeof TrackWorkspace>;
} => {
  const headerProps = useMemo<ComponentProps<typeof AppHeaderBar>>(() => ({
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
  }), [
    args.activeColorSetKey,
    args.activeColorSetLabel,
    args.activePreset,
    args.appVersion,
    args.applyVisualPreset,
    args.colorPickerPalette,
    args.colorSetEnabled,
    args.colorSetOptions,
    args.customColorSlots,
    args.customTrackColors,
    args.getPresetDef,
    args.isPreviewMaximized,
    args.onAddColorSet,
    args.onColorSetChange,
    args.onCustomTrackColorChange,
    args.onDeleteCustomColorSet,
    args.onDeleteCustomPreset,
    args.onSaveCustomPreset,
    args.onSelectColorSet,
    args.presetControlRef,
    args.presetMenuKeys,
    args.presetMenuOpen,
    args.saveCustomColor,
    args.setPresetMenuOpen,
    args.toHexColor,
    args.uiLang,
  ]);

  const trackWorkspaceProps = useMemo<ComponentProps<typeof TrackWorkspace>>(() => ({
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
  }), [
    args.colorPickerPalette,
    args.customColorSlots,
    args.dragTrackId,
    args.dropTrackId,
    args.finalizeDrop,
    args.isPreviewMaximized,
    args.leftPaneWidth,
    args.mutedTracks,
    args.onColorClick,
    args.onDragEnd,
    args.onDragOver,
    args.onDragStart,
    args.onDrop,
    args.onMuteToggle,
    args.onSoloToggle,
    args.onTrackClick,
    args.options,
    args.saveCustomColor,
    args.selectedTrack,
    args.setOptions,
    args.soloTracks,
    args.startPaneResizeLeft,
    args.text,
    args.tip,
    args.toHexColor,
    args.trackList,
  ]);

  return { headerProps, trackWorkspaceProps };
};
