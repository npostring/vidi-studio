import { useCallback } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { createDefaultPreviewOptions, DEFAULT_VOLUME, MUTE_STORAGE_KEY, VOLUME_STORAGE_KEY } from '../app/appConstants';
import { DEFAULT_TRACK_COLOR_SET, EXPORT_BITRATE_PRESETS, PRESET_DEFS, PRESET_ORDER, TRACK_COLORS_UI, type PresetKey } from '../app/presets';
import { scrollSpeedFromSlider, sliderFromScrollSpeed } from '../app/previewMath';
import { PREVIEW_BASE_ASPECT, WORLD_HEIGHT, WORLD_WIDTH } from '../core/config/defaults';
import type { MarkerShape, PreviewRenderOptions } from '../core/engine/renderOptions';
import { buildPersistedSettingsV4, migratePersistedSettings } from '../core/settings/migrateSettings';
import {
  SETTINGS_STORAGE_KEY,
  type AspectPreset,
  type ExportFormat,
  type ExportFps,
  type PersistedSettingsV4,
  type SettingsTab,
  type ShortEdgeResolution,
  type TrackColorSource,
  type TrackSetting,
} from '../core/settings/settingsSchema';
import { clamp } from '../utils/number';
import { readStorageString, removeStorageKey } from '../utils/storage';
import { useAppPersistence } from './useAppPersistence';

const ACTIVE_PRESET_STORAGE_KEY = 'vidi.active-preset.v1';

const resolveSavedBuiltInPalette = (): number[] => {
  const activeKey = readStorageString(ACTIVE_PRESET_STORAGE_KEY);
  if (activeKey && PRESET_ORDER.includes(activeKey as PresetKey)) {
    return PRESET_DEFS[activeKey as PresetKey]?.palette ?? TRACK_COLORS_UI;
  }
  return TRACK_COLORS_UI;
};

type UseSettingsPersistenceArgs = {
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
  customTrackColors: number[];
  audioFadeEnabled?: boolean;
  audioFadeDuration?: number;
  setOptions: Dispatch<SetStateAction<PreviewRenderOptions>>;
  setDefaultMarkerShape: Dispatch<SetStateAction<MarkerShape>>;
  setDefaultTrackColors: Dispatch<SetStateAction<number[]>>;
  setTrackSettings: Dispatch<SetStateAction<Record<number, TrackSetting>>>;
  setScrollSlider: Dispatch<SetStateAction<number>>;
  setPitchSlider: Dispatch<SetStateAction<number>>;
  setVolume: Dispatch<SetStateAction<number>>;
  setIsMuted: Dispatch<SetStateAction<boolean>>;
  setRepeatMode: Dispatch<SetStateAction<boolean>>;
  setActiveSettingsTab: Dispatch<SetStateAction<SettingsTab>>;
  setAspectPreset: Dispatch<SetStateAction<AspectPreset>>;
  setShortEdgeResolution: Dispatch<SetStateAction<ShortEdgeResolution>>;
  setExportBitrateMbps: Dispatch<SetStateAction<number>>;
  setExportFps: Dispatch<SetStateAction<ExportFps>>;
  setExportFormat: Dispatch<SetStateAction<ExportFormat>>;
  setTrackColorSource: Dispatch<SetStateAction<TrackColorSource>>;
  setCustomTrackColors: Dispatch<SetStateAction<number[]>>;
  setAudioFadeEnabled?: Dispatch<SetStateAction<boolean>>;
  setAudioFadeDuration?: Dispatch<SetStateAction<number>>;
};

export const useSettingsPersistence = ({
  options,
  aspectPreset,
  shortEdgeResolution,
  defaultMarkerShape,
  trackSettings,
  scrollSlider,
  pitchSlider,
  volume,
  isMuted,
  repeatMode,
  activeSettingsTab,
  exportBitrateMbps,
  exportFps,
  exportFormat,
  trackColorSource,
  customTrackColors,
  audioFadeEnabled,
  audioFadeDuration,
  setOptions,
  setDefaultMarkerShape,
  setDefaultTrackColors,
  setTrackSettings,
  setScrollSlider,
  setPitchSlider,
  setVolume,
  setIsMuted,
  setRepeatMode,
  setActiveSettingsTab,
  setAspectPreset,
  setShortEdgeResolution,
  setExportBitrateMbps,
  setExportFps,
  setExportFormat,
  setTrackColorSource,
  setCustomTrackColors,
  setAudioFadeEnabled,
  setAudioFadeDuration,
}: UseSettingsPersistenceArgs) => {
  const applyPersistedSettings = useCallback((persisted: PersistedSettingsV4) => {
    const restoredOptions = { ...persisted.options };
    const restoredSpeed = typeof restoredOptions.scrollSpeed === 'number' ? restoredOptions.scrollSpeed : 1;
    const resolvedSlider = typeof persisted.scrollSlider === 'number' && Number.isFinite(persisted.scrollSlider)
      ? clamp(persisted.scrollSlider, -1, 1)
      : sliderFromScrollSpeed(restoredSpeed);
    restoredOptions.scrollSpeed = Number.isFinite(restoredSpeed) && restoredSpeed > 0
      ? restoredSpeed
      : scrollSpeedFromSlider(resolvedSlider);
    restoredOptions.width = WORLD_WIDTH;
    restoredOptions.height = WORLD_HEIGHT;
    restoredOptions.backgroundFrameAspect = PREVIEW_BASE_ASPECT;
    setOptions(prev => ({
      ...createDefaultPreviewOptions(),
      ...restoredOptions,
      backgroundImageBitmap: prev.backgroundImageBitmap,
    }));
    setDefaultMarkerShape(persisted.defaultMarkerShape ?? 'diamond');
    setTrackSettings(persisted.trackSettings ?? {});
    setScrollSlider(resolvedSlider);
    setPitchSlider(persisted.pitchSlider ?? 0.5);
    setVolume(persisted.volume ?? DEFAULT_VOLUME);
    setIsMuted(Boolean(persisted.isMuted));
    setRepeatMode(Boolean(persisted.repeatMode));
    setActiveSettingsTab(persisted.activeSettingsTab ?? 'style');
    setAspectPreset(persisted.aspectPreset ?? '16:9');
    setShortEdgeResolution(persisted.shortEdgeResolution ?? 1080);
    const persistedBitrate = persisted.exportBitrateMbps;
    const resolvedBitrate = EXPORT_BITRATE_PRESETS.includes((persistedBitrate ?? 24) as (typeof EXPORT_BITRATE_PRESETS)[number])
      ? (persistedBitrate ?? 24)
      : (persistedBitrate !== undefined && persistedBitrate <= 12 ? 8 : persistedBitrate !== undefined && persistedBitrate <= 20 ? 16 : 24);
    setExportBitrateMbps(resolvedBitrate);
    setExportFps(persisted.exportFps === 30 ? 30 : 60);
    setExportFormat(persisted.exportFormat === 'webm' ? 'webm' : 'mp4');
    if (setAudioFadeEnabled && typeof persisted.audioFadeEnabled === 'boolean') {
      setAudioFadeEnabled(persisted.audioFadeEnabled);
    }
    if (setAudioFadeDuration && typeof persisted.audioFadeDuration === 'number' && Number.isFinite(persisted.audioFadeDuration)) {
      setAudioFadeDuration(clamp(persisted.audioFadeDuration, 0, 2));
    }
    const nextTrackColorSource = persisted.trackColorSource ?? 'preset';
    setTrackColorSource(nextTrackColorSource);
    const restoredTrackColors = persisted.trackColorSet?.length ? persisted.trackColorSet : DEFAULT_TRACK_COLOR_SET;
    setCustomTrackColors(restoredTrackColors);
    if (nextTrackColorSource === 'custom') {
      setDefaultTrackColors(restoredTrackColors);
    } else {
      // Restore the corresponding built-in preset palette on reload as well (e.g. Ink Drop)
      setDefaultTrackColors(resolveSavedBuiltInPalette());
    }
  }, [
    setActiveSettingsTab,
    setAspectPreset,
    setAudioFadeDuration,
    setAudioFadeEnabled,
    setCustomTrackColors,
    setDefaultMarkerShape,
    setDefaultTrackColors,
    setExportBitrateMbps,
    setExportFormat,
    setExportFps,
    setIsMuted,
    setOptions,
    setPitchSlider,
    setRepeatMode,
    setScrollSlider,
    setShortEdgeResolution,
    setTrackColorSource,
    setTrackSettings,
    setVolume,
  ]);

  const serializeCurrentSettings = useCallback(() => buildPersistedSettingsV4({
    options,
    aspectPreset,
    shortEdgeResolution,
    defaultMarkerShape,
    trackSettings,
    scrollSlider,
    pitchSlider,
    volume,
    isMuted,
    repeatMode,
    activeSettingsTab,
    exportBitrateMbps,
    exportFps,
    exportFormat,
    trackColorSource,
    trackColorSet: customTrackColors,
    audioFadeEnabled,
    audioFadeDuration,
  }), [
    activeSettingsTab,
    aspectPreset,
    audioFadeDuration,
    audioFadeEnabled,
    customTrackColors,
    defaultMarkerShape,
    exportBitrateMbps,
    exportFormat,
    exportFps,
    isMuted,
    options,
    pitchSlider,
    repeatMode,
    scrollSlider,
    shortEdgeResolution,
    trackColorSource,
    trackSettings,
    volume,
  ]);

  const clearPersistedSettings = useCallback(() => {
    removeStorageKey(SETTINGS_STORAGE_KEY);
    removeStorageKey(VOLUME_STORAGE_KEY);
    removeStorageKey(MUTE_STORAGE_KEY);
  }, []);

  const { isHydrated: isSettingsHydrated, didRestoreSettings } = useAppPersistence({
    settingsStorageKey: SETTINGS_STORAGE_KEY,
    volumeStorageKey: VOLUME_STORAGE_KEY,
    muteStorageKey: MUTE_STORAGE_KEY,
    applyPersistedSettings,
    migratePersistedSettings,
    serializeCurrentSettings,
    setVolume,
    setIsMuted,
  });

  return {
    serializeCurrentSettings,
    applyPersistedSettings,
    clearPersistedSettings,
    isSettingsHydrated,
    didRestoreSettings,
  };
};
