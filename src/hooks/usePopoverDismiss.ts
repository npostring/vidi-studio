import { useEffect } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';

type UsePopoverDismissArgs = {
  bgPickerOpen: boolean;
  bgPickerAdvancedOpen?: boolean;
  allTrackColorPickerOpen: boolean;
  allTrackColorAdvancedOpen?: boolean;
  playheadColorPickerOpen: boolean;
  playheadColorAdvancedOpen?: boolean;
  particleColorPickerOpen: boolean;
  particleColorAdvancedOpen?: boolean;
  markerEmojiPickerOpen: boolean;
  colorPickerTrack: number | null;
  trackColorAdvancedOpen?: boolean;
  presetMenuOpen: boolean;
  setBgPickerOpen: Dispatch<SetStateAction<boolean>>;
  setBgPickerAdvancedOpen: Dispatch<SetStateAction<boolean>>;
  setAllTrackColorPickerOpen: Dispatch<SetStateAction<boolean>>;
  setAllTrackColorAdvancedOpen: Dispatch<SetStateAction<boolean>>;
  setPlayheadColorPickerOpen: Dispatch<SetStateAction<boolean>>;
  setPlayheadColorAdvancedOpen: Dispatch<SetStateAction<boolean>>;
  setParticleColorPickerOpen: Dispatch<SetStateAction<boolean>>;
  setParticleColorAdvancedOpen: Dispatch<SetStateAction<boolean>>;
  setMarkerEmojiPickerOpen: Dispatch<SetStateAction<boolean>>;
  setMarkerEmojiPickerPos: Dispatch<SetStateAction<{ x: number; y: number } | null>>;
  setPresetMenuOpen: Dispatch<SetStateAction<boolean>>;
  setColorPickerTrack: Dispatch<SetStateAction<number | null>>;
  setColorPickerPos: Dispatch<SetStateAction<{ x: number; y: number } | null>>;
  setTrackColorAdvancedOpen: Dispatch<SetStateAction<boolean>>;
  bgColorControlRef: RefObject<HTMLDivElement | null>;
  allTrackColorControlRef: RefObject<HTMLDivElement | null>;
  playheadColorControlRef: RefObject<HTMLDivElement | null>;
  particleColorControlRef: RefObject<HTMLDivElement | null>;
  markerControlRef: RefObject<HTMLDivElement | null>;
  markerEmojiPickerRef: RefObject<HTMLDivElement | null>;
  presetControlRef: RefObject<HTMLDivElement | null>;
};

export const usePopoverDismiss = ({
  bgPickerOpen,
  bgPickerAdvancedOpen = false,
  allTrackColorPickerOpen,
  allTrackColorAdvancedOpen = false,
  playheadColorPickerOpen,
  playheadColorAdvancedOpen = false,
  particleColorPickerOpen,
  particleColorAdvancedOpen = false,
  markerEmojiPickerOpen,
  colorPickerTrack,
  trackColorAdvancedOpen = false,
  presetMenuOpen,
  setBgPickerOpen,
  setBgPickerAdvancedOpen,
  setAllTrackColorPickerOpen,
  setAllTrackColorAdvancedOpen,
  setPlayheadColorPickerOpen,
  setPlayheadColorAdvancedOpen,
  setParticleColorPickerOpen,
  setParticleColorAdvancedOpen,
  setMarkerEmojiPickerOpen,
  setMarkerEmojiPickerPos,
  setPresetMenuOpen,
  setColorPickerTrack,
  setColorPickerPos,
  setTrackColorAdvancedOpen,
  bgColorControlRef,
  allTrackColorControlRef,
  playheadColorControlRef,
  particleColorControlRef,
  markerControlRef,
  markerEmojiPickerRef,
  presetControlRef,
}: UsePopoverDismissArgs) => {
  const anyPopoverOpen = bgPickerOpen
    || allTrackColorPickerOpen
    || playheadColorPickerOpen
    || particleColorPickerOpen
    || markerEmojiPickerOpen
    || colorPickerTrack !== null
    || presetMenuOpen;

  useEffect(() => {
    if (!anyPopoverOpen) return;

    const onPointerDown = (ev: PointerEvent) => {
      if (!(ev.target instanceof Element)) return;
      const target = ev.target;
      const inFixedColorPopup = Boolean(target.closest('.color-popup--fixed-anchor'));

      if (bgPickerOpen && !bgColorControlRef.current?.contains(target) && !inFixedColorPopup) {
        setBgPickerOpen(false);
        setBgPickerAdvancedOpen(false);
      }
      if (allTrackColorPickerOpen && !allTrackColorControlRef.current?.contains(target) && !inFixedColorPopup) {
        setAllTrackColorPickerOpen(false);
        setAllTrackColorAdvancedOpen(false);
      }
      if (playheadColorPickerOpen && !playheadColorControlRef.current?.contains(target) && !inFixedColorPopup) {
        setPlayheadColorPickerOpen(false);
        setPlayheadColorAdvancedOpen(false);
      }
      if (particleColorPickerOpen && !particleColorControlRef.current?.contains(target) && !inFixedColorPopup) {
        setParticleColorPickerOpen(false);
        setParticleColorAdvancedOpen(false);
      }
      if (markerEmojiPickerOpen) {
        const inMarkerTrigger = Boolean(markerControlRef.current?.contains(target));
        const inMarkerPicker = Boolean(markerEmojiPickerRef.current?.contains(target));
        if (!inMarkerTrigger && !inMarkerPicker) {
          setMarkerEmojiPickerOpen(false);
          setMarkerEmojiPickerPos(null);
        }
      }
      if (presetMenuOpen && !presetControlRef.current?.contains(target)) {
        setPresetMenuOpen(false);
      }
      if (colorPickerTrack !== null) {
        const inFloatingPopup = Boolean(target.closest('.color-popup--floating, .color-popup--fixed-anchor'));
        const inTrackColorTrigger = Boolean(target.closest('.track-color-trigger'));
        if (!inFloatingPopup && !inTrackColorTrigger) {
          setColorPickerTrack(null);
          setColorPickerPos(null);
          setTrackColorAdvancedOpen(false);
        }
      }
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape' || ev.defaultPrevented) return;
      ev.preventDefault();
      ev.stopPropagation();

      // When the advanced editor is open, close only the advanced editor on the first Escape and the parent picker on the next
      if (bgPickerOpen && bgPickerAdvancedOpen) {
        setBgPickerAdvancedOpen(false);
        return;
      }
      if (allTrackColorPickerOpen && allTrackColorAdvancedOpen) {
        setAllTrackColorAdvancedOpen(false);
        return;
      }
      if (playheadColorPickerOpen && playheadColorAdvancedOpen) {
        setPlayheadColorAdvancedOpen(false);
        return;
      }
      if (particleColorPickerOpen && particleColorAdvancedOpen) {
        setParticleColorAdvancedOpen(false);
        return;
      }
      if (colorPickerTrack !== null && trackColorAdvancedOpen) {
        setTrackColorAdvancedOpen(false);
        return;
      }

      setBgPickerOpen(false);
      setBgPickerAdvancedOpen(false);
      setAllTrackColorPickerOpen(false);
      setAllTrackColorAdvancedOpen(false);
      setPlayheadColorPickerOpen(false);
      setPlayheadColorAdvancedOpen(false);
      setParticleColorPickerOpen(false);
      setParticleColorAdvancedOpen(false);
      setMarkerEmojiPickerOpen(false);
      setMarkerEmojiPickerPos(null);
      setPresetMenuOpen(false);
      setColorPickerTrack(null);
      setColorPickerPos(null);
      setTrackColorAdvancedOpen(false);
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [
    allTrackColorAdvancedOpen,
    allTrackColorControlRef,
    allTrackColorPickerOpen,
    anyPopoverOpen,
    bgColorControlRef,
    bgPickerAdvancedOpen,
    bgPickerOpen,
    colorPickerTrack,
    markerControlRef,
    markerEmojiPickerOpen,
    markerEmojiPickerRef,
    particleColorAdvancedOpen,
    particleColorControlRef,
    particleColorPickerOpen,
    playheadColorAdvancedOpen,
    playheadColorControlRef,
    playheadColorPickerOpen,
    presetControlRef,
    presetMenuOpen,
    setAllTrackColorAdvancedOpen,
    setAllTrackColorPickerOpen,
    setBgPickerAdvancedOpen,
    setBgPickerOpen,
    setColorPickerPos,
    setColorPickerTrack,
    setMarkerEmojiPickerOpen,
    setMarkerEmojiPickerPos,
    setParticleColorAdvancedOpen,
    setParticleColorPickerOpen,
    setPlayheadColorAdvancedOpen,
    setPlayheadColorPickerOpen,
    setPresetMenuOpen,
    setTrackColorAdvancedOpen,
    trackColorAdvancedOpen,
  ]);
};
