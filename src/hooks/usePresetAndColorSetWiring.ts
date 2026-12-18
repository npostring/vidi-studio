import { useCallback, useEffect, useMemo, useRef } from 'react';
import { TRACK_COLORS_UI } from '../app/presets';
import type { UiLang } from '../app/uiText';
import type { useAppState } from './useAppState';
import { useColorSetManager } from './useColorSetManager';
import { usePresetManager } from './usePresetManager';
import { useSettingsPersistence } from './useSettingsPersistence';

type UsePresetAndColorSetWiringArgs = ReturnType<typeof useAppState> & {
  uiLang: UiLang;
  text: {
    statusPreset: (name: string) => string;
    statusColorSet: (name: string) => string;
    statusSavedSettingsCleared: string;
  };
};

export const usePresetAndColorSetWiring = ({
  uiLang,
  text,
  options,
  aspectPreset,
  shortEdgeResolution,
  defaultMarkerShape,
  trackSettings,
  trackOrder,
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
  setAllTrackColorPickerOpen,
  setStatusMessage,
}: UsePresetAndColorSetWiringArgs) => {
  const presetStatusLabel = useCallback((presetName: string) => text.statusPreset(presetName), [text]);

  const {
    serializeCurrentSettings,
    applyPersistedSettings,
    clearPersistedSettings,
    isSettingsHydrated,
    didRestoreSettings,
  } = useSettingsPersistence({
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
  });

  const {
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
  } = usePresetManager({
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
  });

  // Only update the custom preset when the visual settings signature actually changes after hydration,
  // avoiding accidental overwrites from volume/mute changes, tab switches, or empty initial state on reload
  const visualPresetSignature = useMemo(() => {
    const { backgroundImageBitmap: _ignoredBitmap, ...serializableOptions } = options;
    void _ignoredBitmap;
    return JSON.stringify({
      serializableOptions,
      aspectPreset,
      shortEdgeResolution,
      defaultMarkerShape,
      trackSettings,
      trackColorSource,
      customTrackColors,
      audioFadeEnabled,
      audioFadeDuration,
    });
  }, [
    aspectPreset, audioFadeDuration, audioFadeEnabled, customTrackColors,
    defaultMarkerShape, options, shortEdgeResolution, trackColorSource, trackSettings,
  ]);

  const hydratedSignatureRef = useRef<{ preset: string; sig: string } | null>(null);
  useEffect(() => {
    if (!isSettingsHydrated || !didRestoreSettings || !activePreset.startsWith('saved:')) {
      hydratedSignatureRef.current = null;
      return;
    }
    const prev = hydratedSignatureRef.current;
    if (!prev || prev.preset !== activePreset) {
      // On the first frame right after preset selection or reload restoration, only record the baseline without mutating saved data
      hydratedSignatureRef.current = { preset: activePreset, sig: visualPresetSignature };
      return;
    }
    if (prev.sig === visualPresetSignature) return;
    hydratedSignatureRef.current = { preset: activePreset, sig: visualPresetSignature };
    updateCustomPreset(activePreset, buildCustomPresetDefFromPersisted(serializeCurrentSettings()));
  }, [
    activePreset, buildCustomPresetDefFromPersisted, didRestoreSettings,
    isSettingsHydrated, serializeCurrentSettings, updateCustomPreset, visualPresetSignature,
  ]);

  const applyCustomTrackColors = useCallback((colors: number[]) => {
    if (colors.length === 0) return;
    setCustomTrackColors(colors);
    setTrackColorSource('custom');
    setDefaultTrackColors(colors);
    setTrackSettings(prev => {
      const next = { ...prev };
      trackOrder.forEach((id, index) => {
        next[id] = { ...prev[id], color: colors[index % colors.length] };
      });
      return next;
    });
  }, [setCustomTrackColors, setDefaultTrackColors, setTrackColorSource, setTrackSettings, trackOrder]);

  const updateCustomTrackColor = useCallback((slot: number, color: number) => {
    applyCustomTrackColors(customTrackColors.map((current, index) => (index === slot ? color : current)));
  }, [applyCustomTrackColors, customTrackColors]);

  const selectColorSet = useCallback((colors: number[]) => {
    applyCustomTrackColors(colors);
    setAllTrackColorPickerOpen(false);
  }, [applyCustomTrackColors, setAllTrackColorPickerOpen]);

  const {
    activeColorSetKey,
    activeColorSetLabel,
    colorSetOptions,
    addCustomColorSet,
    updateCustomColorSet,
    deleteCustomColorSet: deleteNamedColorSet,
    selectColorSet: selectNamedColorSet,
  } = useColorSetManager({
    colors: trackColorSource === 'custom'
      ? customTrackColors
      : (getPresetDef(activePreset).palette ?? TRACK_COLORS_UI),
    enabled: trackColorSource === 'custom',
    onSelectColorSet: selectColorSet,
  });

  const updateColorSet = useCallback((key: string, colors: number[]) => {
    if (!key.startsWith('saved-color-set:')) return;
    updateCustomColorSet(key, colors);
  }, [updateCustomColorSet]);

  const addColorSet = useCallback((name: string) => {
    addCustomColorSet(name, customTrackColors);
    setStatusMessage(text.statusColorSet(name));
  }, [addCustomColorSet, customTrackColors, setStatusMessage, text]);

  const saveCustomPreset = useCallback((name: string) => {
    const def = buildCustomPresetDefFromPersisted(serializeCurrentSettings());
    def.label = name;
    def.labelJa = name;
    const palette = trackColorSource === 'custom'
      ? [...customTrackColors]
      : (getPresetDef(activePreset).palette ?? TRACK_COLORS_UI);
    def.trackColorSource = 'custom';
    def.trackColorSet = palette;
    def.palette = palette;
    if (def.settings) {
      def.settings = { ...def.settings, trackColorSource: 'custom', trackColorSet: palette };
    }
    setTrackColorSource('custom');
    setCustomTrackColors(palette);
    setDefaultTrackColors(palette);
    addCustomPreset(def);
    setStatusMessage(text.statusPreset(name));
  }, [
    activePreset, addCustomPreset, buildCustomPresetDefFromPersisted, customTrackColors,
    getPresetDef, serializeCurrentSettings, setCustomTrackColors, setDefaultTrackColors,
    setStatusMessage, setTrackColorSource, text, trackColorSource,
  ]);

  const resetSavedSettings = useCallback(() => {
    clearPersistedSettings();
    applyVisualPreset('default');
    setStatusMessage(text.statusSavedSettingsCleared);
  }, [applyVisualPreset, clearPersistedSettings, setStatusMessage, text.statusSavedSettingsCleared]);

  return {
    activePreset,
    presetMenuOpen,
    setPresetMenuOpen,
    presetMenuKeys,
    getPresetDef,
    applyVisualPreset,
    saveCustomPreset,
    deleteCustomPreset,
    activeColorSetKey,
    activeColorSetLabel,
    colorSetOptions,
    selectNamedColorSet,
    updateCustomTrackColor,
    updateColorSet,
    addColorSet,
    deleteNamedColorSet,
    resetSavedSettings,
  };
};
