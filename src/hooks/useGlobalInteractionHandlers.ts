import { useCallback, useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { clamp } from '../utils/number';

type UseGlobalInteractionHandlersArgs = {
  appShellRef: MutableRefObject<HTMLDivElement | null>;
  selectedTrackRef: MutableRefObject<number | null>;
  scrollSliderRef: MutableRefObject<number>;
  pitchSliderRef: MutableRefObject<number>;
  midiPitchCenterRef: MutableRefObject<number>;
  togglePlayRef: MutableRefObject<(() => void) | null>;
  isShortcutBlocked?: boolean;
  setRepeatMode: Dispatch<SetStateAction<boolean>>;
  mutedTracks: Record<number, boolean>;
  soloTracks: Record<number, boolean>;
  setMutedTracks: Dispatch<SetStateAction<Record<number, boolean>>>;
  setSoloTracks: Dispatch<SetStateAction<Record<number, boolean>>>;
  setIsPreviewMaximized: Dispatch<SetStateAction<boolean>>;
  seekBy: (delta: number) => void;
  showSeekHint: (dir: 'fwd' | 'bwd', step: number) => void;
  handleHorizZoom: (v: number) => void;
  handlePitchRange: (v: number) => void;
  handlePitchCenterScroll: (center: number) => void;
};

const normalizeWheelNotches = (rawDelta: number, deltaMode: number): number => {
  if (!Number.isFinite(rawDelta) || rawDelta === 0) return 0;
  // DOM_DELTA_LINE (1) ~= 33px/line, DOM_DELTA_PAGE (2) ~= 1 notch, DOM_DELTA_PIXEL (0) uses 100px per notch
  const pixels = deltaMode === 1 ? rawDelta * 33 : deltaMode === 2 ? rawDelta * 100 : rawDelta;
  return clamp(pixels / 100, -1.5, 1.5);
};

const isInteractiveKeyTarget = (target: HTMLElement | null, keyCode: string): boolean => {
  if (!target) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
    return true;
  }
  if (target.closest('[role="dialog"], [role="listbox"], [role="menu"]')) {
    return true;
  }
  // Let Space activate the focused button/switch natively when it has focus
  if (keyCode === 'Space' && (tag === 'BUTTON' || tag === 'A' || Boolean(target.closest('button, a, [role="button"], [role="switch"], [role="slider"]')))) {
    return true;
  }
  return false;
};

export const useGlobalInteractionHandlers = ({
  appShellRef,
  selectedTrackRef,
  scrollSliderRef,
  pitchSliderRef,
  midiPitchCenterRef,
  togglePlayRef,
  isShortcutBlocked = false,
  setRepeatMode,
  mutedTracks,
  soloTracks,
  setMutedTracks,
  setSoloTracks,
  setIsPreviewMaximized,
  seekBy,
  showSeekHint,
  handleHorizZoom,
  handlePitchRange,
  handlePitchCenterScroll,
}: UseGlobalInteractionHandlersArgs) => {
  const handleCenterPaneWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    const accelKey = e.ctrlKey || e.metaKey;
    // On macOS, Shift + wheel converts deltaY to deltaX (leaving deltaY at 0), so pick the dominant axis
    const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const notches = normalizeWheelNotches(primaryDelta, e.deltaMode);
    if (notches === 0) return;

    if (accelKey && e.shiftKey) {
      handlePitchRange(pitchSliderRef.current - notches * 0.05);
      return;
    }
    if (accelKey) {
      handleHorizZoom(scrollSliderRef.current - notches * 0.05);
      return;
    }
    if (e.shiftKey) {
      seekBy(notches * 0.5);
      return;
    }
    const yNotches = normalizeWheelNotches(e.deltaY, e.deltaMode);
    if (yNotches !== 0) {
      handlePitchCenterScroll(midiPitchCenterRef.current - yNotches * 2);
    }
  }, [
    handleHorizZoom,
    handlePitchCenterScroll,
    handlePitchRange,
    midiPitchCenterRef,
    pitchSliderRef,
    scrollSliderRef,
    seekBy,
  ]);

  useEffect(() => {
    const onWindowWheel = (e: WheelEvent) => {
      const accelKey = e.ctrlKey || e.metaKey;
      if (!accelKey) return;
      const target = e.target as Node | null;
      if (!target || !appShellRef.current?.contains(target)) return;
      e.preventDefault();
    };
    window.addEventListener('wheel', onWindowWheel, { passive: false, capture: true });
    return () => {
      window.removeEventListener('wheel', onWindowWheel, { capture: true });
    };
  }, [appShellRef]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isShortcutBlocked || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (isInteractiveKeyTarget(target, e.code)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayRef.current?.();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-5);
        showSeekHint('bwd', 5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekBy(5);
        showSeekHint('fwd', 5);
      } else if (e.key === 'm' || e.key === 'M') {
        const t = selectedTrackRef.current;
        if (t !== null) {
          e.preventDefault();
          const next = !mutedTracks[t];
          setMutedTracks(prev => ({ ...prev, [t]: next }));
          if (next) setSoloTracks(prev => ({ ...prev, [t]: false }));
        }
      } else if (e.key === 's' || e.key === 'S') {
        const t = selectedTrackRef.current;
        if (t !== null) {
          e.preventDefault();
          const next = !soloTracks[t];
          setSoloTracks(prev => ({ ...prev, [t]: next }));
          if (next) setMutedTracks(prev => ({ ...prev, [t]: false }));
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        setRepeatMode(prev => !prev);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setIsPreviewMaximized(prev => !prev);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [
    isShortcutBlocked,
    mutedTracks,
    seekBy,
    selectedTrackRef,
    setIsPreviewMaximized,
    setMutedTracks,
    setRepeatMode,
    setSoloTracks,
    showSeekHint,
    soloTracks,
    togglePlayRef,
  ]);

  return {
    handleCenterPaneWheel,
  };
};
