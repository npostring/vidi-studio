import { useCallback, useEffect, useState } from 'react';
import { readStorageJson, writeStorageJson } from '../utils/storage';

const CUSTOM_COLOR_STORAGE_KEY = 'vidi.custom-colors.v1';
export const CUSTOM_COLOR_SLOT_COUNT = 9;

type CustomColorSlots = Array<number | null>;

const emptySlots = (): CustomColorSlots => Array.from({ length: CUSTOM_COLOR_SLOT_COUNT }, () => null);

const readStoredColors = (): CustomColorSlots => {
  const parsed = readStorageJson(CUSTOM_COLOR_STORAGE_KEY);
  if (!Array.isArray(parsed)) return emptySlots();
  return Array.from({ length: CUSTOM_COLOR_SLOT_COUNT }, (_, index) => {
    const value = parsed[index];
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xffffff ? value : null;
  });
};

export function useCustomColorPalette() {
  const [customColorSlots, setCustomColorSlots] = useState<CustomColorSlots>(readStoredColors);

  useEffect(() => {
    // Keep saved custom colors available when the app is reopened on the same device.
    writeStorageJson(CUSTOM_COLOR_STORAGE_KEY, customColorSlots);
  }, [customColorSlots]);

  const saveCustomColor = useCallback((slot: number, color: number | null) => {
    if (!Number.isInteger(slot) || slot < 0 || slot >= CUSTOM_COLOR_SLOT_COUNT) return;
    setCustomColorSlots(prev => {
      const next = [...prev];
      next[slot] = color === null ? null : color & 0xffffff;
      return next;
    });
  }, []);

  return { customColorSlots, saveCustomColor };
}
