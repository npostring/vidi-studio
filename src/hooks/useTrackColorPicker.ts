import { useCallback } from 'react';

type Args = {
  colorPickerTrack: number | null;
  setColorPickerTrack: React.Dispatch<React.SetStateAction<number | null>>;
  setColorPickerPos: React.Dispatch<React.SetStateAction<{ x: number; y: number } | null>>;
  setTrackColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBgPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setBgPickerAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setAllTrackColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setAllTrackColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
};

export function useTrackColorPicker({
  colorPickerTrack,
  setColorPickerTrack,
  setColorPickerPos,
  setTrackColorAdvancedOpen,
  setBgPickerOpen,
  setBgPickerAdvancedOpen,
  setAllTrackColorPickerOpen,
  setAllTrackColorAdvancedOpen,
}: Args) {
  const openTrackColorPicker = useCallback((e: React.MouseEvent<HTMLElement>, trackId: number) => {
    e.stopPropagation();
    if (colorPickerTrack === trackId) {
      setColorPickerTrack(null);
      setColorPickerPos(null);
      setTrackColorAdvancedOpen(false);
    } else {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      setColorPickerPos({ x: rect.left, y: rect.bottom + 6 });
      setColorPickerTrack(trackId);
      setTrackColorAdvancedOpen(false);
    }
    setBgPickerOpen(false);
    setBgPickerAdvancedOpen(false);
    setAllTrackColorPickerOpen(false);
    setAllTrackColorAdvancedOpen(false);
  }, [
    colorPickerTrack,
    setAllTrackColorAdvancedOpen,
    setAllTrackColorPickerOpen,
    setBgPickerAdvancedOpen,
    setBgPickerOpen,
    setColorPickerPos,
    setColorPickerTrack,
    setTrackColorAdvancedOpen,
  ]);

  return { openTrackColorPicker };
}
