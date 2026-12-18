import { useMemo, type CSSProperties, type ComponentProps } from 'react';
import type { PresetDef, PresetMenuKey } from '../app/presets';
import type { AppLayoutProps } from '../components/AppLayout';
import type { PreviewWorkspace } from '../components/PreviewWorkspace';
import type { MidiData } from '../core/audio/MidiParser';
import type { ColorSetOption } from './useColorSetManager';
import { useHeaderAndTrackProps, type LayoutTrackItem } from './useHeaderAndTrackProps';
import { useInspectorAndOverlayProps, type UseInspectorAndOverlayPropsArgs } from './useInspectorAndOverlayProps';

type UseAppLayoutPropsArgs = UseInspectorAndOverlayPropsArgs & {
  mobileBannerText: string | null;
  leftPaneWidth: number;
  appShellRef: React.RefObject<HTMLDivElement | null>;
  onShellClick: () => void;
  onCenterPaneWheel: React.WheelEventHandler<HTMLDivElement>;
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
  dragTrackId: number | null;
  dropTrackId: number | null;
  trackList: LayoutTrackItem[];
  selectedTrack: number | null;
  mutedTracks: Record<number, boolean>;
  soloTracks: Record<number, boolean>;
  text: UseInspectorAndOverlayPropsArgs['text'] & {
    tracksEmpty: string;
    tooltipRepeat: string;
    tooltipUnmuteAudio: string;
    tooltipMuteAudio: string;
  };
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
  progress: number;
  verticalRangeRef: React.MutableRefObject<HTMLDivElement | null>;
  startVerticalScrollEdit: (e: React.PointerEvent<HTMLDivElement>) => void;
  startVerticalZoomSliderEdit: () => void;
  endVerticalZoomSliderEdit: () => void;
  verticalTopPct: number;
  verticalVisibleRatio: number;
  handleVerticalZoom: (v: number) => void;
  pitchSlider: number;
  resetOnCtrlClick: (reset: () => void) => (e: React.MouseEvent<HTMLElement> | React.PointerEvent<HTMLElement>) => void;
  playbackSeekRef: React.MutableRefObject<HTMLDivElement | null>;
  startPlaybackSeekEdit: (e: React.PointerEvent<HTMLDivElement>) => void;
  startExportRangeEdit: (edge: 'start' | 'end' | 'range', e: React.PointerEvent<HTMLElement>) => void;
  playbackSeekPct: number;
  exportStartTime: number;
  exportEndTime: number;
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
  applyBpmOverride: (value: number | null) => void;
  bpmOverrideDisabled: boolean;
  togglePreviewMaximize: () => void;
  appVersion: string;
  onCancelExport: () => void;
};

export function useAppLayoutProps(args: UseAppLayoutPropsArgs): AppLayoutProps {
  const shellStyle = useMemo<CSSProperties>(() => ({
    '--left-pane-width': `${args.leftPaneWidth}px`,
    '--right-pane-width': `${args.rightPaneWidth}px`,
    '--left-splitter-width': '1px',
    '--right-splitter-width': '1px',
  } as CSSProperties), [args.leftPaneWidth, args.rightPaneWidth]);

  const { headerProps, trackWorkspaceProps } = useHeaderAndTrackProps(args);
  const { inspectorWorkspaceProps, overlaysProps } = useInspectorAndOverlayProps(args);

  const previewWorkspaceProps = useMemo<ComponentProps<typeof PreviewWorkspace>>(() => ({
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
  }), [
    args.applyBpmOverride, args.bpmOverrideDisabled, args.canvasRef, args.cropPadX, args.cropPadY,
    args.currentTime, args.defaultVolume, args.duration, args.endVerticalZoomSliderEdit,
    args.exportEndTime, args.exportStartTime, args.formatTime, args.handleHorizZoom,
    args.handlePreviewClick, args.handlePreviewDoubleClick, args.handlePreviewFileDragEnter,
    args.handlePreviewFileDragLeave, args.handlePreviewFileDragOver, args.handlePreviewFileDrop,
    args.handleVerticalZoom, args.isExporting, args.isMuted, args.isPlaying,
    args.isPreviewMaximized, args.liveBpm, args.midiData, args.onCancelExport, args.pitchSlider,
    args.playHint, args.playbackSeekPct, args.playbackSeekRef, args.previewCanvasSize,
    args.previewFileDropActive, args.previewRef, args.progress, args.repeatMode,
    args.resetOnCtrlClick, args.safeAreaSize, args.scrollSlider, args.seekHint, args.setIsMuted,
    args.setRepeatMode, args.setVolume, args.sourceBpm, args.startExportRangeEdit,
    args.startPlaybackSeekEdit, args.startVerticalScrollEdit, args.startVerticalZoomSliderEdit,
    args.text, args.tip, args.togglePlay, args.togglePreviewMaximize, args.uploadToast,
    args.verticalRangeRef, args.verticalTopPct, args.verticalVisibleRatio, args.volume,
    args.volumeHint,
  ]);

  return {
    isPreviewMaximized: args.isPreviewMaximized,
    mobileBannerText: args.mobileBannerText,
    appShellRef: args.appShellRef,
    shellStyle,
    onShellClick: args.onShellClick,
    onCenterPaneWheel: args.onCenterPaneWheel,
    headerProps,
    trackWorkspaceProps,
    previewWorkspaceProps,
    inspectorWorkspaceProps,
    overlaysProps,
    inputGateNode: args.inputGateNode,
    hasRequiredInputs: args.hasRequiredInputs,
  };
}
