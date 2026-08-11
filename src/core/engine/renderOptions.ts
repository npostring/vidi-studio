export type MarkerShape = 'rect' | 'diamond' | 'heart' | 'none' | 'emoji';
export type NoteLineStyle = 'solid' | 'outline' | 'gradient' | 'dashed';
export type NoteRippleStyle = 'none' | 'ring' | 'spark' | 'flare';
export type NoteAnimationStyle = 'sink' | 'stretch';
export type AmbientDirection = 'top_down' | 'right_left';

export interface BaseRenderOptions {
  width: number;
  height: number;
  backgroundColor: number;
  backgroundImageOpacity?: number;
  backgroundFrameAspect?: number;
  scrollSpeed: number;
  noteReactionPosition?: number;
  introDelay: number;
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
