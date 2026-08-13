import type { AmbientMode, CameraFisheyeMode, ElementEntrance, ElementFontFamily, MarkerShape, NoteLineStyle, NoteRippleStyle, PreviewRenderOptions, TitlePosition } from '../engine/renderOptions';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../config/defaults';
import type {
  AnyPersistedSettings,
  AspectPreset,
  ExportFormat,
  ExportFps,
  PersistedSettingsV4,
  SettingsTab,
  ShortEdgeResolution,
  TrackColorSource,
  TrackSetting,
} from './settingsSchema';
import { DEFAULT_TRACK_COLOR_SET, TRACK_COLOR_SET_SIZE } from '../../app/presets';
import { clamp } from '../../utils/number';
import { SCROLL_SPEED_MAX, SCROLL_SPEED_MIN } from '../../app/previewMath';
import { isElementFontFamily } from '../engine/elementFonts';

type BuildArgs = {
  options: PreviewRenderOptions;
  aspectPreset: AspectPreset;
  shortEdgeResolution: ShortEdgeResolution;
  defaultMarkerShape: MarkerShape;
  trackSettings: Record<number, TrackSetting>;
  scrollSlider: number;
  pitchSlider: number;
  volume: number;
  isMuted: boolean;
  repeatMode: boolean;
  activeSettingsTab: SettingsTab;
  exportBitrateMbps: number;
  exportFps: ExportFps;
  exportFormat: ExportFormat;
  trackColorSource: TrackColorSource;
  trackColorSet: number[];
};

const normalizeRoundness = (v: number | undefined) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  if (v > 1) return clamp(v / 12, 0, 1);
  return clamp(v, 0, 1);
};

const normalizeAmbientSize = (v: number | undefined) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1.5;
  if (v <= 1) return clamp(v * 3, 0.5, 3);
  return clamp(v, 0.5, 3);
};

const normalizeAmbientDrift = (v: number | undefined) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0.6;
  if (v <= 1) return clamp(v * 2, 0, 2);
  return clamp(v, 0, 2);
};

const normalizeRippleStyle = (v: unknown): NoteRippleStyle => {
  if (v === 'none' || v === 'ring' || v === 'spark' || v === 'flare') return v;
  if (v === 'square' || v === 'scatter') return 'spark';
  return 'ring';
};

const normalizeSettingsTab = (tab: string | undefined): SettingsTab => {
  if (tab === 'basic' || tab === 'track' || tab === 'tracks' || tab === 'global' || tab === 'style') return 'style';
  if (tab === 'marker' || tab === 'fx') return 'fx';
  if (tab === 'preset' || tab === 'io' || tab === 'project') return 'project';
  return 'style';
};

const normalizeMarkerShape = (shape: unknown): MarkerShape => {
  if (shape === 'diamond' || shape === 'heart' || shape === 'none' || shape === 'emoji') return shape;
  // Legacy value kept for compatibility, but retired from UI/rendering.
  return 'diamond';
};

const normalizeExportFormat = (value: unknown): ExportFormat => {
  if (value === 'webm') return 'webm';
  return 'mp4';
};
const normalizeTrackColorSource = (value: unknown): TrackColorSource => (
  value === 'custom' ? 'custom' : 'preset'
);
const normalizeTrackColorSet = (value: unknown) => {
  const colors = (Array.isArray(value) ? value : [])
    .filter((color): color is number => typeof color === 'number' && Number.isInteger(color) && color >= 0 && color <= 0xffffff)
    .slice(0, TRACK_COLOR_SET_SIZE);
  return DEFAULT_TRACK_COLOR_SET.map((fallback, index) => colors[index] ?? fallback);
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const normalizeTrackKey = (key: string) => {
  const num = Number(key);
  return Number.isInteger(num) && num >= 0 ? num : null;
};

const DEFAULT_OPTIONS: Pick<PreviewRenderOptions, 'width' | 'height' | 'fps' | 'backgroundColor' | 'scrollSpeed' | 'noteReactionPosition' | 'introDelay' | 'chordTrackIds' | 'titlePosition' | 'titleColor' | 'titleSize' | 'titleText' | 'titleFontFamily' | 'titleEntrance' | 'chordPosition' | 'chordColor' | 'chordSize' | 'chordFontFamily' | 'noteThickness' | 'noteAdvancedEnabled' | 'noteAnimationAmount' | 'vibratoDepth' | 'pitchBendDepth' | 'colorGradeEnabled' | 'colorGradeBrightness' | 'colorGradeSaturation' | 'rgbSplitEnabled' | 'rgbSplitX' | 'rgbSplitY' | 'screenEntrance' | 'screenFadeEnabled' | 'ambientMode' | 'ambientSparklesEnabled' | 'ambientSparkleAmount' | 'ambientSparkleOpacity' | 'ambientSparkleTwinkle' | 'ambientCometsEnabled' | 'cameraFisheyeMode'> = {
  width: WORLD_WIDTH,
  height: WORLD_HEIGHT,
  fps: 60,
  backgroundColor: 0x0c111d,
  scrollSpeed: 1,
  noteReactionPosition: 0.5,
  introDelay: 0,
  chordTrackIds: [],
  titlePosition: 'top-center',
  titleColor: 0xffffff,
  titleSize: 50,
  titleText: '',
  titleFontFamily: 'clean',
  titleEntrance: 'fade',
  chordPosition: 'bottom-center',
  chordColor: 0x67e8f9,
  chordSize: 50,
  chordFontFamily: 'mono',
  noteThickness: 1,
  noteAdvancedEnabled: false,
  noteAnimationAmount: 1,
  vibratoDepth: 1,
  pitchBendDepth: 1,
  colorGradeEnabled: false,
  colorGradeBrightness: 1,
  colorGradeSaturation: 1,
  rgbSplitEnabled: false,
  rgbSplitX: 0.35,
  rgbSplitY: 0,
  screenEntrance: 'none',
  screenFadeEnabled: false,
  ambientMode: 'dust',
  ambientSparklesEnabled: false,
  ambientSparkleAmount: 36,
  ambientSparkleOpacity: 0.5,
  ambientSparkleTwinkle: 1,
  ambientCometsEnabled: false,
  cameraFisheyeMode: 'fisheye',
};

const asFiniteNumber = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const normalizeColor = (v: unknown, fallback?: number) => {
  const value = asFiniteNumber(v);
  return value === undefined ? fallback : clamp(Math.trunc(value), 0, 0xffffff);
};
const normalizeAspectPreset = (v: unknown): AspectPreset => (
  v === '4:3' || v === '1:1' || v === '9:16' ? v : '16:9'
);
const normalizeShortEdgeResolution = (v: unknown): ShortEdgeResolution => (
  v === 480 || v === 720 ? v : 1080
);
const normalizeExportFps = (v: unknown): ExportFps => (v === 30 ? 30 : 60);
const normalizeExportBitrate = (v: unknown): 8 | 16 | 24 => {
  const value = asFiniteNumber(v);
  if (value === 8 || value === 16 || value === 24) return value;
  if (value !== undefined && value <= 12) return 8;
  if (value !== undefined && value <= 20) return 16;
  return 24;
};
const asBoolean = (v: unknown) => (typeof v === 'boolean' ? v : undefined);
const asString = (v: unknown) => (typeof v === 'string' ? v : undefined);
const asMarkerShape = (v: unknown): MarkerShape | undefined => {
  if (v === 'rect' || v === 'diamond' || v === 'heart' || v === 'none' || v === 'emoji') return normalizeMarkerShape(v);
  return undefined;
};
const asLineStyle = (v: unknown): NoteLineStyle | undefined => {
  if (v === 'dashed') return 'brush';
  return v === 'solid' || v === 'outline' || v === 'gradient' || v === 'brush' ? v : undefined;
};
const asAnimationStyle = (v: unknown) => (v === 'sink' || v === 'stretch' ? v : undefined);
const asAmbientDirection = (v: unknown) => (v === 'top_down' || v === 'right_left' ? v : undefined);
const asAmbientMode = (v: unknown): AmbientMode | undefined => (
  v === 'dust' || v === 'sparkles' || v === 'comets' ? v : undefined
);
const asCameraFisheyeMode = (v: unknown): CameraFisheyeMode | undefined => (
  v === 'fisheye' || v === 'barrel' ? v : undefined
);
const asTitlePosition = (v: unknown): TitlePosition | undefined => (
  v === 'top-left' || v === 'top-center' || v === 'top-right'
  || v === 'bottom-left' || v === 'bottom-center' || v === 'bottom-right'
    ? v
    : undefined
);
const asElementFontFamily = (v: unknown): ElementFontFamily | undefined => (
  isElementFontFamily(v) ? v : undefined
);
const asElementEntrance = (v: unknown): ElementEntrance | undefined => (
  v === 'none' || v === 'fade' || v === 'slide' || v === 'scale' ? v : undefined
);
const asScreenEntrance = (v: unknown): PreviewRenderOptions['screenEntrance'] => (
  v === 'none' || v === 'fade' || v === 'wipe' || v === 'iris'
    ? v
    : v === 'zoom' ? 'iris'
    : v === 'flash' ? 'wipe' : undefined
);

const sanitizeOptions = (raw: unknown): Omit<PreviewRenderOptions, 'backgroundImageBitmap'> => {
  const src = isObject(raw) ? raw : {};
  const options: Omit<PreviewRenderOptions, 'backgroundImageBitmap'> = {
    ...DEFAULT_OPTIONS,
  };
  const num = (k: string) => asFiniteNumber(src[k]);
  const bool = (k: string) => asBoolean(src[k]);
  const str = (k: string) => asString(src[k]);

  options.width = WORLD_WIDTH;
  options.height = WORLD_HEIGHT;
  options.fps = clamp(Math.trunc(num('fps') ?? options.fps), 1, 240);
  options.backgroundColor = normalizeColor(src.backgroundColor, options.backgroundColor) ?? options.backgroundColor;
  options.scrollSpeed = clamp(num('scrollSpeed') ?? options.scrollSpeed, SCROLL_SPEED_MIN, SCROLL_SPEED_MAX);
  options.noteReactionPosition = clamp(num('noteReactionPosition') ?? options.noteReactionPosition ?? 0.5, 0, 1);
  options.introDelay = clamp(num('introDelay') ?? options.introDelay, -2, 2);
  const chordTrackIds = src.chordTrackIds;
  if (Array.isArray(chordTrackIds)) {
    options.chordTrackIds = chordTrackIds
      .filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 0)
      .slice(0, 32);
  }
  const titlePosition = asTitlePosition(src.titlePosition);
  if (titlePosition) options.titlePosition = titlePosition;
  const titleColor = num('titleColor');
  if (titleColor !== undefined) options.titleColor = normalizeColor(titleColor);
  const titleSize = num('titleSize');
  if (titleSize !== undefined) options.titleSize = clamp(titleSize, 20, 80);
  const titleText = str('titleText');
  if (titleText !== undefined) options.titleText = titleText.split(/\r?\n/).slice(0, 2).join('\n').slice(0, 200);
  const titleFontFamily = asElementFontFamily(src.titleFontFamily);
  if (titleFontFamily) options.titleFontFamily = titleFontFamily;
  const titleEntrance = asElementEntrance(src.titleEntrance);
  if (titleEntrance) options.titleEntrance = titleEntrance;
  const chordPosition = asTitlePosition(src.chordPosition);
  if (chordPosition) options.chordPosition = chordPosition;
  const chordColor = num('chordColor');
  if (chordColor !== undefined) options.chordColor = normalizeColor(chordColor);
  const chordSize = num('chordSize');
  if (chordSize !== undefined) options.chordSize = clamp(chordSize, 20, 80);
  const chordFontFamily = asElementFontFamily(src.chordFontFamily);
  if (chordFontFamily) options.chordFontFamily = chordFontFamily;

  const backgroundImageOpacity = num('backgroundImageOpacity');
  if (backgroundImageOpacity !== undefined) options.backgroundImageOpacity = clamp(backgroundImageOpacity, 0, 1);
  const backgroundFrameAspect = num('backgroundFrameAspect');
  if (backgroundFrameAspect !== undefined) options.backgroundFrameAspect = clamp(backgroundFrameAspect, 0.1, 10);
  const noteHeight = num('noteHeight');
  if (noteHeight !== undefined) options.noteHeight = clamp(noteHeight, 0.1, 100);
  const noteThickness = num('noteThickness');
  if (noteThickness !== undefined) options.noteThickness = clamp(noteThickness, 0.25, 3);
  const noteAdvancedEnabled = bool('noteAdvancedEnabled');
  if (noteAdvancedEnabled !== undefined) options.noteAdvancedEnabled = noteAdvancedEnabled;
  const pitchMin = num('pitchMin');
  if (pitchMin !== undefined) options.pitchMin = clamp(Math.trunc(pitchMin), 0, 127);
  const pitchMax = num('pitchMax');
  if (pitchMax !== undefined) options.pitchMax = clamp(Math.trunc(pitchMax), 0, 127);
  if (options.pitchMin !== undefined && options.pitchMax !== undefined && options.pitchMin > options.pitchMax) {
    [options.pitchMin, options.pitchMax] = [options.pitchMax, options.pitchMin];
  }

  const markerShape = asMarkerShape(src.markerShape);
  if (markerShape) options.markerShape = markerShape;
  const defaultMarkerShape = asMarkerShape(src.defaultMarkerShape);
  if (defaultMarkerShape) options.defaultMarkerShape = defaultMarkerShape;
  const markerEmoji = str('markerEmoji');
  if (markerEmoji !== undefined) options.markerEmoji = markerEmoji;

  const perspectiveAmount = num('perspectiveAmount');
  if (perspectiveAmount !== undefined) options.perspectiveAmount = clamp(perspectiveAmount, 0, 1);
  const showPlayheadLine = bool('showPlayheadLine');
  if (showPlayheadLine !== undefined) options.showPlayheadLine = showPlayheadLine;
  const playheadColor = num('playheadColor');
  if (playheadColor !== undefined) options.playheadColor = normalizeColor(playheadColor);
  const noteRoundness = num('noteRoundness');
  if (noteRoundness !== undefined) options.noteRoundness = noteRoundness;
  const noteRippleStyle = src.noteRippleStyle;
  if (noteRippleStyle !== undefined) options.noteRippleStyle = normalizeRippleStyle(noteRippleStyle);
  const noteLineStyle = asLineStyle(src.noteLineStyle);
  if (noteLineStyle) options.noteLineStyle = noteLineStyle;
  const noteAnimationStyle = asAnimationStyle(src.noteAnimationStyle);
  if (noteAnimationStyle) options.noteAnimationStyle = noteAnimationStyle;
  const noteAnimationAmount = num('noteAnimationAmount');
  if (noteAnimationAmount !== undefined) options.noteAnimationAmount = clamp(noteAnimationAmount, 0, 2);
  const vibratoDepth = num('vibratoDepth');
  if (vibratoDepth !== undefined) options.vibratoDepth = clamp(vibratoDepth, 0, 2);
  const pitchBendDepth = num('pitchBendDepth');
  if (pitchBendDepth !== undefined) options.pitchBendDepth = clamp(pitchBendDepth, 0, 2);

  const ambientEnabled = bool('ambientEnabled');
  if (ambientEnabled !== undefined) options.ambientEnabled = ambientEnabled;
  const ambientMode = asAmbientMode(src.ambientMode);
  if (ambientMode) options.ambientMode = ambientMode;
  const ambientDirection = asAmbientDirection(src.ambientDirection);
  if (ambientDirection) options.ambientDirection = ambientDirection;
  const ambientParticleAmount = num('ambientParticleAmount');
  if (ambientParticleAmount !== undefined) options.ambientParticleAmount = clamp(Math.trunc(ambientParticleAmount), 0, 500);
  const ambientParticleSize = num('ambientParticleSize');
  if (ambientParticleSize !== undefined) options.ambientParticleSize = ambientParticleSize;
  const ambientDriftSpeed = num('ambientDriftSpeed');
  if (ambientDriftSpeed !== undefined) options.ambientDriftSpeed = ambientDriftSpeed;
  const ambientOpacity = num('ambientOpacity');
  if (ambientOpacity !== undefined) options.ambientOpacity = clamp(ambientOpacity, 0, 1);
  const ambientParticleColor = num('ambientParticleColor');
  if (ambientParticleColor !== undefined) options.ambientParticleColor = normalizeColor(ambientParticleColor);
  const ambientSparklesEnabled = bool('ambientSparklesEnabled');
  const legacyAmbientFirefliesEnabled = bool('ambientFirefliesEnabled');
  if (ambientSparklesEnabled !== undefined || legacyAmbientFirefliesEnabled !== undefined) {
    options.ambientSparklesEnabled = ambientSparklesEnabled ?? legacyAmbientFirefliesEnabled;
  }
  const ambientCometsEnabled = bool('ambientCometsEnabled');
  if (ambientCometsEnabled !== undefined) options.ambientCometsEnabled = ambientCometsEnabled;
  const legacySparklesEnabled = options.ambientSparklesEnabled === true;
  const legacyCometsEnabled = ambientCometsEnabled === true;
  if (!ambientMode && (legacySparklesEnabled || legacyCometsEnabled || ambientEnabled === true)) {
    options.ambientMode = legacySparklesEnabled ? 'sparkles' : legacyCometsEnabled ? 'comets' : 'dust';
    options.ambientEnabled = true;
  }
  const ambientSparkleAmount = num('ambientSparkleAmount') ?? num('ambientStarAmount');
  if (ambientSparkleAmount !== undefined) {
    options.ambientSparkleAmount = clamp(Math.trunc(ambientSparkleAmount), 0, 200);
    if (ambientParticleAmount === undefined) options.ambientParticleAmount = clamp(Math.trunc(ambientSparkleAmount), 0, 500);
  }
  const ambientSparkleOpacity = num('ambientSparkleOpacity') ?? num('ambientStarOpacity');
  if (ambientSparkleOpacity !== undefined) {
    options.ambientSparkleOpacity = clamp(ambientSparkleOpacity, 0, 1);
    if (ambientOpacity === undefined) options.ambientOpacity = clamp(ambientSparkleOpacity, 0, 1);
  }
  const ambientSparkleTwinkle = num('ambientSparkleTwinkle') ?? num('ambientStarTwinkle');
  if (ambientSparkleTwinkle !== undefined) options.ambientSparkleTwinkle = clamp(ambientSparkleTwinkle, 0, 1);

  const bloomEnabled = bool('bloomEnabled');
  if (bloomEnabled !== undefined) options.bloomEnabled = bloomEnabled;
  const bloomIntensity = num('bloomIntensity');
  if (bloomIntensity !== undefined) options.bloomIntensity = clamp(bloomIntensity, 0, 1);
  const bloomRadius = num('bloomRadius');
  if (bloomRadius !== undefined) options.bloomRadius = clamp(bloomRadius, 0, 50);
  const offsetTime = num('offsetTime');
  if (offsetTime !== undefined) options.offsetTime = clamp(offsetTime, -2, 2);

  const cameraReactionEnabled = bool('cameraReactionEnabled');
  if (cameraReactionEnabled !== undefined) options.cameraReactionEnabled = cameraReactionEnabled;
  const cameraReactionPunch = num('cameraReactionPunch');
  if (cameraReactionPunch !== undefined) options.cameraReactionPunch = clamp(cameraReactionPunch, 0, 1);
  const cameraReactionShake = num('cameraReactionShake');
  if (cameraReactionShake !== undefined) options.cameraReactionShake = clamp(cameraReactionShake, 0, 1);
  const cameraFisheyeEnabled = bool('cameraFisheyeEnabled');
  if (cameraFisheyeEnabled !== undefined) options.cameraFisheyeEnabled = cameraFisheyeEnabled;
  const cameraFisheyeMode = asCameraFisheyeMode(src.cameraFisheyeMode);
  if (cameraFisheyeMode) options.cameraFisheyeMode = cameraFisheyeMode;
  const cameraFisheyeStrength = num('cameraFisheyeStrength');
  if (cameraFisheyeStrength !== undefined) options.cameraFisheyeStrength = clamp(cameraFisheyeStrength, 0, 1);
  const cameraReactionSourceTrack = src.cameraReactionSourceTrack;
  if (cameraReactionSourceTrack === null || (typeof cameraReactionSourceTrack === 'number' && Number.isInteger(cameraReactionSourceTrack) && cameraReactionSourceTrack >= 0)) {
    options.cameraReactionSourceTrack = cameraReactionSourceTrack;
  }

  const colorGradeEnabled = bool('colorGradeEnabled');
  if (colorGradeEnabled !== undefined) options.colorGradeEnabled = colorGradeEnabled;
  const colorGradeBrightness = num('colorGradeBrightness');
  if (colorGradeBrightness !== undefined) options.colorGradeBrightness = clamp(colorGradeBrightness, 0, 2);
  const colorGradeSaturation = num('colorGradeSaturation');
  if (colorGradeSaturation !== undefined) options.colorGradeSaturation = clamp(colorGradeSaturation, 0, 2);
  const rgbSplitEnabled = bool('rgbSplitEnabled');
  if (rgbSplitEnabled !== undefined) options.rgbSplitEnabled = rgbSplitEnabled;
  const rgbSplitX = num('rgbSplitX');
  const legacyRgbSplitAmount = num('rgbSplitAmount');
  if (rgbSplitX !== undefined || legacyRgbSplitAmount !== undefined) options.rgbSplitX = clamp(rgbSplitX ?? legacyRgbSplitAmount ?? 0.35, 0, 1);
  const rgbSplitY = num('rgbSplitY');
  if (rgbSplitY !== undefined) options.rgbSplitY = clamp(rgbSplitY, -1, 1);
  const screenEntrance = asScreenEntrance(src.screenEntrance);
  if (screenEntrance) options.screenEntrance = screenEntrance;
  const screenFadeEnabled = bool('screenFadeEnabled');
  if (!screenEntrance && screenFadeEnabled) options.screenEntrance = 'fade';
  if (screenFadeEnabled !== undefined) options.screenFadeEnabled = screenFadeEnabled;

  if (isObject(src.trackColors)) {
    const next: Record<number, number> = {};
    for (const [k, v] of Object.entries(src.trackColors)) {
      const key = normalizeTrackKey(k);
      if (key === null) continue;
      const color = normalizeColor(v);
      if (color !== undefined) next[key] = color;
    }
    options.trackColors = next;
  }
  if (isObject(src.trackMarkerShapes)) {
    const next: Record<number, MarkerShape> = {};
    for (const [k, v] of Object.entries(src.trackMarkerShapes)) {
      const key = normalizeTrackKey(k);
      if (key === null) continue;
      const shape = asMarkerShape(v);
      if (shape) next[key] = shape;
    }
    options.trackMarkerShapes = next;
  }
  if (isObject(src.trackLineStyles)) {
    const next: Record<number, NoteLineStyle> = {};
    for (const [k, v] of Object.entries(src.trackLineStyles)) {
      const key = normalizeTrackKey(k);
      if (key === null) continue;
      const style = asLineStyle(v);
      if (style) next[key] = style;
    }
    options.trackLineStyles = next;
  }
  if (isObject(src.trackOrder)) {
    const next: Record<number, number> = {};
    for (const [k, v] of Object.entries(src.trackOrder)) {
      const key = normalizeTrackKey(k);
      if (key === null) continue;
      if (typeof v === 'number' && Number.isInteger(v) && v >= 0) next[key] = v;
    }
    options.trackOrder = next;
  }
  if (isObject(src.mutedTracks)) {
    const next: Record<number, boolean> = {};
    for (const [k, v] of Object.entries(src.mutedTracks)) {
      const key = normalizeTrackKey(k);
      if (key === null) continue;
      if (typeof v === 'boolean') next[key] = v;
    }
    options.mutedTracks = next;
  }
  return options;
};

const buildTrackSettings = (
  options: Partial<Omit<PreviewRenderOptions, 'backgroundImageBitmap'>> | undefined,
  trackSettings: unknown
) => {
  const next: Record<number, TrackSetting> = {};
  if (isObject(trackSettings)) {
    for (const [rawKey, value] of Object.entries(trackSettings)) {
      const key = normalizeTrackKey(rawKey);
      if (key === null || !isObject(value)) continue;
      const slot: TrackSetting = {};
      const color = normalizeColor(value.color);
      if (color !== undefined) slot.color = color;
      const markerShape = asMarkerShape(value.markerShape);
      if (markerShape) slot.markerShape = markerShape;
      const lineStyle = asLineStyle(value.lineStyle);
      if (lineStyle) slot.lineStyle = lineStyle;
      next[key] = slot;
    }
  }
  const colors = options?.trackColors ?? {};
  const markers = options?.trackMarkerShapes ?? {};
  const lines = options?.trackLineStyles ?? {};

  const apply = (source: Record<number, unknown> | undefined, assign: (slot: TrackSetting, value: unknown) => void) => {
    if (!source) return;
    for (const [rawKey, value] of Object.entries(source)) {
      const key = normalizeTrackKey(rawKey);
      if (key === null) continue;
      const slot = next[key] ?? {};
      assign(slot, value);
      next[key] = slot;
    }
  };

  apply(colors, (slot, value) => {
    if (typeof value === 'number' && Number.isFinite(value)) slot.color = value;
  });
  apply(markers, (slot, value) => {
    if (value === 'rect' || value === 'diamond' || value === 'heart' || value === 'none' || value === 'emoji') {
      slot.markerShape = normalizeMarkerShape(value);
    }
  });
  apply(lines, (slot, value) => {
    const lineStyle = asLineStyle(value);
    if (lineStyle) slot.lineStyle = lineStyle;
  });
  return next;
};

export const sanitizePersistedSettingsV4 = (input: PersistedSettingsV4): PersistedSettingsV4 => {
  const raw = input as unknown as Record<string, unknown>;
  const options = sanitizeOptions(raw.options);
  options.noteRoundness = normalizeRoundness(options.noteRoundness);
  options.noteRippleStyle = normalizeRippleStyle(options.noteRippleStyle);
  options.ambientParticleSize = normalizeAmbientSize(options.ambientParticleSize);
  options.ambientDriftSpeed = normalizeAmbientDrift(options.ambientDriftSpeed);
  return {
    version: 4,
    aspectPreset: normalizeAspectPreset(raw.aspectPreset),
    shortEdgeResolution: normalizeShortEdgeResolution(raw.shortEdgeResolution),
    defaultMarkerShape: normalizeMarkerShape(raw.defaultMarkerShape),
    trackSettings: buildTrackSettings(options, raw.trackSettings),
    scrollSlider: clamp(asFiniteNumber(raw.scrollSlider) ?? 0, -1, 1),
    pitchSlider: clamp(asFiniteNumber(raw.pitchSlider) ?? 0.5, 0, 1),
    volume: clamp(asFiniteNumber(raw.volume) ?? 1, 0, 1),
    isMuted: raw.isMuted === true,
    repeatMode: raw.repeatMode === true,
    activeSettingsTab: normalizeSettingsTab(asString(raw.activeSettingsTab)),
    exportBitrateMbps: normalizeExportBitrate(raw.exportBitrateMbps),
    exportFps: normalizeExportFps(raw.exportFps),
    exportFormat: normalizeExportFormat(raw.exportFormat),
    trackColorSource: normalizeTrackColorSource(raw.trackColorSource),
    trackColorSet: normalizeTrackColorSet(raw.trackColorSet),
    options,
  };
};

export const migratePersistedSettings = (input: unknown): PersistedSettingsV4 => {
  if (!isObject(input)) throw new Error('Invalid settings payload');
  const parsed = input as AnyPersistedSettings;
  if (parsed.version === 4 && parsed.options) {
    return sanitizePersistedSettingsV4(parsed as PersistedSettingsV4);
  }
  if (!parsed.options || !isObject(parsed.options)) throw new Error('Settings payload is missing options');
  const defaultMarkerShape = parsed.defaultMarkerShape ?? parsed.markerShape ?? 'diamond';
  const migrated: PersistedSettingsV4 = {
    version: 4,
    options: sanitizeOptions(parsed.options),
    aspectPreset: parsed.aspectPreset,
    shortEdgeResolution: parsed.shortEdgeResolution,
    defaultMarkerShape,
    trackSettings: buildTrackSettings(parsed.options, parsed.trackSettings),
    scrollSlider: typeof parsed.scrollSlider === 'number' ? parsed.scrollSlider : 0,
    pitchSlider: typeof parsed.pitchSlider === 'number' ? parsed.pitchSlider : 0.5,
    volume: typeof parsed.volume === 'number' ? parsed.volume : 1.0,
    isMuted: !!parsed.isMuted,
    repeatMode: !!parsed.repeatMode,
    activeSettingsTab: normalizeSettingsTab(parsed.activeSettingsTab),
    exportBitrateMbps: parsed.exportBitrateMbps,
    exportFps: parsed.exportFps,
    exportFormat: normalizeExportFormat(parsed.exportFormat),
    trackColorSource: parsed.trackColorSource,
    trackColorSet: parsed.trackColorSet,
  };
  return sanitizePersistedSettingsV4(migrated);
};

export const buildPersistedSettingsV4 = (args: BuildArgs): PersistedSettingsV4 => {
  const options = { ...args.options };
  delete options.backgroundImageBitmap;
  return sanitizePersistedSettingsV4({
    version: 4,
    options,
    aspectPreset: args.aspectPreset,
    shortEdgeResolution: args.shortEdgeResolution,
    defaultMarkerShape: args.defaultMarkerShape,
    trackSettings: args.trackSettings,
    scrollSlider: args.scrollSlider,
    pitchSlider: args.pitchSlider,
    volume: args.volume,
    isMuted: args.isMuted,
    repeatMode: args.repeatMode,
    activeSettingsTab: args.activeSettingsTab,
    exportBitrateMbps: args.exportBitrateMbps,
    exportFps: args.exportFps,
    exportFormat: args.exportFormat,
    trackColorSource: args.trackColorSource,
    trackColorSet: args.trackColorSet,
  });
};
