import { useEffect, useRef } from 'react';

type UseAppPersistenceArgs<TSettings> = {
  settingsStorageKey: string;
  volumeStorageKey: string;
  muteStorageKey: string;
  applyPersistedSettings: (settings: TSettings) => void;
  migratePersistedSettings: (input: unknown) => TSettings;
  serializeCurrentSettings: () => TSettings;
  volume: number;
  isMuted: boolean;
  setVolume: (value: number) => void;
  setIsMuted: (value: boolean) => void;
  clamp: (value: number, min: number, max: number) => number;
};

export const useAppPersistence = <TSettings>({
  settingsStorageKey,
  volumeStorageKey,
  muteStorageKey,
  applyPersistedSettings,
  migratePersistedSettings,
  serializeCurrentSettings,
  volume,
  isMuted,
  setVolume,
  setIsMuted,
  clamp,
}: UseAppPersistenceArgs<TSettings>) => {
  const hasLoadedPrefsRef = useRef(false);
  const hasHydratedVolumeRef = useRef(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(settingsStorageKey);
      if (raw) {
        try {
          applyPersistedSettings(migratePersistedSettings(JSON.parse(raw)));
        } catch (err) {
          console.warn('Failed to restore saved settings:', err);
        }
      }
      const savedVolume = Number.parseFloat(localStorage.getItem(volumeStorageKey) ?? '');
      if (Number.isFinite(savedVolume)) {
        setVolume(clamp(savedVolume, 0, 1));
      }
      const savedMuted = localStorage.getItem(muteStorageKey);
      if (savedMuted === '1' || savedMuted === '0') {
        setIsMuted(savedMuted === '1');
      }
    } catch (err) {
      console.warn('Failed to restore settings from localStorage:', err);
    } finally {
      queueMicrotask(() => {
        hasHydratedVolumeRef.current = true;
        hasLoadedPrefsRef.current = true;
      });
    }
  }, [
    applyPersistedSettings,
    clamp,
    migratePersistedSettings,
    muteStorageKey,
    setIsMuted,
    setVolume,
    settingsStorageKey,
    volumeStorageKey,
  ]);

  useEffect(() => {
    if (!hasLoadedPrefsRef.current || !hasHydratedVolumeRef.current) return;
    try {
      localStorage.setItem(settingsStorageKey, JSON.stringify(serializeCurrentSettings()));
    } catch (err) {
      console.warn('Failed to persist settings:', err);
    }
  }, [serializeCurrentSettings, settingsStorageKey]);

  useEffect(() => {
    if (!hasLoadedPrefsRef.current || !hasHydratedVolumeRef.current) return;
    try {
      localStorage.setItem(volumeStorageKey, String(clamp(volume, 0, 1)));
      localStorage.setItem(muteStorageKey, isMuted ? '1' : '0');
    } catch (err) {
      console.warn('Failed to persist volume settings:', err);
    }
  }, [clamp, isMuted, muteStorageKey, volume, volumeStorageKey]);
};
