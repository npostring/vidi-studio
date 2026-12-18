import { useEffect, useRef, useState } from 'react';
import { clamp } from '../utils/number';
import { readStorageString, writeStorageJson } from '../utils/storage';

const PERSIST_DEBOUNCE_MS = 250;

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
  const [didRestoreSettings, setDidRestoreSettings] = useState(false);
  const latestSerializeRef = useRef(serializeCurrentSettings);
  const pendingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    latestSerializeRef.current = serializeCurrentSettings;
  }, [serializeCurrentSettings]);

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
      } else {
        // Treat first launch (no saved data yet) as a normal clean state
        restoredSettings = true;
      }
      if (!raw) {
        const savedVolume = Number.parseFloat(readStorageString(volumeStorageKey) ?? '');
        if (Number.isFinite(savedVolume)) setVolume(clamp(savedVolume, 0, 1));
        const savedMuted = readStorageString(muteStorageKey);
        if (savedMuted === '1' || savedMuted === '0') setIsMuted(savedMuted === '1');
      }
    } catch (err) {
      console.warn('Failed to restore settings from localStorage:', err);
    } finally {
      setDidRestoreSettings(restoredSettings);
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

  // Debounce writes to avoid synchronous JSON.stringify on every frame while dragging sliders, and flush immediately on tab close
  useEffect(() => {
    if (!isHydrated) return;
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
    }
    pendingTimerRef.current = window.setTimeout(() => {
      pendingTimerRef.current = null;
      writeStorageJson(settingsStorageKey, latestSerializeRef.current());
    }, PERSIST_DEBOUNCE_MS);

    return () => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
    };
  }, [isHydrated, serializeCurrentSettings, settingsStorageKey]);

  useEffect(() => {
    if (!isHydrated) return;
    const flushNow = () => {
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
        pendingTimerRef.current = null;
      }
      writeStorageJson(settingsStorageKey, latestSerializeRef.current());
    };
    window.addEventListener('pagehide', flushNow);
    return () => window.removeEventListener('pagehide', flushNow);
  }, [isHydrated, settingsStorageKey]);

  return { isHydrated, didRestoreSettings };
};
