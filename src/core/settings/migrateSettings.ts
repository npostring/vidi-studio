import { clamp } from '../../utils/number';
import { normalizeTrackColorSet } from '../config/defaults';
import type { MarkerShape, PreviewRenderOptions } from '../engine/renderOptions';
import { sanitizeOptions } from './sanitizeRenderOptions';
import {
  asFiniteNumber,
  asString,
  clampAmbientDrift,
  clampAmbientSize,
  isObject,
  normalizeAspectPreset,
  normalizeExportBitrate,
  normalizeExportFormat,
  normalizeExportFps,
  normalizeLegacyAmbientDrift,
  normalizeLegacyAmbientSize,
  normalizeMarkerShape,
  normalizeRippleStyle,
  normalizeRoundness,
  normalizeSettingsTab,
  normalizeShortEdgeResolution,
  normalizeTrackColorSource,
} from './settingNormalizers';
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
import { buildAndSyncTrackSettings } from './trackSettingsSync';

export type BuildPersistedSettingsArgs = {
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
  audioFadeEnabled?: boolean;
  audioFadeDuration?: number;
};

export const sanitizePersistedSettingsV4 = (input: PersistedSettingsV4): PersistedSettingsV4 => {
  const raw = input as unknown as Record<string, unknown>;
  const options = sanitizeOptions(raw.options);
  const resolvedDefaultMarkerShape = normalizeMarkerShape(
    raw.defaultMarkerShape ?? (isObject(raw.options) ? raw.options.defaultMarkerShape : undefined),
  );
  options.defaultMarkerShape = resolvedDefaultMarkerShape;
  options.noteRoundness = normalizeRoundness(options.noteRoundness);
  options.noteRippleStyle = normalizeRippleStyle(options.noteRippleStyle);
  options.ambientParticleSize = clampAmbientSize(options.ambientParticleSize);
  options.ambientDriftSpeed = clampAmbientDrift(options.ambientDriftSpeed);
  const trackSettings = buildAndSyncTrackSettings(options, raw.trackSettings);

  return {
    version: 4,
    aspectPreset: normalizeAspectPreset(raw.aspectPreset),
    shortEdgeResolution: normalizeShortEdgeResolution(raw.shortEdgeResolution),
    defaultMarkerShape: resolvedDefaultMarkerShape,
    trackSettings,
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
    audioFadeEnabled: raw.audioFadeEnabled === true,
    audioFadeDuration: clamp(asFiniteNumber(raw.audioFadeDuration) ?? 1, 0, 2),
    options,
  };
};

export const migratePersistedSettings = (input: unknown): PersistedSettingsV4 => {
  if (!isObject(input)) throw new Error('Invalid settings payload');
  const parsed = input as AnyPersistedSettings;
  if (parsed.version === 4 && isObject(parsed.options)) {
    return sanitizePersistedSettingsV4(parsed as PersistedSettingsV4);
  }
  if (!parsed.options || !isObject(parsed.options)) {
    throw new Error('Settings payload is missing options');
  }

  const rawOptionsRecord = parsed.options as Record<string, unknown>;
  const rawLegacySize = asFiniteNumber(rawOptionsRecord.ambientParticleSize);
  const rawLegacyDrift = asFiniteNumber(rawOptionsRecord.ambientDriftSpeed);

  const defaultMarkerShape = normalizeMarkerShape(
    parsed.defaultMarkerShape ?? parsed.markerShape ?? rawOptionsRecord.defaultMarkerShape ?? rawOptionsRecord.markerShape,
  );
  const legacyOptions = sanitizeOptions(parsed.options);
  legacyOptions.defaultMarkerShape = defaultMarkerShape;

  // Convert normalized 0..1 values from legacy v3 payloads to the v4 scale once, only if explicitly saved
  // Check the raw payload so an omitted value does not double DEFAULT_OPTIONS (0.6 -> 1.2)
  if (rawLegacySize !== undefined) {
    legacyOptions.ambientParticleSize = normalizeLegacyAmbientSize(rawLegacySize);
  }
  if (rawLegacyDrift !== undefined) {
    legacyOptions.ambientDriftSpeed = normalizeLegacyAmbientDrift(rawLegacyDrift);
  }

  const migrated: PersistedSettingsV4 = {
    version: 4,
    options: legacyOptions,
    aspectPreset: parsed.aspectPreset,
    shortEdgeResolution: parsed.shortEdgeResolution,
    defaultMarkerShape,
    trackSettings: parsed.trackSettings ?? {},
    scrollSlider: typeof parsed.scrollSlider === 'number' ? parsed.scrollSlider : 0,
    pitchSlider: typeof parsed.pitchSlider === 'number' ? parsed.pitchSlider : 0.5,
    volume: typeof parsed.volume === 'number' ? parsed.volume : 1.0,
    isMuted: Boolean(parsed.isMuted),
    repeatMode: Boolean(parsed.repeatMode),
    activeSettingsTab: normalizeSettingsTab(parsed.activeSettingsTab),
    exportBitrateMbps: parsed.exportBitrateMbps,
    exportFps: parsed.exportFps,
    exportFormat: normalizeExportFormat(parsed.exportFormat),
    trackColorSource: parsed.trackColorSource,
    trackColorSet: parsed.trackColorSet,
    audioFadeEnabled: parsed.audioFadeEnabled,
    audioFadeDuration: parsed.audioFadeDuration,
  };
  return sanitizePersistedSettingsV4(migrated);
};

export const buildPersistedSettingsV4 = (args: BuildPersistedSettingsArgs): PersistedSettingsV4 => {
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
    audioFadeEnabled: args.audioFadeEnabled,
    audioFadeDuration: args.audioFadeDuration,
  });
};
