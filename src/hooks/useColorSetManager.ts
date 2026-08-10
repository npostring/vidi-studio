import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_TRACK_COLOR_SET,
  PRESET_DEFS,
  PRESET_ORDER,
  TRACK_COLOR_SET_SIZE,
  TRACK_COLORS_UI,
  type PresetKey,
} from '../app/presets';

export type SavedColorSetKey = `saved-color-set:${string}`;
export type ColorSetMenuKey = PresetKey | SavedColorSetKey;
export type ColorSetOption = {
  key: ColorSetMenuKey;
  label: string;
  colors: number[];
};

type UseColorSetManagerArgs = {
  colors: number[];
  enabled: boolean;
  onSelectColorSet: (colors: number[]) => void;
};

type SavedColorSet = Omit<ColorSetOption, 'key'> & { key: SavedColorSetKey };

const COLOR_SETS_STORAGE_KEY = 'vidi.color-sets.v1';
const ACTIVE_COLOR_SET_STORAGE_KEY = 'vidi.active-color-set.v1';

export function useColorSetManager({ colors, enabled, onSelectColorSet }: UseColorSetManagerArgs) {
  const [savedColorSets, setSavedColorSets] = useState<SavedColorSet[]>(readSavedColorSets);
  const [activeColorSetKey, setActiveColorSetKeyState] = useState<ColorSetMenuKey>(readActiveColorSetKey);

  const setActiveColorSetKey = useCallback((key: ColorSetMenuKey) => {
    setActiveColorSetKeyState(key);
    try {
      window.localStorage.setItem(ACTIVE_COLOR_SET_STORAGE_KEY, key);
    } catch {
      // Storage can be unavailable in private browsing or restricted environments.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(COLOR_SETS_STORAGE_KEY, JSON.stringify(savedColorSets));
    } catch {
      // Storage can be unavailable in private browsing or restricted environments.
    }
  }, [savedColorSets]);

  const colorSetOptions = useMemo<ColorSetOption[]>(() => [
    ...PRESET_ORDER.map(key => {
      const preset = PRESET_DEFS[key];
      return {
        key,
        label: preset.label,
        colors: normalizeColorSet(preset.palette ?? TRACK_COLORS_UI),
      };
    }),
    ...savedColorSets,
  ], [savedColorSets]);

  const selectColorSet = useCallback((key: string) => {
    const option = colorSetOptions.find(item => item.key === key);
    if (!option) return;
    setActiveColorSetKey(option.key);
    onSelectColorSet([...option.colors]);
  }, [colorSetOptions, onSelectColorSet, setActiveColorSetKey]);

  const addCustomColorSet = useCallback((label: string, nextColors: number[]) => {
    const key = `saved-color-set:${Date.now()}-${Math.random().toString(36).slice(2, 7)}` as SavedColorSetKey;
    const colorSet: SavedColorSet = {
      key,
      label,
      colors: normalizeColorSet(nextColors),
    };
    setSavedColorSets(prev => [...prev, colorSet]);
    setActiveColorSetKey(key);
    return key;
  }, [setActiveColorSetKey]);

  const updateCustomColorSet = useCallback((key: string, nextColors: number[]) => {
    if (!key.startsWith('saved-color-set:')) return;
    setSavedColorSets(prev => prev.map(colorSet => (
      colorSet.key === key ? { ...colorSet, colors: normalizeColorSet(nextColors) } : colorSet
    )));
  }, []);

  const deleteCustomColorSet = useCallback((key: string) => {
    if (!key.startsWith('saved-color-set:')) return;
    setSavedColorSets(prev => prev.filter(colorSet => colorSet.key !== key));
    if (activeColorSetKey !== key) return;
    const defaultColorSet = colorSetOptions.find(option => option.key === 'default');
    setActiveColorSetKey('default');
    if (defaultColorSet) onSelectColorSet([...defaultColorSet.colors]);
  }, [activeColorSetKey, colorSetOptions, onSelectColorSet, setActiveColorSetKey]);

  const matchingColorSet = colorSetOptions.find(option => colorsMatch(option.colors, colors));
  const resolvedActiveColorSetKey = enabled
    ? activeColorSetKey
    : matchingColorSet?.key ?? 'default';
  const activeColorSetOption = colorSetOptions.find(option => option.key === resolvedActiveColorSetKey);

  return {
    activeColorSetKey: resolvedActiveColorSetKey,
    activeColorSetLabel: enabled
      ? activeColorSetOption?.label ?? 'Custom'
      : matchingColorSet?.label ?? activeColorSetOption?.label ?? 'Custom',
    colorSetOptions,
    selectColorSet,
    addCustomColorSet,
    updateCustomColorSet,
    deleteCustomColorSet,
  };
}

const normalizeColorSet = (value: number[]) => (
  [...value, ...DEFAULT_TRACK_COLOR_SET].slice(0, TRACK_COLOR_SET_SIZE)
);

const colorsMatch = (left: number[], right: number[]) => (
  left.length === right.length && left.every((color, index) => color === right[index])
);

const readSavedColorSets = (): SavedColorSet[] => {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(COLOR_SETS_STORAGE_KEY) ?? 'null');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedColorSet).map(({ key, label, colors }) => ({
      key,
      label,
      colors: normalizeColorSet(colors),
    }));
  } catch {
    return [];
  }
};

const readActiveColorSetKey = (): ColorSetMenuKey => {
  if (typeof window === 'undefined') return 'default';
  try {
    const value = window.localStorage.getItem(ACTIVE_COLOR_SET_STORAGE_KEY);
    if (value === 'default' || PRESET_ORDER.includes(value as PresetKey) || value?.startsWith('saved-color-set:')) {
      return value as ColorSetMenuKey;
    }
  } catch {
    // Storage can be unavailable in private browsing or restricted environments.
  }
  return 'default';
};

const isSavedColorSet = (value: unknown): value is SavedColorSet => {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Partial<SavedColorSet>;
  return typeof item.key === 'string'
    && item.key.startsWith('saved-color-set:')
    && typeof item.label === 'string'
    && Array.isArray(item.colors)
    && item.colors.every(color => typeof color === 'number' && Number.isInteger(color) && color >= 0 && color <= 0xffffff);
};
