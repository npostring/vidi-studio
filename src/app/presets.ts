import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { AspectPreset, ShortEdgeResolution } from '../core/settings/settingsSchema';
import {
  createDefaultPreviewOptions,
  DEFAULT_TRACK_COLOR_SET,
  EXPORT_BITRATE_PRESETS,
  EXPORT_FPS_PRESETS,
  PREVIEW_BASE_ASPECT,
  SHORT_EDGE_PRESETS,
  TRACK_COLOR_SET_SIZE,
} from '../core/config/defaults';
import {
  PRESET_DEFS,
  PRESET_ORDER,
  TRACK_COLORS_UI,
  type PresetDef,
  type PresetKey,
  type PresetMenuKey,
  type SavedPresetKey,
} from './presetDefinitions';

export {
  DEFAULT_TRACK_COLOR_SET,
  EXPORT_BITRATE_PRESETS,
  EXPORT_FPS_PRESETS,
  PRESET_DEFS,
  PRESET_ORDER,
  SHORT_EDGE_PRESETS,
  TRACK_COLORS_UI,
  TRACK_COLOR_SET_SIZE,
  type PresetDef,
  type PresetKey,
  type PresetMenuKey,
  type SavedPresetKey,
};

export const COLOR_PICKER_PALETTE = [
  0xef4444, 0xf97316, 0xeab308, 0xb9e52b, 0x84cc16,
  0x4ade80, 0x22c55e, 0x34d399, 0x000000,
  0x2dd4bf, 0x38bdf8, 0x60a5fa, 0x6366f1, 0x8b5cf6,
  0xa855f7, 0xd946ef, 0xec4899, 0xffffff,
];

export const BG_PALETTE = COLOR_PICKER_PALETTE;

export const ASPECT_PRESETS: Record<AspectPreset, { ratio: number; width: number; height: number }> = {
  '16:9': { ratio: 16 / 9, width: 1920, height: 1080 },
  '4:3': { ratio: 4 / 3, width: 1440, height: 1080 },
  '1:1': { ratio: 1, width: 1080, height: 1080 },
  '9:16': { ratio: 9 / 16, width: 1080, height: 1920 },
};

export const EXPORT_QUALITY_LABELS = {
  8: 'LOW',
  16: 'MIDDLE',
  24: 'HIGH',
} as const;

const BASE_DEFAULTS = createDefaultPreviewOptions();

export const PRESET_RESET_OPTIONS: Partial<PreviewRenderOptions> = {
  noteReactionPosition: BASE_DEFAULTS.noteReactionPosition,
  noteLineStyle: BASE_DEFAULTS.noteLineStyle,
  noteRippleStyle: BASE_DEFAULTS.noteRippleStyle,
  noteAnimationStyle: BASE_DEFAULTS.noteAnimationStyle,
  noteThickness: BASE_DEFAULTS.noteThickness,
  noteAnimationAmount: BASE_DEFAULTS.noteAnimationAmount,
  vibratoDepth: BASE_DEFAULTS.vibratoDepth,
  pitchBendDepth: BASE_DEFAULTS.pitchBendDepth,
  noteRoundness: BASE_DEFAULTS.noteRoundness,
  bloomEnabled: BASE_DEFAULTS.bloomEnabled,
  bloomIntensity: BASE_DEFAULTS.bloomIntensity,
  bloomRadius: BASE_DEFAULTS.bloomRadius,
  ambientEnabled: BASE_DEFAULTS.ambientEnabled,
  ambientMode: BASE_DEFAULTS.ambientMode,
  ambientDirection: BASE_DEFAULTS.ambientDirection,
  ambientParticleAmount: BASE_DEFAULTS.ambientParticleAmount,
  ambientParticleSize: BASE_DEFAULTS.ambientParticleSize,
  ambientDriftSpeed: BASE_DEFAULTS.ambientDriftSpeed,
  ambientOpacity: BASE_DEFAULTS.ambientOpacity,
  ambientParticleColor: BASE_DEFAULTS.ambientParticleColor,
  ambientSparklesEnabled: BASE_DEFAULTS.ambientSparklesEnabled,
  ambientSparkleAmount: BASE_DEFAULTS.ambientSparkleAmount,
  ambientSparkleOpacity: BASE_DEFAULTS.ambientSparkleOpacity,
  ambientSparkleTwinkle: BASE_DEFAULTS.ambientSparkleTwinkle,
  ambientCometsEnabled: BASE_DEFAULTS.ambientCometsEnabled,
  perspectiveAmount: BASE_DEFAULTS.perspectiveAmount,
  showPlayheadLine: BASE_DEFAULTS.showPlayheadLine,
  playheadColor: BASE_DEFAULTS.playheadColor,
  cameraReactionEnabled: BASE_DEFAULTS.cameraReactionEnabled,
  cameraReactionSourceTrack: BASE_DEFAULTS.cameraReactionSourceTrack,
  cameraReactionPunch: BASE_DEFAULTS.cameraReactionPunch,
  cameraReactionShake: BASE_DEFAULTS.cameraReactionShake,
  cameraFisheyeEnabled: BASE_DEFAULTS.cameraFisheyeEnabled,
  cameraFisheyeMode: BASE_DEFAULTS.cameraFisheyeMode,
  cameraFisheyeStrength: BASE_DEFAULTS.cameraFisheyeStrength,
  colorGradeEnabled: BASE_DEFAULTS.colorGradeEnabled,
  colorGradeBrightness: BASE_DEFAULTS.colorGradeBrightness,
  colorGradeSaturation: BASE_DEFAULTS.colorGradeSaturation,
  screenEntrance: BASE_DEFAULTS.screenEntrance,
  screenFadeEnabled: BASE_DEFAULTS.screenFadeEnabled,
  screenFadeDuration: BASE_DEFAULTS.screenFadeDuration,
};

const toEven = (n: number) => Math.max(2, Math.round(n / 2) * 2);

export const getExportSize = (aspect: AspectPreset, shortEdge: ShortEdgeResolution) => {
  const ratio = ASPECT_PRESETS[aspect]?.ratio ?? PREVIEW_BASE_ASPECT;
  if (ratio >= 1) {
    const height = toEven(shortEdge);
    const width = toEven(height * ratio);
    return { width, height };
  }
  const width = toEven(shortEdge);
  const height = toEven(width / ratio);
  return { width, height };
};
