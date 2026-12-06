import type { MarkerShape, PreviewRenderOptions } from '../core/engine/renderOptions';
import { DEFAULT_TRACK_COLORS } from '../core/engine/colorConstants';
import type { AspectPreset, PersistedSettingsV4, ShortEdgeResolution, TrackColorSource } from '../core/settings/settingsSchema';
import {
  createDefaultPreviewOptions,
  DEFAULT_TRACK_COLOR_SET,
  EXPORT_BITRATE_PRESETS,
  EXPORT_FPS_PRESETS,
  PREVIEW_BASE_ASPECT,
  SHORT_EDGE_PRESETS,
  TRACK_COLOR_SET_SIZE,
} from '../core/config/defaults';

export {
  DEFAULT_TRACK_COLOR_SET,
  EXPORT_BITRATE_PRESETS,
  EXPORT_FPS_PRESETS,
  SHORT_EDGE_PRESETS,
  TRACK_COLOR_SET_SIZE,
};
export const TRACK_COLORS_UI = [...DEFAULT_TRACK_COLORS];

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

export type PresetKey =
  | 'default'
  | 'neon_pulse'
  | 'mystic_violet'
  | 'lofi_tape'
  | 'aurora_flow'
  | 'minimal_mono'
  | 'candy_orbit'
  | 'ink_drop'
  | 'morning_sky';
export type SavedPresetKey = `saved:${string}`;
export type PresetMenuKey = PresetKey | SavedPresetKey;
export type PresetDef = {
  label: string;
  labelJa: string;
  options: Partial<PreviewRenderOptions>;
  settings?: PersistedSettingsV4;
  palette?: number[];
  markerShape?: MarkerShape;
  trackColorSource?: TrackColorSource;
  trackColorSet?: number[];
};

export const PRESET_ORDER: PresetKey[] = [
  'default',
  'neon_pulse',
  'mystic_violet',
  'lofi_tape',
  'aurora_flow',
  'minimal_mono',
  'ink_drop',
  'morning_sky',
  'candy_orbit',
];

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

export const PRESET_DEFS: Record<PresetKey, PresetDef> = {
  default: {
    label: 'Default',
    labelJa: 'Default',
    options: {
      backgroundColor: 0x0c111d,
      noteLineStyle: 'solid',
      noteRippleStyle: 'ring',
      noteAnimationStyle: 'sink',
      noteRoundness: 0,
      bloomEnabled: false,
      bloomIntensity: 0.5,
      bloomRadius: 25,
      ambientEnabled: false,
      ambientDirection: 'right_left',
      ambientParticleAmount: 120,
      ambientParticleSize: 1.5,
      ambientDriftSpeed: 0.6,
      ambientOpacity: 0.5,
      ambientParticleColor: 0xffffff,
      perspectiveAmount: 0.5,
    },
    palette: TRACK_COLORS_UI,
    markerShape: 'diamond',
  },
  neon_pulse: {
    label: 'Neon Pulse',
    labelJa: 'Neon Pulse',
    options: {
      backgroundColor: 0x050a18,
      noteLineStyle: 'gradient',
      noteRippleStyle: 'ring',
      noteAnimationStyle: 'sink',
      noteRoundness: 1,
      bloomEnabled: true,
      bloomIntensity: 0.78,
      bloomRadius: 28,
      ambientEnabled: false,
      perspectiveAmount: 0.56,
      cameraReactionEnabled: false,
      cameraReactionSourceTrack: 0,
      cameraReactionPunch: 0.8,
      cameraReactionShake: 0.65,
    },
    palette: [0x22d3ee, 0x60a5fa, 0xe879f9, 0xf43f5e, 0x06b6d4, 0xa78bfa, 0xf472b6, 0xfb7185],
    markerShape: 'diamond',
  },
  mystic_violet: {
    label: 'Mystic Violet',
    labelJa: 'Mystic Violet',
    options: {
      backgroundColor: 0x10061a,
      noteLineStyle: 'outline',
      noteRippleStyle: 'spark',
      noteAnimationStyle: 'stretch',
      noteRoundness: 0.6,
      bloomEnabled: false,
      bloomIntensity: 0.34,
      bloomRadius: 16,
      ambientEnabled: false,
      perspectiveAmount: 0.62,
      cameraReactionEnabled: false,
      cameraReactionPunch: 0.45,
      cameraReactionShake: 0.35,
    },
    palette: [0xa78bfa, 0xc084fc, 0xe879f9, 0x9333ea, 0x8b5cf6, 0xd946ef, 0x7c3aed, 0xf0abfc],
    markerShape: 'heart',
  },
  lofi_tape: {
    label: 'Lo-Fi Tape',
    labelJa: 'Lo-Fi Tape',
    options: {
      backgroundColor: 0x1a1420,
      noteLineStyle: 'solid',
      noteRippleStyle: 'none',
      noteAnimationStyle: 'sink',
      noteRoundness: 0.85,
      bloomEnabled: false,
      bloomIntensity: 0.3,
      bloomRadius: 14,
      showPlayheadLine: true,
      playheadColor: 0xfde68a,
      ambientEnabled: false,
      perspectiveAmount: 0.3,
    },
    palette: [0xfbbf24, 0xf59e0b, 0xfb7185, 0xfda4af, 0xc084fc, 0xa78bfa, 0xfdba74, 0xe879f9],
    markerShape: 'heart',
  },
  aurora_flow: {
    label: 'Aurora Flow',
    labelJa: 'Aurora Flow',
    options: {
      backgroundColor: 0x041123,
      noteLineStyle: 'gradient',
      noteRippleStyle: 'flare',
      noteAnimationStyle: 'sink',
      noteRoundness: 1,
      bloomEnabled: false,
      bloomIntensity: 0.36,
      bloomRadius: 16,
      ambientEnabled: true,
      ambientDirection: 'right_left',
      ambientParticleAmount: 96,
      ambientParticleSize: 1.2,
      ambientDriftSpeed: 0.42,
      ambientOpacity: 0.5,
      ambientParticleColor: 0x9de8ff,
      perspectiveAmount: 0.8,
      cameraReactionEnabled: false,
      cameraReactionPunch: 0.6,
      cameraReactionShake: 0.4,
    },
    palette: [0x86efac, 0x22c55e, 0x16a34a, 0x4ade80, 0x84cc16, 0x10b981, 0xa7f3d0, 0x65a30d],
    markerShape: 'diamond',
  },
  minimal_mono: {
    label: 'Minimal Mono',
    labelJa: 'Minimal Mono',
    options: {
      backgroundColor: 0x0a0c12,
      noteLineStyle: 'solid',
      noteRippleStyle: 'none',
      noteAnimationStyle: 'sink',
      noteRoundness: 0.45,
      bloomEnabled: false,
      bloomIntensity: 0.2,
      bloomRadius: 10,
      ambientEnabled: false,
      perspectiveAmount: 0.46,
    },
    palette: [0xe5e7eb, 0xd1d5db, 0x9ca3af, 0x6b7280, 0xf3f4f6, 0x4b5563, 0xcbd5e1, 0x94a3b8],
    markerShape: 'none',
  },
  candy_orbit: {
    label: 'Candy Pop',
    labelJa: 'Candy Pop',
    options: {
      backgroundColor: 0xffe9f5,
      noteLineStyle: 'brush',
      noteRippleStyle: 'none',
      noteAnimationStyle: 'sink',
      noteThickness: 2,
      markerEmoji: '🍬',
      bloomEnabled: false,
      bloomIntensity: 0.25,
      bloomRadius: 12,
      ambientEnabled: false,
      perspectiveAmount: 0.48,
    },
    palette: [0xff5fa8, 0xff8ec8, 0xc39bff, 0x8aa6ff, 0x52d7c6, 0x82d667, 0xffbf69, 0xff8f8f],
    markerShape: 'emoji',
  },
  ink_drop: {
    label: 'Ink Drop',
    labelJa: 'Ink Drop',
    options: {
      backgroundColor: 0xffffff,
      noteLineStyle: 'solid',
      noteRippleStyle: 'none',
      noteAnimationStyle: 'stretch',
      noteRoundness: 0.2,
      bloomEnabled: false,
      bloomIntensity: 0.2,
      bloomRadius: 10,
      ambientEnabled: false,
      perspectiveAmount: 0,
      showPlayheadLine: true,
      playheadColor: 0x111111,
    },
    palette: [0x111111, 0x111111, 0x111111, 0x111111, 0x111111, 0x111111, 0x111111, 0x111111],
    markerShape: 'diamond',
  },
  morning_sky: {
    label: 'Morning Sky',
    labelJa: 'Morning Sky',
    options: {
      backgroundColor: 0xffffff,
      noteLineStyle: 'gradient',
      noteRippleStyle: 'ring',
      noteAnimationStyle: 'sink',
      noteRoundness: 0.92,
      bloomEnabled: false,
      bloomIntensity: 0.2,
      bloomRadius: 10,
      ambientEnabled: true,
      ambientDirection: 'right_left',
      ambientParticleAmount: 78,
      ambientParticleSize: 1.0,
      ambientDriftSpeed: 0.34,
      ambientOpacity: 0.38,
      ambientParticleColor: 0x93c5fd,
      perspectiveAmount: 0.46,
      showPlayheadLine: true,
      playheadColor: 0x60a5fa,
    },
    palette: [0x38bdf8, 0x60a5fa, 0x22d3ee, 0x0ea5e9, 0x818cf8, 0x93c5fd, 0x67e8f9, 0x2563eb],
    markerShape: 'diamond',
  },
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
