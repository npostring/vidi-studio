import { DEFAULT_TRACK_COLORS } from '../engine/colorConstants';
import type { PreviewRenderOptions } from '../engine/renderOptions';
import type { ExportFps, ShortEdgeResolution } from '../settings/settingsSchema';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const PREVIEW_BASE_ASPECT = 16 / 9;

export const SCROLL_SPEED_MIN = 0.01;
export const SCROLL_SPEED_MAX = 100;

export const TRACK_COLOR_SET_SIZE = 8;
export const DEFAULT_TRACK_COLOR_SET = DEFAULT_TRACK_COLORS.slice(0, TRACK_COLOR_SET_SIZE);

export const SHORT_EDGE_PRESETS: ShortEdgeResolution[] = [480, 720, 1080];
export const EXPORT_BITRATE_PRESETS = [8, 16, 24] as const;
export const DEFAULT_EXPORT_BITRATE_MBPS = 24;
export const EXPORT_FPS_PRESETS: ExportFps[] = [30, 60];
export const DEFAULT_MARKER_EMOJI = '⭐';

export const LEFT_PANE_WIDTH_BOUNDS = { default: 228, min: 188, max: 420 } as const;
export const RIGHT_PANE_WIDTH_BOUNDS = { default: 330, min: 280, max: 460 } as const;

export const normalizeTrackColorSet = (value: unknown): number[] => {
  const colors = (Array.isArray(value) ? value : [])
    .filter((color): color is number => typeof color === 'number' && Number.isInteger(color) && color >= 0 && color <= 0xffffff)
    .slice(0, TRACK_COLOR_SET_SIZE);
  return DEFAULT_TRACK_COLOR_SET.map((fallback, index) => colors[index] ?? fallback);
};

export const createDefaultPreviewOptions = (): PreviewRenderOptions => ({
  width: WORLD_WIDTH,
  height: WORLD_HEIGHT,
  fps: 60,
  backgroundColor: 0x0c111d,
  backgroundImageOpacity: 1,
  backgroundFrameAspect: PREVIEW_BASE_ASPECT,
  scrollSpeed: 1.0,
  noteReactionPosition: 0.5,
  introDelay: 0,
  chordTrackIds: [0],
  chordEnabled: false,
  titlePosition: 'bottom-center',
  titleColor: 0xffffff,
  titleSize: 40,
  titleText: 'Title',
  titleEnabled: false,
  titleFontFamily: 'Arial',
  titleEntrance: 'fade',
  chordPosition: 'top-center',
  chordColor: 0x67e8f9,
  chordSize: 40,
  chordFontFamily: 'Arial',
  trackColors: {},
  trackLineStyles: {},
  noteHeight: 20,
  noteThickness: 1,
  perspectiveAmount: 0.5,
  pitchMin: 23,
  pitchMax: 105,
  showPlayheadLine: false,
  playheadColor: 0xffffff,
  noteLineStyle: 'solid',
  noteRoundness: 0,
  noteRippleStyle: 'ring',
  noteAnimationStyle: 'sink',
  noteAnimationAmount: 1,
  vibratoDepth: 1,
  pitchBendDepth: 1,
  bloomEnabled: false,
  bloomIntensity: 0.5,
  bloomRadius: 25,
  screenEntrance: 'none',
  screenFadeEnabled: false,
  screenFadeDuration: 1,
  offsetTime: 0,
  cameraReactionEnabled: false,
  cameraReactionPunch: 0.5,
  cameraReactionShake: 0.5,
  cameraReactionSourceTrack: null,
  cameraFisheyeEnabled: false,
  cameraFisheyeMode: 'fisheye',
  cameraFisheyeStrength: 0.35,
  colorGradeEnabled: false,
  colorGradeBrightness: 1,
  colorGradeSaturation: 1,
  ambientEnabled: false,
  ambientMode: 'dust',
  ambientDirection: 'right_left',
  ambientParticleAmount: 120,
  ambientParticleSize: 1.5,
  ambientDriftSpeed: 0.6,
  ambientOpacity: 0.5,
  ambientParticleColor: 0xffffff,
  ambientSparklesEnabled: false,
  ambientSparkleAmount: 36,
  ambientSparkleOpacity: 0.5,
  ambientSparkleTwinkle: 1,
  ambientCometsEnabled: false,
  defaultMarkerShape: 'diamond',
  markerEmoji: DEFAULT_MARKER_EMOJI,
  trackMarkerShapes: {},
  trackOrder: {},
  mutedTracks: {},
});
