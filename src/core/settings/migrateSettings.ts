import type { MarkerShape, NoteRippleStyle, PreviewRenderOptions } from '../engine/renderOptions';
import type {
  AnyPersistedSettings,
  AspectPreset,
  ExportFps,
  PersistedSettingsV4,
  SettingsTab,
  ShortEdgeResolution,
  TrackSetting,
} from './settingsSchema';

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
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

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

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const normalizeTrackKey = (key: string) => {
  const num = Number.parseInt(key, 10);
  return Number.isFinite(num) ? num : null;
};

const buildTrackSettings = (
  options: Partial<Omit<PreviewRenderOptions, 'backgroundImageBitmap'>> | undefined,
  trackSettings: Record<number, TrackSetting> | undefined
) => {
  const next: Record<number, TrackSetting> = { ...(trackSettings ?? {}) };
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
    if (value === 'solid' || value === 'outline' || value === 'gradient' || value === 'dashed') slot.lineStyle = value;
  });
  return next;
};

export const sanitizePersistedSettingsV4 = (input: PersistedSettingsV4): PersistedSettingsV4 => {
  const options = { ...input.options };
  options.noteRoundness = normalizeRoundness(options.noteRoundness);
  options.noteRippleStyle = normalizeRippleStyle(options.noteRippleStyle);
  options.ambientParticleSize = normalizeAmbientSize(options.ambientParticleSize);
  options.ambientDriftSpeed = normalizeAmbientDrift(options.ambientDriftSpeed);
  return {
    ...input,
    defaultMarkerShape: normalizeMarkerShape(input.defaultMarkerShape),
    trackSettings: buildTrackSettings(options, input.trackSettings),
    activeSettingsTab: normalizeSettingsTab(input.activeSettingsTab),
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
    options: { ...parsed.options } as Omit<PreviewRenderOptions, 'backgroundImageBitmap'>,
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
  });
};
