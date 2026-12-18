import { clamp } from '../../utils/number';
import {
  createDefaultPreviewOptions,
  SCROLL_SPEED_MAX,
  SCROLL_SPEED_MIN,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../config/defaults';
import type { MarkerShape, NoteLineStyle, PreviewRenderOptions } from '../engine/renderOptions';
import {
  asAmbientDirection,
  asAmbientMode,
  asAnimationStyle,
  asBoolean,
  asCameraFisheyeMode,
  asElementEntrance,
  asElementFontFamily,
  asFiniteNumber,
  asLineStyle,
  asMarkerShape,
  asScreenEntrance,
  asString,
  asTitlePosition,
  isObject,
  normalizeColor,
  normalizeMarkerEmoji,
  normalizeRippleStyle,
  normalizeTrackKey,
} from './settingNormalizers';

export type SanitizedRenderOptions = Omit<PreviewRenderOptions, 'backgroundImageBitmap'>;

const DEFAULT_OPTIONS = createDefaultPreviewOptions();

export const sanitizeOptions = (raw: unknown): SanitizedRenderOptions => {
  const src = isObject(raw) ? raw : {};
  const options: SanitizedRenderOptions = {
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

  if (Array.isArray(src.chordTrackIds)) {
    options.chordTrackIds = src.chordTrackIds
      .filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id >= 0)
      .slice(0, 32);
  }
  options.chordEnabled = bool('chordEnabled') ?? false;
  const titlePosition = asTitlePosition(src.titlePosition);
  if (titlePosition) options.titlePosition = titlePosition;
  const titleColor = num('titleColor');
  if (titleColor !== undefined) options.titleColor = normalizeColor(titleColor);
  const titleSize = num('titleSize');
  if (titleSize !== undefined) options.titleSize = clamp(titleSize, 16, 80);
  const titleText = str('titleText');
  if (titleText !== undefined) options.titleText = titleText.split(/\r?\n/).slice(0, 2).join('\n').slice(0, 200);
  options.titleEnabled = bool('titleEnabled') ?? false;
  const titleFontFamily = asElementFontFamily(src.titleFontFamily);
  if (titleFontFamily) options.titleFontFamily = titleFontFamily;
  const titleEntrance = asElementEntrance(src.titleEntrance);
  if (titleEntrance) options.titleEntrance = titleEntrance;

  const chordPosition = asTitlePosition(src.chordPosition);
  if (chordPosition) options.chordPosition = chordPosition;
  const chordColor = num('chordColor');
  if (chordColor !== undefined) options.chordColor = normalizeColor(chordColor);
  const chordSize = num('chordSize');
  if (chordSize !== undefined) options.chordSize = clamp(chordSize, 16, 80);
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
  if (src.markerEmoji !== undefined) options.markerEmoji = normalizeMarkerEmoji(src.markerEmoji);

  const perspectiveAmount = num('perspectiveAmount');
  if (perspectiveAmount !== undefined) options.perspectiveAmount = clamp(perspectiveAmount, 0, 1);
  const showPlayheadLine = bool('showPlayheadLine');
  if (showPlayheadLine !== undefined) options.showPlayheadLine = showPlayheadLine;
  const playheadColor = num('playheadColor');
  if (playheadColor !== undefined) options.playheadColor = normalizeColor(playheadColor);
  const noteRoundness = num('noteRoundness');
  if (noteRoundness !== undefined) options.noteRoundness = noteRoundness;
  if (src.noteRippleStyle !== undefined) options.noteRippleStyle = normalizeRippleStyle(src.noteRippleStyle);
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
  if (
    cameraReactionSourceTrack === null
    || (typeof cameraReactionSourceTrack === 'number' && Number.isInteger(cameraReactionSourceTrack) && cameraReactionSourceTrack >= 0)
  ) {
    options.cameraReactionSourceTrack = cameraReactionSourceTrack;
  }

  const colorGradeEnabled = bool('colorGradeEnabled');
  if (colorGradeEnabled !== undefined) options.colorGradeEnabled = colorGradeEnabled;
  const colorGradeBrightness = num('colorGradeBrightness');
  if (colorGradeBrightness !== undefined) options.colorGradeBrightness = clamp(colorGradeBrightness, 0, 2);
  const colorGradeSaturation = num('colorGradeSaturation');
  if (colorGradeSaturation !== undefined) options.colorGradeSaturation = clamp(colorGradeSaturation, 0, 2);

  // Reconcile screenEntrance and screenFadeEnabled bidirectionally when inconsistent
  const screenEntrance = asScreenEntrance(src.screenEntrance);
  const screenFadeEnabled = bool('screenFadeEnabled');
  if (screenFadeEnabled === true) {
    options.screenFadeEnabled = true;
    options.screenEntrance = screenEntrance && screenEntrance !== 'none' ? screenEntrance : 'fade';
  } else if (screenFadeEnabled === false) {
    options.screenFadeEnabled = false;
    options.screenEntrance = screenEntrance ?? 'none';
  } else if (screenEntrance && screenEntrance !== 'none') {
    options.screenEntrance = screenEntrance;
    options.screenFadeEnabled = true;
  } else {
    options.screenEntrance = 'none';
    options.screenFadeEnabled = false;
  }
  const screenFadeDuration = num('screenFadeDuration');
  if (screenFadeDuration !== undefined) options.screenFadeDuration = clamp(screenFadeDuration, 0, 2);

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
