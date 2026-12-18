import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PRESET_DEFS,
  PRESET_ORDER,
  PRESET_RESET_OPTIONS,
  TRACK_COLORS_UI,
  type SavedPresetKey,
  type PresetDef,
  type PresetKey,
  type PresetMenuKey,
} from '../app/presets';
import type { MarkerShape, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { PersistedSettingsV4, TrackColorSource, TrackSetting } from '../core/settings/settingsSchema';
import { migratePersistedSettings } from '../core/settings/migrateSettings';
import { readStorageJson, readStorageString, writeStorageJson, writeStorageString } from '../utils/storage';

type UsePresetManagerArgs = {
  defaultMarkerShape: MarkerShape;
  setDefaultMarkerShape: (shape: MarkerShape) => void;
  trackOrder: number[];
  customTrackColors: number[];
  applyPersistedSettings: (settings: PersistedSettingsV4) => void;
  setDefaultTrackColors: React.Dispatch<React.SetStateAction<number[]>>;
  setTrackColorSource: React.Dispatch<React.SetStateAction<TrackColorSource>>;
  setCustomTrackColors: React.Dispatch<React.SetStateAction<number[]>>;
  setTrackSettings: React.Dispatch<React.SetStateAction<Record<number, TrackSetting>>>;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  setStatusMessage: (message: string) => void;
  presetStatusLabel: (name: string) => string;
  uiLang: 'ja' | 'en';
};

export const usePresetManager = ({
  defaultMarkerShape,
  setDefaultMarkerShape,
  trackOrder,
  customTrackColors,
  applyPersistedSettings,
  setDefaultTrackColors,
  setTrackColorSource,
  setCustomTrackColors,
  setTrackSettings,
  setOptions,
  setStatusMessage,
  presetStatusLabel,
  uiLang,
}: UsePresetManagerArgs) => {
  const [savedCustomPresets, setSavedCustomPresets] = useState<SavedPresetEntry[]>(readSavedCustomPresets);
  const [activePreset, setActivePresetState] = useState<PresetMenuKey>(() => readActivePreset(savedCustomPresets));
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);

  const setActivePreset = useCallback((key: PresetMenuKey) => {
    setActivePresetState(key);
    writeStorageString(ACTIVE_PRESET_STORAGE_KEY, key);
  }, []);

  useEffect(() => {
    writeStorageJson(CUSTOM_PRESETS_STORAGE_KEY, savedCustomPresets);
  }, [savedCustomPresets]);

  const buildCustomPresetDefFromPersisted = useCallback((persisted: PersistedSettingsV4): PresetDef => {
    const settings = persisted.trackSettings ?? {};
    const orderedTrackIds = trackOrder.length > 0
      ? trackOrder
      : Object.keys(settings)
        .map(id => Number(id))
        .filter(id => Number.isFinite(id))
        .sort((a, b) => a - b);
    const palette = orderedTrackIds
      .map((id) => settings[id]?.color)
      .filter((color): color is number => typeof color === 'number');
    return {
      label: 'Custom',
      labelJa: 'Custom',
      options: { ...persisted.options },
      settings: persisted,
      palette: palette.length > 0 ? palette : undefined,
      markerShape: persisted.defaultMarkerShape ?? 'diamond',
      trackColorSource: persisted.trackColorSource,
      trackColorSet: persisted.trackColorSet,
    };
  }, [trackOrder]);

  const presetMenuKeys = useMemo<PresetMenuKey[]>(() => (
    [...PRESET_ORDER, ...savedCustomPresets.map(({ key }) => key)]
  ), [savedCustomPresets]);

  const getPresetDef = useCallback((key: PresetMenuKey): PresetDef => {
    if (key.startsWith('saved:')) {
      return savedCustomPresets.find(preset => preset.key === key)?.def ?? PRESET_DEFS.default;
    }
    return PRESET_DEFS[key as keyof typeof PRESET_DEFS];
  }, [savedCustomPresets]);

  const applyVisualPreset = useCallback((key: PresetMenuKey) => {
    const def = getPresetDef(key);
    const isBuiltInPreset = PRESET_ORDER.includes(key as PresetKey);
    const isSavedPreset = key.startsWith('saved:');
    setPresetMenuOpen(false);
    setActivePreset(key);
    if (isSavedPreset && def.settings) {
      applyPersistedSettings(def.settings);
      setStatusMessage(presetStatusLabel(uiLang === 'ja' ? def.labelJa : def.label));
      return;
    }
    const nextSource = isBuiltInPreset
      ? 'preset'
      : (def.trackColorSet?.length ? 'custom' : (def.trackColorSource ?? 'preset'));
    const palette = nextSource === 'custom'
      ? (def.trackColorSet?.length ? def.trackColorSet : customTrackColors)
      : (def.palette?.length ? def.palette : TRACK_COLORS_UI);
    const presetMarker = def.markerShape ?? defaultMarkerShape;
    const nextTrackColors: Record<number, number> = {};
    const nextTrackMarkers: Record<number, MarkerShape> = {};
    if (trackOrder.length > 0) {
      trackOrder.forEach((id, idx) => {
        nextTrackColors[id] = palette[idx % palette.length];
        nextTrackMarkers[id] = presetMarker;
      });
    }
    setTrackColorSource(nextSource);
    setDefaultTrackColors(palette);
    if (def.trackColorSet?.length) setCustomTrackColors(def.trackColorSet);
    setDefaultMarkerShape(presetMarker);
    setOptions(prev => ({
      ...prev,
      ...PRESET_RESET_OPTIONS,
      ...def.options,
      defaultMarkerShape: presetMarker,
      trackColors: trackOrder.length > 0
        ? { ...(prev.trackColors ?? {}), ...nextTrackColors }
        : {},
      trackMarkerShapes: trackOrder.length > 0
        ? { ...(prev.trackMarkerShapes ?? {}), ...nextTrackMarkers }
        : {},
    }));
    if (def.palette || def.trackColorSet || def.markerShape) {
      if (trackOrder.length > 0) {
        setTrackSettings(prev => {
          const next: Record<number, TrackSetting> = { ...prev };
          trackOrder.forEach((id, idx) => {
            next[id] = {
              ...prev[id],
              color: palette[idx % palette.length],
              markerShape: def.markerShape ?? (prev[id]?.markerShape ?? defaultMarkerShape),
            };
          });
          return next;
        });
      } else {
        // Clear leftover per-track colors from prior sessions when switching presets before MIDI load so the new palette applies cleanly
        setTrackSettings({});
      }
    }
    setStatusMessage(presetStatusLabel(uiLang === 'ja' ? def.labelJa : def.label));
  }, [
    defaultMarkerShape,
    applyPersistedSettings,
    customTrackColors,
    getPresetDef,
    presetStatusLabel,
    setDefaultMarkerShape,
    setDefaultTrackColors,
    setCustomTrackColors,
    setActivePreset,
    setOptions,
    setStatusMessage,
    setTrackColorSource,
    setTrackSettings,
    trackOrder,
    uiLang,
  ]);

  const addCustomPreset = useCallback((def: PresetDef) => {
    const key = `saved:${Date.now()}-${Math.random().toString(36).slice(2, 7)}` as SavedPresetKey;
    setSavedCustomPresets(prev => [...prev, { key, def }]);
    setActivePreset(key);
    setPresetMenuOpen(false);
  }, [setActivePreset]);

  const updateCustomPreset = useCallback((key: string, def: PresetDef) => {
    if (!key.startsWith('saved:')) return;
    setSavedCustomPresets(prev => prev.map(preset => (
      preset.key === key
        ? { key: preset.key, def: { ...def, label: preset.def.label, labelJa: preset.def.labelJa } }
        : preset
    )));
  }, []);

  const deleteCustomPreset = useCallback((key: string) => {
    if (!key.startsWith('saved:')) return;
    setSavedCustomPresets(prev => prev.filter(preset => preset.key !== key));
    if (activePreset === key) applyVisualPreset('default');
  }, [activePreset, applyVisualPreset]);

  return {
    activePreset,
    presetMenuOpen,
    setPresetMenuOpen,
    presetMenuKeys,
    getPresetDef,
    applyVisualPreset,
    buildCustomPresetDefFromPersisted,
    addCustomPreset,
    updateCustomPreset,
    deleteCustomPreset,
  };
};

type SavedPresetEntry = { key: SavedPresetKey; def: PresetDef };
const CUSTOM_PRESETS_STORAGE_KEY = 'vidi.custom-presets.v1';
const ACTIVE_PRESET_STORAGE_KEY = 'vidi.active-preset.v1';

const readActivePreset = (savedCustomPresets: SavedPresetEntry[]): PresetMenuKey => {
  const value = readStorageString(ACTIVE_PRESET_STORAGE_KEY);
  if (PRESET_ORDER.includes(value as PresetKey)) {
    return value as PresetMenuKey;
  }
  if (value?.startsWith('saved:') && savedCustomPresets.some(item => item.key === value)) {
    return value as PresetMenuKey;
  }
  return 'default';
};

const readSavedCustomPresets = (): SavedPresetEntry[] => {
  const parsed = readStorageJson(CUSTOM_PRESETS_STORAGE_KEY);
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((item) => {
    if (typeof item !== 'object' || item === null) return [];
    const raw = item as { key?: unknown; def?: unknown };
    if (typeof raw.key !== 'string' || !raw.key.startsWith('saved:')) return [];
    if (typeof raw.def !== 'object' || raw.def === null) return [];
    const rawDef = raw.def as { label?: unknown; settings?: unknown };
    if (typeof rawDef.label !== 'string') return [];
    const def = raw.def as PresetDef;
    if (rawDef.settings === undefined) {
      return [{ key: raw.key as SavedPresetKey, def }];
    }
    try {
      return [{
        key: raw.key as SavedPresetKey,
        def: { ...def, settings: migratePersistedSettings(rawDef.settings) },
      }];
    } catch {
      return [];
    }
  });
};
