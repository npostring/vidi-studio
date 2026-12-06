import { useCallback, useEffect } from 'react';
import type { MutableRefObject } from 'react';
import type { Dispatch, SetStateAction } from 'react';

type UseGlobalInteractionHandlersArgs = {
  appShellRef: MutableRefObject<HTMLDivElement | null>;
  selectedTrackRef: MutableRefObject<number | null>;
  scrollSliderRef: MutableRefObject<number>;
  pitchSliderRef: MutableRefObject<number>;
  midiPitchCenterRef: MutableRefObject<number>;
  togglePlayRef: MutableRefObject<(() => void) | null>;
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

export const useGlobalInteractionHandlers = ({
  appShellRef,
  selectedTrackRef,
  scrollSliderRef,
  pitchSliderRef,
  midiPitchCenterRef,
  togglePlayRef,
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
    if (accelKey && e.shiftKey) {
      const delta = -Math.sign(e.deltaY) * 0.05;
      handlePitchRange(pitchSliderRef.current + delta);
      return;
    }
    if (accelKey) {
      const delta = -Math.sign(e.deltaY) * 0.05;
      handleHorizZoom(scrollSliderRef.current + delta);
      return;
    }
    if (e.shiftKey) {
      seekBy(Math.sign(e.deltaY) * 0.5);
      return;
    }
    const step = 2;
    handlePitchCenterScroll(midiPitchCenterRef.current + (e.deltaY < 0 ? step : -step));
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
      if (!target) return;
      if (!appShellRef.current?.contains(target)) return;
      e.preventDefault();
    };
    window.addEventListener('wheel', onWindowWheel, { passive: false, capture: true });
    return () => {
      window.removeEventListener('wheel', onWindowWheel, { capture: true });
    };
  }, [appShellRef]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Do not hijack standard browser shortcuts (Cmd/Ctrl+R, Cmd/Ctrl+F, Alt+ArrowLeft, etc.)
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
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
  }, [mutedTracks, seekBy, selectedTrackRef, setIsPreviewMaximized, setMutedTracks, setRepeatMode, setSoloTracks, showSeekHint, soloTracks, togglePlayRef]);

  return {
    handleCenterPaneWheel,
  };
};
