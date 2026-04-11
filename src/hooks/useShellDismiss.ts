import { useCallback } from 'react';

type Args = {
  setColorPickerTrack: React.Dispatch<React.SetStateAction<number | null>>;
  setColorPickerPos: React.Dispatch<React.SetStateAction<{ x: number; y: number } | null>>;
  setTrackColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBgPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBgPickerAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setAllTrackColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setAllTrackColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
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
    setPresetMenuOpen(false);
  }, [
    setAllTrackColorAdvancedOpen,
    setAllTrackColorPickerOpen,
    setBgPickerAdvancedOpen,
    setBgPickerOpen,
    setColorPickerPos,
    setColorPickerTrack,
    setPresetMenuOpen,
    setTrackColorAdvancedOpen,
  ]);
}
