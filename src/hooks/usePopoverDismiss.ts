import { useEffect } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';

type UsePopoverDismissArgs = {
  bgPickerOpen: boolean;
  allTrackColorPickerOpen: boolean;
  playheadColorPickerOpen: boolean;
  particleColorPickerOpen: boolean;
  markerEmojiPickerOpen: boolean;
  colorPickerTrack: number | null;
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
  allTrackColorPickerOpen,
  playheadColorPickerOpen,
  particleColorPickerOpen,
  markerEmojiPickerOpen,
  colorPickerTrack,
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
  useEffect(() => {
    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as Element | null;
      if (!target) return;
      const inFixedColorPopup = !!target.closest('.color-popup--fixed-anchor');

      if (bgPickerOpen && bgColorControlRef.current && !bgColorControlRef.current.contains(target) && !inFixedColorPopup) {
        setBgPickerOpen(false);
        setBgPickerAdvancedOpen(false);
      }

      if (allTrackColorPickerOpen && allTrackColorControlRef.current && !allTrackColorControlRef.current.contains(target) && !inFixedColorPopup) {
        setAllTrackColorPickerOpen(false);
        setAllTrackColorAdvancedOpen(false);
      }

      if (playheadColorPickerOpen && playheadColorControlRef.current && !playheadColorControlRef.current.contains(target) && !inFixedColorPopup) {
        setPlayheadColorPickerOpen(false);
        setPlayheadColorAdvancedOpen(false);
      }

      if (particleColorPickerOpen && particleColorControlRef.current && !particleColorControlRef.current.contains(target) && !inFixedColorPopup) {
        setParticleColorPickerOpen(false);
        setParticleColorAdvancedOpen(false);
      }

      if (markerEmojiPickerOpen) {
        const inMarkerTrigger = !!(markerControlRef.current && markerControlRef.current.contains(target));
        const inMarkerPicker = !!(markerEmojiPickerRef.current && markerEmojiPickerRef.current.contains(target));
        if (!inMarkerTrigger && !inMarkerPicker) {
          setMarkerEmojiPickerOpen(false);
          setMarkerEmojiPickerPos(null);
        }
      }

      if (presetMenuOpen && presetControlRef.current && !presetControlRef.current.contains(target)) {
        setPresetMenuOpen(false);
      }

      if (colorPickerTrack !== null) {
        const inFloatingPopup = !!target.closest('.color-popup--floating');
        const inTrackColorTrigger = !!target.closest('.track-color-trigger');
        if (!inFloatingPopup && !inTrackColorTrigger) {
          setColorPickerTrack(null);
          setColorPickerPos(null);
          setTrackColorAdvancedOpen(false);
        }
      }
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [
    allTrackColorPickerOpen,
    bgPickerOpen,
    colorPickerTrack,
    markerEmojiPickerOpen,
    particleColorPickerOpen,
    playheadColorPickerOpen,
    presetMenuOpen,
    allTrackColorControlRef,
    bgColorControlRef,
    markerControlRef,
    markerEmojiPickerRef,
    particleColorControlRef,
    playheadColorControlRef,
    presetControlRef,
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
  ]);
};
