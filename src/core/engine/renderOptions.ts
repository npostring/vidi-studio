export type MarkerShape = 'rect' | 'diamond' | 'heart' | 'none' | 'emoji';
export type NoteLineStyle = 'solid' | 'outline' | 'gradient' | 'dashed';
export type NoteRippleStyle = 'none' | 'ring' | 'spark' | 'flare';
export type NoteAnimationStyle = 'sink' | 'stretch';
export type AmbientDirection = 'top_down' | 'right_left';
export type TitlePosition = 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
export type ElementFontFamily = string;
export type ElementEntrance = 'none' | 'fade' | 'slide' | 'scale';

export interface BaseRenderOptions {
  width: number;
  height: number;
  backgroundColor: number;
  backgroundImageOpacity?: number;
  backgroundFrameAspect?: number;
  scrollSpeed: number;
  noteReactionPosition?: number;
  introDelay: number;
  chordTrackIds?: number[];
  titlePosition?: TitlePosition;
  titleColor?: number;
  titleSize?: number;
  titleText?: string;
  titleFontFamily?: ElementFontFamily;
  titleEntrance?: ElementEntrance;
  chordPosition?: TitlePosition;
  chordColor?: number;
  chordSize?: number;
  chordFontFamily?: ElementFontFamily;
  trackColors?: Record<number, number>;
  noteHeight?: number;
  pitchMin?: number;
  pitchMax?: number;
  mutedTracks?: Record<number, boolean>;
  markerShape?: MarkerShape;
  defaultMarkerShape?: MarkerShape;
  trackMarkerShapes?: Record<number, MarkerShape>;
  markerEmoji?: string;
  trackLineStyles?: Record<number, NoteLineStyle>;
  perspectiveAmount?: number;
  trackOrder?: Record<number, number>;
  showPlayheadLine?: boolean;
  playheadColor?: number;
  noteLineStyle?: NoteLineStyle;
  noteRoundness?: number;
  noteRippleStyle?: NoteRippleStyle;
  noteAnimationStyle?: NoteAnimationStyle;
  noteAnimationAmount?: number;
  vibratoDepth?: number;
  pitchBendDepth?: number;
  ambientEnabled?: boolean;
  ambientParticleAmount?: number;
  ambientParticleSize?: number;
  ambientDriftSpeed?: number;
  ambientOpacity?: number;
  ambientParticleColor?: number;
  ambientDirection?: AmbientDirection;
  bloomEnabled?: boolean;
  bloomIntensity?: number;
  bloomRadius?: number;
  offsetTime?: number;
  cameraReactionEnabled?: boolean;
  cameraReactionPunch?: number;
  cameraReactionShake?: number;
  cameraReactionSourceTrack?: number | null;
}

export interface PreviewRenderOptions extends BaseRenderOptions {
  fps: number;
  backgroundImageBitmap?: ImageBitmap | null;
}

export interface ExportRenderOptions extends BaseRenderOptions {
  fps: number;
  backgroundImageBitmap?: ImageBitmap | null;
  exportWidth?: number;
  exportHeight?: number;
  exportBitrateMbps?: number;
}
