import { clamp } from '../../utils/number';
import { DEFAULT_EXPORT_BITRATE_MBPS, DEFAULT_MARKER_EMOJI } from '../config/defaults';
import { getElementFontName, isElementFontFamily } from '../engine/elementFonts';
import type {
  AmbientDirection,
  AmbientMode,
  CameraFisheyeMode,
  ElementEntrance,
  ElementFontFamily,
  MarkerShape,
  NoteAnimationStyle,
  NoteLineStyle,
  NoteRippleStyle,
  PreviewRenderOptions,
  TitlePosition,
} from '../engine/renderOptions';
import type {
  AspectPreset,
  ExportFormat,
  ExportFps,
  SettingsTab,
  ShortEdgeResolution,
  TrackColorSource,
} from './settingsSchema';

const MAX_MARKER_EMOJI_CODE_UNITS = 16;

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const normalizeTrackKey = (key: string): number | null => {
  const num = Number(key);
  return Number.isInteger(num) && num >= 0 ? num : null;
};

export const asFiniteNumber = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

export const asBoolean = (v: unknown): boolean | undefined =>
  typeof v === 'boolean' ? v : undefined;

export const asString = (v: unknown): string | undefined =>
  typeof v === 'string' ? v : undefined;

export const normalizeColor = (v: unknown, fallback?: number): number | undefined => {
  const value = asFiniteNumber(v);
  return value === undefined ? fallback : clamp(Math.trunc(value), 0, 0xffffff);
};

export const normalizeRoundness = (v: number | undefined): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  if (v > 1) return clamp(v / 12, 0, 1);
  return clamp(v, 0, 1);
};

export const clampAmbientSize = (v: number | undefined): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1.5;
  return clamp(v, 0.5, 3);
};

export const clampAmbientDrift = (v: number | undefined): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0.6;
  return clamp(v, 0, 2);
};

export const normalizeLegacyAmbientSize = (v: number | undefined): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1.5;
  if (v <= 1) return clamp(v * 3, 0.5, 3);
  return clamp(v, 0.5, 3);
};

export const normalizeLegacyAmbientDrift = (v: number | undefined): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0.6;
  if (v <= 1) return clamp(v * 2, 0, 2);
  return clamp(v, 0, 2);
};

export const normalizeRippleStyle = (v: unknown): NoteRippleStyle => {
  if (v === 'none' || v === 'ring' || v === 'spark' || v === 'flare') return v;
  if (v === 'square' || v === 'scatter') return 'spark';
  return 'ring';
};

export const normalizeSettingsTab = (tab: string | undefined): SettingsTab => {
  if (tab === 'basic' || tab === 'track' || tab === 'tracks' || tab === 'global' || tab === 'style') return 'style';
  if (tab === 'marker' || tab === 'fx') return 'fx';
  if (tab === 'preset' || tab === 'io' || tab === 'project') return 'project';
  return 'style';
};

export const normalizeMarkerShape = (shape: unknown): MarkerShape => {
  if (shape === 'diamond' || shape === 'heart' || shape === 'none' || shape === 'emoji') return shape;
  return 'diamond';
};

export const normalizeMarkerEmoji = (raw: unknown): string => {
  if (typeof raw !== 'string') return DEFAULT_MARKER_EMOJI;
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_MARKER_EMOJI;
  return trimmed.slice(0, MAX_MARKER_EMOJI_CODE_UNITS);
};

export const normalizeExportFormat = (value: unknown): ExportFormat =>
  value === 'webm' ? 'webm' : 'mp4';

export const normalizeTrackColorSource = (value: unknown): TrackColorSource =>
  value === 'custom' ? 'custom' : 'preset';

export const normalizeAspectPreset = (v: unknown): AspectPreset =>
  v === '4:3' || v === '1:1' || v === '9:16' ? v : '16:9';

export const normalizeShortEdgeResolution = (v: unknown): ShortEdgeResolution =>
  v === 480 || v === 720 ? v : 1080;

export const normalizeExportFps = (v: unknown): ExportFps => (v === 30 ? 30 : 60);

export const normalizeExportBitrate = (v: unknown): 8 | 16 | 24 => {
  const value = asFiniteNumber(v);
  if (value === undefined) return DEFAULT_EXPORT_BITRATE_MBPS;
  if (value === 8 || value === 16 || value === 24) return value;
  if (value <= 12) return 8;
  if (value <= 20) return 16;
  return 24;
};

export const asMarkerShape = (v: unknown): MarkerShape | undefined => {
  if (v === 'rect' || v === 'diamond' || v === 'heart' || v === 'none' || v === 'emoji') {
    return normalizeMarkerShape(v);
  }
  return undefined;
};

export const asLineStyle = (v: unknown): NoteLineStyle | undefined => {
  if (v === 'dashed') return 'brush';
  return v === 'solid' || v === 'outline' || v === 'gradient' || v === 'brush' ? v : undefined;
};

export const asAnimationStyle = (v: unknown): NoteAnimationStyle | undefined =>
  v === 'sink' || v === 'stretch' ? v : undefined;

export const asAmbientDirection = (v: unknown): AmbientDirection | undefined =>
  v === 'top_down' || v === 'right_left' ? v : undefined;

export const asAmbientMode = (v: unknown): AmbientMode | undefined =>
  v === 'dust' || v === 'sparkles' || v === 'comets' ? v : undefined;

export const asCameraFisheyeMode = (v: unknown): CameraFisheyeMode | undefined =>
  v === 'fisheye' || v === 'barrel' ? v : undefined;

export const asTitlePosition = (v: unknown): TitlePosition | undefined =>
  v === 'top-left' || v === 'top-center' || v === 'top-right'
    || v === 'bottom-left' || v === 'bottom-center' || v === 'bottom-right'
    ? v
    : undefined;

export const asElementFontFamily = (v: unknown): ElementFontFamily | undefined =>
  isElementFontFamily(v) ? getElementFontName(v) : undefined;

export const asElementEntrance = (v: unknown): ElementEntrance | undefined =>
  v === 'none' || v === 'fade' || v === 'slide' || v === 'scale' ? v : undefined;

export const asScreenEntrance = (v: unknown): PreviewRenderOptions['screenEntrance'] =>
  v === 'none' || v === 'fade'
    ? v
    : v === 'wipe' || v === 'iris' || v === 'zoom' || v === 'flash' || v === 'pixel-sort'
      ? 'fade'
      : undefined;
