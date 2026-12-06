import { useCallback } from 'react';

type Args = {
  setColorPickerTrack: React.Dispatch<React.SetStateAction<number | null>>;
  setColorPickerPos: React.Dispatch<React.SetStateAction<{ x: number; y: number } | null>>;
  setTrackColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBgPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBgPickerAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setAllTrackColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setAllTrackColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setPlayheadColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setPlayheadColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setParticleColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setParticleColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setMarkerEmojiPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setMarkerEmojiPickerPos: React.Dispatch<React.SetStateAction<{ x: number; y: number } | null>>;
  setPresetMenuOpen: React.Dispatch<React.SetStateAction<boolean>>;
};

export function useShellDismiss({
  setColorPickerTrack,
  setColorPickerPos,
  setTrackColorAdvancedOpen,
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
}: Args) {
  return useCallback(() => {
    setColorPickerTrack(null);
    setColorPickerPos(null);
    setTrackColorAdvancedOpen(false);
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
  }, [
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
}
