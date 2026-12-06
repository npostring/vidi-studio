import type { AutomationEvent } from './shared-logic';

export interface NoteRenderData {
  time: number;
  duration: number;
  pitch: number;
  track: number;
}

export interface MidiRenderData {
  notes: NoteRenderData[];
  duration?: number;
  cc1?: Map<number, AutomationEvent[]> | Record<number, AutomationEvent[]>;
  pitchBend?: Map<number, AutomationEvent[]> | Record<number, AutomationEvent[]>;
  bpm?: number;
  pitchMin?: number;
  pitchMax?: number;
}

export type MarkerShape = 'rect' | 'diamond' | 'heart' | 'none' | 'emoji';
export type NoteLineStyle = 'solid' | 'outline' | 'gradient' | 'brush';
export type NoteRippleStyle = 'none' | 'ring' | 'spark' | 'flare';
export type NoteAnimationStyle = 'sink' | 'stretch';
export type AmbientDirection = 'top_down' | 'right_left';
export type AmbientMode = 'dust' | 'sparkles' | 'comets';
export type CameraFisheyeMode = 'fisheye' | 'barrel';
export type ScreenEntrance = 'none' | 'fade';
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
  chordEnabled?: boolean;
  titlePosition?: TitlePosition;
  titleColor?: number;
  titleSize?: number;
  titleText?: string;
  titleEnabled?: boolean;
  titleFontFamily?: ElementFontFamily;
  titleEntrance?: ElementEntrance;
  chordPosition?: TitlePosition;
  chordColor?: number;
  chordSize?: number;
  chordFontFamily?: ElementFontFamily;
  trackColors?: Record<number, number>;
  noteHeight?: number;
  noteThickness?: number;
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
  ambientMode?: AmbientMode;
  ambientParticleAmount?: number;
  ambientParticleSize?: number;
  ambientDriftSpeed?: number;
  ambientOpacity?: number;
  ambientParticleColor?: number;
  ambientDirection?: AmbientDirection;
  ambientSparklesEnabled?: boolean;
  ambientSparkleAmount?: number;
  ambientSparkleOpacity?: number;
  ambientSparkleTwinkle?: number;
  ambientCometsEnabled?: boolean;
  bloomEnabled?: boolean;
  bloomIntensity?: number;
  bloomRadius?: number;
  screenEntrance?: ScreenEntrance;
  screenFadeEnabled?: boolean;
  screenFadeDuration?: number;
  offsetTime?: number;
  cameraReactionEnabled?: boolean;
  cameraReactionPunch?: number;
  cameraReactionShake?: number;
  cameraReactionSourceTrack?: number | null;
  cameraFisheyeEnabled?: boolean;
  cameraFisheyeMode?: CameraFisheyeMode;
  cameraFisheyeStrength?: number;
  colorGradeEnabled?: boolean;
  colorGradeBrightness?: number;
  colorGradeSaturation?: number;
}

export const resolveAmbientMode = (
  options: Pick<BaseRenderOptions, 'ambientMode' | 'ambientSparklesEnabled' | 'ambientCometsEnabled'>,
): AmbientMode => {
  if (options.ambientMode === 'sparkles' || options.ambientMode === 'comets') return options.ambientMode;
  if (options.ambientSparklesEnabled) return 'sparkles';
  if (options.ambientCometsEnabled) return 'comets';
  return 'dust';
};

export const isAmbientEnabled = (
  options: Pick<BaseRenderOptions, 'ambientEnabled' | 'ambientSparklesEnabled' | 'ambientCometsEnabled'>,
) => Boolean(options.ambientEnabled || options.ambientSparklesEnabled || options.ambientCometsEnabled);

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
  exportStartTime?: number;
  exportEndTime?: number;
  exportFadeIn?: number;
  exportFadeOut?: number;
}
