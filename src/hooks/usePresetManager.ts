import { useCallback, useMemo, useState } from 'react';
import {
  PRESET_DEFS,
  PRESET_ORDER,
  PRESET_RESET_OPTIONS,
  type PresetDef,
  type PresetMenuKey,
} from '../app/presets';
import type { MarkerShape, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { PersistedSettingsV4, TrackSetting } from '../core/settings/settingsSchema';

type UsePresetManagerArgs = {
  defaultMarkerShape: MarkerShape;
  setDefaultMarkerShape: (shape: MarkerShape) => void;
  trackOrder: number[];
  getDefaultTrackColor: (trackId: number, fallbackVisualIndex?: number) => number;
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
  getDefaultTrackColor,
  setTrackSettings,
  setOptions,
  setStatusMessage,
  presetStatusLabel,
  uiLang,
}: UsePresetManagerArgs) => {
  const [activePreset, setActivePreset] = useState<PresetMenuKey>('default');
  const [customPresetDef, setCustomPresetDef] = useState<PresetDef | null>(null);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);

  const buildCustomPresetDefFromPersisted = useCallback((persisted: PersistedSettingsV4): PresetDef => {
    const settings = persisted.trackSettings ?? {};
    const orderedTrackIds = Object.keys(settings)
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
      palette: palette.length > 0 ? palette : undefined,
      markerShape: persisted.defaultMarkerShape ?? 'diamond',
    };
  }, []);

  const presetMenuKeys = useMemo<PresetMenuKey[]>(() => (
    customPresetDef ? [...PRESET_ORDER, 'custom'] : PRESET_ORDER
  ), [customPresetDef]);

  const getPresetDef = useCallback((key: PresetMenuKey): PresetDef => {
    if (key === 'custom') {
      return customPresetDef ?? {
        label: 'Custom',
        labelJa: 'Custom',
        options: {},
      };
    }
    return PRESET_DEFS[key];
  }, [customPresetDef]);

  const applyVisualPreset = useCallback((key: PresetMenuKey) => {
    const def = getPresetDef(key);
    const presetMarker = def.markerShape ?? defaultMarkerShape;
    const nextTrackColors: Record<number, number> = {};
    const nextTrackMarkers: Record<number, MarkerShape> = {};
    if (trackOrder.length > 0) {
      trackOrder.forEach((id, idx) => {
        nextTrackColors[id] = def.palette
          ? def.palette[idx % def.palette.length]
          : getDefaultTrackColor(id, idx);
        nextTrackMarkers[id] = presetMarker;
      });
    }
    setPresetMenuOpen(false);
    setActivePreset(key);
    setDefaultMarkerShape(presetMarker);
    setOptions(prev => ({
      ...prev,
      ...PRESET_RESET_OPTIONS,
      ...def.options,
      defaultMarkerShape: presetMarker,
      trackColors: {
        ...(prev.trackColors ?? {}),
        ...nextTrackColors,
      },
      trackMarkerShapes: {
        ...(prev.trackMarkerShapes ?? {}),
        ...nextTrackMarkers,
      },
    }));
    if ((def.palette || def.markerShape) && trackOrder.length > 0) {
      setTrackSettings(prev => {
        const next: Record<number, TrackSetting> = { ...prev };
        trackOrder.forEach((id, idx) => {
          next[id] = {
            color: def.palette
              ? def.palette[idx % def.palette.length]
              : (prev[id]?.color ?? getDefaultTrackColor(id, idx)),
            markerShape: def.markerShape ?? (prev[id]?.markerShape ?? defaultMarkerShape),
            lineStyle: prev[id]?.lineStyle,
          };
        });
        return next;
      });
    }
    setStatusMessage(presetStatusLabel(uiLang === 'ja' ? def.labelJa : def.label));
  }, [
    defaultMarkerShape,
    getDefaultTrackColor,
    getPresetDef,
    presetStatusLabel,
    setDefaultMarkerShape,
    setOptions,
    setStatusMessage,
    setTrackSettings,
    trackOrder,
    uiLang,
  ]);

  return {
    activePreset,
    setActivePreset,
    customPresetDef,
    setCustomPresetDef,
    presetMenuOpen,
    setPresetMenuOpen,
    presetMenuKeys,
    getPresetDef,
    applyVisualPreset,
    buildCustomPresetDefFromPersisted,
  };
};
