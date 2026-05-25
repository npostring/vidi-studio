import { useCallback, type ChangeEvent } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { DEFAULT_VOLUME, MUTE_STORAGE_KEY, VOLUME_STORAGE_KEY } from '../app/appConstants';
import { EXPORT_BITRATE_PRESETS } from '../app/presets';
import { scrollSpeedFromSlider, sliderFromScrollSpeed } from '../app/previewMath';
import { PREVIEW_BASE_ASPECT, WORLD_HEIGHT, WORLD_WIDTH } from '../core/config/defaults';
import type { PresetDef, PresetMenuKey } from '../app/presets';
import { useAppPersistence } from './useAppPersistence';
import { buildPersistedSettingsV4, migratePersistedSettings } from '../core/settings/migrateSettings';
import type { MarkerShape, PreviewRenderOptions } from '../core/engine/renderOptions';
import {
  SETTINGS_STORAGE_KEY,
  type AspectPreset,
  type ExportFormat,
  type ExportFps,
  type PersistedSettingsV4,
  type SettingsTab,
  type ShortEdgeResolution,
  type TrackSetting,
} from '../core/settings/settingsSchema';

type StatusText = {
  statusSettingsExported: string;
  statusSettingsExportError: (message: string) => string;
  statusSettingsImported: (fileName: string) => string;
  statusSettingsImportError: (message: string) => string;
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
  setOptions: Dispatch<SetStateAction<PreviewRenderOptions>>;
  setDefaultMarkerShape: Dispatch<SetStateAction<MarkerShape>>;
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
  setStatusMessage: Dispatch<SetStateAction<string>>;
  setCustomPresetDef: Dispatch<SetStateAction<PresetDef | null>>;
  setActivePreset: Dispatch<SetStateAction<PresetMenuKey>>;
  setPresetMenuOpen: Dispatch<SetStateAction<boolean>>;
  reportError: (context: string, error: unknown) => void;
  buildCustomPresetDefFromPersisted: (persisted: PersistedSettingsV4) => PresetDef;
  clamp: (value: number, min: number, max: number) => number;
  text: StatusText;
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
  setOptions,
  setDefaultMarkerShape,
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
  setStatusMessage,
  setCustomPresetDef,
  setActivePreset,
  setPresetMenuOpen,
  reportError,
  buildCustomPresetDefFromPersisted,
  clamp,
  text,
}: UseSettingsPersistenceArgs) => {
  const applyPersistedSettings = useCallback((persisted: PersistedSettingsV4) => {
    const restoredOptions = { ...persisted.options };
    const restoredSpeed = typeof restoredOptions.scrollSpeed === 'number' ? restoredOptions.scrollSpeed : 1;
    const restoredSliderRaw = typeof persisted.scrollSlider === 'number'
      ? clamp(persisted.scrollSlider, -1, 1)
      : sliderFromScrollSpeed(restoredSpeed);
    const speedFromSlider = scrollSpeedFromSlider(restoredSliderRaw);
    const speedMismatch = Math.abs(speedFromSlider - restoredSpeed) > 0.2;
    const resolvedSlider = speedMismatch ? sliderFromScrollSpeed(restoredSpeed) : restoredSliderRaw;
    restoredOptions.scrollSpeed = scrollSpeedFromSlider(resolvedSlider);
    restoredOptions.width = WORLD_WIDTH;
    restoredOptions.height = WORLD_HEIGHT;
    restoredOptions.backgroundFrameAspect = PREVIEW_BASE_ASPECT;
    setOptions(prev => ({ ...prev, ...restoredOptions }));
    setDefaultMarkerShape(persisted.defaultMarkerShape ?? 'diamond');
    setTrackSettings(persisted.trackSettings ?? {});
    setScrollSlider(resolvedSlider);
    setPitchSlider(persisted.pitchSlider ?? 0.5);
    setVolume(persisted.volume ?? DEFAULT_VOLUME);
    setIsMuted(!!persisted.isMuted);
    setRepeatMode(!!persisted.repeatMode);
    setActiveSettingsTab(persisted.activeSettingsTab ?? 'style');
    setAspectPreset(persisted.aspectPreset ?? '16:9');
    setShortEdgeResolution(persisted.shortEdgeResolution ?? 1080);
    const persistedBitrate = persisted.exportBitrateMbps;
    const resolvedBitrate = EXPORT_BITRATE_PRESETS.includes((persistedBitrate ?? 24) as typeof EXPORT_BITRATE_PRESETS[number])
      ? (persistedBitrate ?? 24)
      : (persistedBitrate !== undefined && persistedBitrate <= 12 ? 8 : persistedBitrate !== undefined && persistedBitrate <= 20 ? 16 : 24);
    setExportBitrateMbps(resolvedBitrate);
    setExportFps(persisted.exportFps === 30 ? 30 : 60);
    setExportFormat(persisted.exportFormat === 'webm' ? 'webm' : 'mp4');
  }, [
    clamp,
    setActiveSettingsTab,
    setAspectPreset,
    setDefaultMarkerShape,
    setExportBitrateMbps,
    setExportFps,
    setExportFormat,
    setIsMuted,
    setOptions,
    setPitchSlider,
    setRepeatMode,
    setScrollSlider,
    setShortEdgeResolution,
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
  }), [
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
  ]);

  useAppPersistence({
    settingsStorageKey: SETTINGS_STORAGE_KEY,
    volumeStorageKey: VOLUME_STORAGE_KEY,
    muteStorageKey: MUTE_STORAGE_KEY,
    applyPersistedSettings,
    migratePersistedSettings,
    serializeCurrentSettings,
    volume,
    isMuted,
    setVolume,
    setIsMuted,
    clamp,
  });

  const exportSettingsJson = useCallback(() => {
    try {
      const blob = new Blob([JSON.stringify(serializeCurrentSettings(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `vidi-settings-${Date.now()}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setStatusMessage(text.statusSettingsExported);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatusMessage(text.statusSettingsExportError(message));
      reportError('Settings export', err);
    }
  }, [reportError, serializeCurrentSettings, setStatusMessage, text]);

  const importSettingsJson = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const jsonText = await file.text();
      const migrated = migratePersistedSettings(JSON.parse(jsonText));
      applyPersistedSettings(migrated);
      setCustomPresetDef(buildCustomPresetDefFromPersisted(migrated));
      setActivePreset('custom');
      setPresetMenuOpen(false);
      setStatusMessage(text.statusSettingsImported(file.name));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatusMessage(text.statusSettingsImportError(message));
      reportError('Settings import', err);
    } finally {
      e.target.value = '';
    }
  }, [
    applyPersistedSettings,
    buildCustomPresetDefFromPersisted,
    reportError,
    setActivePreset,
    setCustomPresetDef,
    setPresetMenuOpen,
    setStatusMessage,
    text,
  ]);

  return {
    exportSettingsJson,
    importSettingsJson,
    serializeCurrentSettings,
  };
};
