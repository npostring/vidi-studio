import type { MarkerShape, NoteLineStyle, PreviewRenderOptions } from '../engine/renderOptions';

export type SettingsTab = 'style' | 'fx' | 'project';
export type AspectPreset = '16:9' | '4:3' | '1:1' | '9:16';
export type ShortEdgeResolution = 480 | 720 | 1080;
export type ExportFps = 30 | 60;
export type ExportFormat = 'mp4' | 'webm';
export type TrackColorSource = 'preset' | 'custom';

export type TrackSetting = {
  color?: number;
  markerShape?: MarkerShape;
  lineStyle?: NoteLineStyle;
};

export type PersistedSettingsV4 = {
  version: 4;
  options: Omit<PreviewRenderOptions, 'backgroundImageBitmap'>;
  aspectPreset?: AspectPreset;
  shortEdgeResolution?: ShortEdgeResolution;
  defaultMarkerShape: MarkerShape;
  trackSettings: Record<number, TrackSetting>;
  scrollSlider: number;
  pitchSlider: number;
  volume: number;
  isMuted: boolean;
  repeatMode: boolean;
  activeSettingsTab: SettingsTab;
  exportBitrateMbps?: number;
  exportFps?: ExportFps;
  exportFormat?: ExportFormat;
  trackColorSource?: TrackColorSource;
  trackColorSet?: number[];
  audioFadeEnabled?: boolean;
  audioFadeDuration?: number;
};

export type LegacyPersistedSettings = {
  version?: number;
  options?: Partial<Omit<PreviewRenderOptions, 'backgroundImageBitmap'>>;
  aspectPreset?: AspectPreset;
  shortEdgeResolution?: ShortEdgeResolution;
  defaultMarkerShape?: MarkerShape;
  markerShape?: MarkerShape;
  trackSettings?: Record<number, TrackSetting>;
  scrollSlider?: number;
  pitchSlider?: number;
  volume?: number;
  isMuted?: boolean;
  repeatMode?: boolean;
  activeSettingsTab?: SettingsTab | string;
  exportBitrateMbps?: number;
  exportFps?: ExportFps;
  exportFormat?: ExportFormat;
  trackColorSource?: TrackColorSource;
  trackColorSet?: number[];
  audioFadeEnabled?: boolean;
  audioFadeDuration?: number;
};

export type AnyPersistedSettings = PersistedSettingsV4 | LegacyPersistedSettings;

export const SETTINGS_STORAGE_KEY = 'vidi.settings.v4';
