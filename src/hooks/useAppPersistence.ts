import { useEffect, useRef, useState } from 'react';
import { clamp } from '../utils/number';
import { readStorageString, writeStorageJson } from '../utils/storage';

type UseAppPersistenceArgs<TSettings> = {
  settingsStorageKey: string;
  volumeStorageKey: string;
  muteStorageKey: string;
  applyPersistedSettings: (settings: TSettings) => void;
  migratePersistedSettings: (input: unknown) => TSettings;
  serializeCurrentSettings: () => TSettings;
  setVolume: (value: number) => void;
  setIsMuted: (value: boolean) => void;
};

export const useAppPersistence = <TSettings>({
  settingsStorageKey,
  volumeStorageKey,
  muteStorageKey,
  applyPersistedSettings,
  migratePersistedSettings,
  serializeCurrentSettings,
  setVolume,
  setIsMuted,
}: UseAppPersistenceArgs<TSettings>) => {
  const hasLoadedPrefsRef = useRef(false);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    if (hasLoadedPrefsRef.current) return;
    hasLoadedPrefsRef.current = true;
    let restoredSettings = false;
    try {
      const raw = readStorageString(settingsStorageKey);
      if (raw) {
        try {
          applyPersistedSettings(migratePersistedSettings(JSON.parse(raw)));
          restoredSettings = true;
        } catch (err) {
          console.warn('Failed to restore saved settings:', err);
        }
      }
      if (!restoredSettings) {
        const savedVolume = Number.parseFloat(readStorageString(volumeStorageKey) ?? '');
        if (Number.isFinite(savedVolume)) setVolume(clamp(savedVolume, 0, 1));
        const savedMuted = readStorageString(muteStorageKey);
        if (savedMuted === '1' || savedMuted === '0') setIsMuted(savedMuted === '1');
      }
    } catch (err) {
      console.warn('Failed to restore settings from localStorage:', err);
    } finally {
      setIsHydrated(true);
    }
  }, [
    applyPersistedSettings,
    migratePersistedSettings,
    muteStorageKey,
    setIsMuted,
    setVolume,
    settingsStorageKey,
    volumeStorageKey,
  ]);

  useEffect(() => {
    if (!isHydrated) return;
    writeStorageJson(settingsStorageKey, serializeCurrentSettings());
  }, [isHydrated, serializeCurrentSettings, settingsStorageKey]);

  return { isHydrated };
};
