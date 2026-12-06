import { useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { clamp } from '../utils/number';

type UseVolumeHotkeysArgs = {
  isMutedRef: MutableRefObject<boolean>;
  volumeRef: MutableRefObject<number>;
  volumeHintTimerRef: MutableRefObject<number | null>;
  setVolume: Dispatch<SetStateAction<number>>;
  setIsMuted: Dispatch<SetStateAction<boolean>>;
  setVolumeHint: Dispatch<SetStateAction<{ percent: number; key: number } | null>>;
};

export const useVolumeHotkeys = ({
  isMutedRef,
  volumeRef,
  volumeHintTimerRef,
  setVolume,
  setIsMuted,
  setVolumeHint,
}: UseVolumeHotkeysArgs) => {
  useEffect(() => {
    const onVolumeKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      const target = e.target as HTMLElement | null;
      if (target && (
        target.tagName === 'INPUT'
        || target.tagName === 'TEXTAREA'
        || target.tagName === 'SELECT'
        || target.isContentEditable
      )) return;
      e.preventDefault();
      const delta = e.key === 'ArrowUp' ? 0.05 : -0.05;
      const baseVolume = isMutedRef.current ? 0 : volumeRef.current;
      const nextVolume = clamp(Math.round((baseVolume + delta) * 100) / 100, 0, 1);
      setVolume(nextVolume);
      setIsMuted(nextVolume <= 0);
      setVolumeHint({ percent: Math.round(nextVolume * 100), key: Date.now() });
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
  }, [isMutedRef, setIsMuted, setVolume, setVolumeHint, volumeHintTimerRef, volumeRef]);
};
