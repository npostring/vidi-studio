import { useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { clamp } from '../utils/number';

type UseVolumeHotkeysArgs = {
  isMutedRef: MutableRefObject<boolean>;
  volumeRef: MutableRefObject<number>;
  volumeHintTimerRef: MutableRefObject<number | null>;
  isShortcutBlocked?: boolean;
  setVolume: Dispatch<SetStateAction<number>>;
  setIsMuted: Dispatch<SetStateAction<boolean>>;
  setVolumeHint: Dispatch<SetStateAction<{ percent: number; key: number } | null>>;
};

const isEditableOrControlTarget = (target: HTMLElement | null): boolean => {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
    return true;
  }
  if (target.closest('[role="slider"], [role="listbox"], [role="menu"], [role="dialog"]')) {
    return true;
  }
  return false;
};

export const useVolumeHotkeys = ({
  isMutedRef,
  volumeRef,
  volumeHintTimerRef,
  isShortcutBlocked = false,
  setVolume,
  setIsMuted,
  setVolumeHint,
}: UseVolumeHotkeysArgs) => {
  useEffect(() => {
    const onVolumeKey = (e: KeyboardEvent) => {
      if (isShortcutBlocked || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      const target = e.target as HTMLElement | null;
      if (isEditableOrControlTarget(target)) return;
      e.preventDefault();
      const delta = e.key === 'ArrowUp' ? 0.05 : -0.05;
      // Preserve pre-mute volumeRef.current instead of overwriting it with 0 when pressing volume keys while muted
      const baseVolume = Number.isFinite(volumeRef.current) ? volumeRef.current : 0.8;
      if (isMutedRef.current && e.key === 'ArrowDown') {
        setVolumeHint({ percent: 0, key: Date.now() });
      } else {
        const nextVolume = clamp(Math.round((baseVolume + delta) * 100) / 100, 0, 1);
        setVolume(nextVolume);
        setIsMuted(nextVolume <= 0);
        setVolumeHint({ percent: Math.round(nextVolume * 100), key: Date.now() });
      }
      if (volumeHintTimerRef.current) window.clearTimeout(volumeHintTimerRef.current);
      volumeHintTimerRef.current = window.setTimeout(() => setVolumeHint(null), 650);
    };
    window.addEventListener('keydown', onVolumeKey, { passive: false });
    return () => {
      window.removeEventListener('keydown', onVolumeKey);
      if (volumeHintTimerRef.current) {
        window.clearTimeout(volumeHintTimerRef.current);
        volumeHintTimerRef.current = null;
      }
    };
  }, [isMutedRef, isShortcutBlocked, setIsMuted, setVolume, setVolumeHint, volumeHintTimerRef, volumeRef]);
};
