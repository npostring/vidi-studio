import { useCallback, type MouseEvent } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { MarkerShape, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { TrackSetting } from '../core/settings/settingsSchema';

type StatusText = {
  statusAppliedColorAll: string;
  statusAppliedMarkerAll: string;
};

type UseTrackBulkActionsArgs = {
  trackOrder: number[];
  selectedTrack: number | null;
  defaultMarkerShape: MarkerShape;
  getDefaultTrackColor: (trackId: number, visualIndex: number) => number;
  getResolvedTrackSetting: (trackId: number, visualIndex?: number) => TrackSetting;
  setDefaultTrackColors?: Dispatch<SetStateAction<number[]>>;
  setTrackSettings: Dispatch<SetStateAction<Record<number, TrackSetting>>>;
  setDefaultMarkerShape: Dispatch<SetStateAction<MarkerShape>>;
  setOptions: Dispatch<SetStateAction<PreviewRenderOptions>>;
  setStatusMessage: Dispatch<SetStateAction<string>>;
  setMarkerEmojiPickerOpen: Dispatch<SetStateAction<boolean>>;
  setMarkerEmojiPickerPos: Dispatch<SetStateAction<{ x: number; y: number } | null>>;
  text: StatusText;
};

export const useTrackBulkActions = ({
  trackOrder,
  selectedTrack,
  defaultMarkerShape,
  getDefaultTrackColor,
  getResolvedTrackSetting,
  setDefaultTrackColors,
  setTrackSettings,
  setDefaultMarkerShape,
  setOptions,
  setStatusMessage,
  setMarkerEmojiPickerOpen,
  setMarkerEmojiPickerPos,
  text,
}: UseTrackBulkActionsArgs) => {
  const applyGlobalTrackColor = useCallback((forcedColor?: number) => {
    // Update default track colors even when no MIDI is loaded (empty trackOrder) so newly loaded MIDI reflects them
    if (trackOrder.length === 0) {
      if (forcedColor !== undefined && setDefaultTrackColors) {
        setDefaultTrackColors(prev => prev.map(() => forcedColor));
        setStatusMessage(text.statusAppliedColorAll);
      }
      return;
    }
    const sourceTrack = selectedTrack !== null && trackOrder.includes(selectedTrack)
      ? selectedTrack
      : trackOrder[0];
    const sourceIndex = Math.max(0, trackOrder.indexOf(sourceTrack));
    const sourceColor = forcedColor
      ?? getResolvedTrackSetting(sourceTrack, sourceIndex).color
      ?? getDefaultTrackColor(sourceTrack, sourceIndex);
    const nextTrackColors: Record<number, number> = {};
    trackOrder.forEach(id => {
      nextTrackColors[id] = sourceColor;
    });
    setTrackSettings(prev => {
      const next: Record<number, TrackSetting> = { ...prev };
      trackOrder.forEach(id => {
        next[id] = {
          color: sourceColor,
          markerShape: prev[id]?.markerShape ?? defaultMarkerShape,
          lineStyle: prev[id]?.lineStyle,
        };
      });
      return next;
    });
    setOptions(prev => ({
      ...prev,
      trackColors: nextTrackColors,
    }));
    setStatusMessage(text.statusAppliedColorAll);
  }, [
    defaultMarkerShape,
    getDefaultTrackColor,
    getResolvedTrackSetting,
    selectedTrack,
    setDefaultTrackColors,
    setOptions,
    setStatusMessage,
    setTrackSettings,
    text.statusAppliedColorAll,
    trackOrder,
  ]);

  const applyGlobalTrackMarker = useCallback((forcedShape?: MarkerShape) => {
    const sourceTrack = selectedTrack !== null && trackOrder.includes(selectedTrack)
      ? selectedTrack
      : trackOrder[0];
    const sourceShape = forcedShape
      ?? (sourceTrack !== undefined ? getResolvedTrackSetting(sourceTrack).markerShape : undefined)
      ?? defaultMarkerShape;

    setDefaultMarkerShape(sourceShape);

    if (trackOrder.length === 0) {
      setOptions(prev => ({
        ...prev,
        defaultMarkerShape: sourceShape,
      }));
      setStatusMessage(text.statusAppliedMarkerAll);
      return;
    }

    const nextMarkerShapes: Record<number, MarkerShape> = {};
    trackOrder.forEach(id => {
      nextMarkerShapes[id] = sourceShape;
    });
    setTrackSettings(prev => {
      const next: Record<number, TrackSetting> = { ...prev };
      trackOrder.forEach((id, idx) => {
        next[id] = {
          color: prev[id]?.color ?? getDefaultTrackColor(id, idx),
          markerShape: sourceShape,
          lineStyle: prev[id]?.lineStyle,
        };
      });
      return next;
    });
    setOptions(prev => ({
      ...prev,
      defaultMarkerShape: sourceShape,
      trackMarkerShapes: {
        ...(prev.trackMarkerShapes ?? {}),
        ...nextMarkerShapes,
      },
    }));
    setStatusMessage(text.statusAppliedMarkerAll);
  }, [
    defaultMarkerShape,
    getDefaultTrackColor,
    getResolvedTrackSetting,
    selectedTrack,
    setDefaultMarkerShape,
    setOptions,
    setStatusMessage,
    setTrackSettings,
    text.statusAppliedMarkerAll,
    trackOrder,
  ]);

  const selectEmojiMarker = useCallback((emoji: string) => {
    const nextEmoji = emoji.trim();
    if (!nextEmoji) return;
    setOptions(prev => ({ ...prev, markerEmoji: nextEmoji, defaultMarkerShape: 'emoji' }));
    applyGlobalTrackMarker('emoji');
    setDefaultMarkerShape('emoji');
    setMarkerEmojiPickerOpen(false);
    setMarkerEmojiPickerPos(null);
  }, [applyGlobalTrackMarker, setDefaultMarkerShape, setMarkerEmojiPickerOpen, setMarkerEmojiPickerPos, setOptions]);

  const toggleEmojiMarkerPicker = useCallback((e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pickerW = 332;
    const pickerH = 372;
    const x = Math.max(8, Math.min(rect.right - pickerW, window.innerWidth - pickerW - 8));
    const downY = rect.bottom + 6;
    const upY = rect.top - pickerH - 6;
    const y = downY + pickerH <= window.innerHeight - 8 ? downY : Math.max(8, upY);
    setMarkerEmojiPickerPos({ x, y });
    setMarkerEmojiPickerOpen(prev => !prev);
  }, [setMarkerEmojiPickerOpen, setMarkerEmojiPickerPos]);

  return {
    applyGlobalTrackColor,
    applyGlobalTrackMarker,
    selectEmojiMarker,
    toggleEmojiMarkerPicker,
  };
};
