import { useCallback, useState } from 'react';
import type { MarkerShape, NoteLineStyle } from '../core/engine/renderOptions';
import type { TrackSetting } from '../core/settings/settingsSchema';

type UseTrackVisualStateArgs = {
  defaultColors: number[];
  initialMarkerShape?: MarkerShape;
};

export const useTrackVisualState = ({
  defaultColors,
  initialMarkerShape = 'diamond',
}: UseTrackVisualStateArgs) => {
  const [defaultTrackColors, setDefaultTrackColors] = useState(defaultColors);
  const [trackSettings, setTrackSettings] = useState<Record<number, TrackSetting>>({});
  const [mutedTracks, setMutedTracks] = useState<Record<number, boolean>>({});
  const [soloTracks, setSoloTracks] = useState<Record<number, boolean>>({});
  const [defaultMarkerShape, setDefaultMarkerShape] = useState<MarkerShape>(initialMarkerShape);
  const [trackOrder, setTrackOrder] = useState<number[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<number | null>(null);
  const [dragTrackId, setDragTrackId] = useState<number | null>(null);
  const [dropTrackId, setDropTrackId] = useState<number | null>(null);

  const getDefaultTrackColor = useCallback((trackId: number, fallbackVisualIndex = 0) => {
    const stableIndex = Number.isFinite(trackId) ? Math.max(0, Math.trunc(trackId)) : Math.max(0, fallbackVisualIndex);
    return defaultTrackColors[stableIndex % defaultTrackColors.length] ?? 0xffffff;
  }, [defaultTrackColors]);

  const setTrackColor = useCallback((trackId: number, color: number) => {
    setTrackSettings(prev => {
      const current = prev[trackId];
      return {
        ...prev,
        [trackId]: {
          color,
          markerShape: current?.markerShape,
          lineStyle: current?.lineStyle,
        },
      };
    });
  }, []);

  const getResolvedTrackSetting = useCallback((trackId: number, fallbackVisualIndex = 0) => {
    const setting = trackSettings[trackId];
    const defaultColor = getDefaultTrackColor(trackId, fallbackVisualIndex);
    return {
      color: setting?.color ?? defaultColor,
      markerShape: setting?.markerShape ?? defaultMarkerShape,
      lineStyle: setting?.lineStyle,
    };
  }, [defaultMarkerShape, getDefaultTrackColor, trackSettings]);

  const buildResolvedTrackVisualOptions = useCallback((order: number[]) => {
    const trackOrderMap: Record<number, number> = {};
    const colors: Record<number, number> = {};
    const markerShapes: Record<number, MarkerShape> = {};
    const lineStyles: Record<number, NoteLineStyle> = {};
    order.forEach((id, idx) => {
      trackOrderMap[id] = idx;
      const resolved = getResolvedTrackSetting(id, idx);
      colors[id] = resolved.color;
      markerShapes[id] = resolved.markerShape;
      if (resolved.lineStyle) lineStyles[id] = resolved.lineStyle;
    });
    return { trackOrderMap, colors, markerShapes, lineStyles };
  }, [getResolvedTrackSetting]);

  const reorderTracks = useCallback((sourceTrackId: number, targetTrackId: number) => {
    setTrackOrder(prev => {
      const from = prev.indexOf(sourceTrackId);
      const to = prev.indexOf(targetTrackId);
      if (from < 0 || to < 0 || from === to) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      // Because splice(from, 1) shifts subsequent elements left, inserting at `to` places the item right after target even when moving downward
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  return {
    trackSettings,
    setTrackSettings,
    mutedTracks,
    setMutedTracks,
    soloTracks,
    setSoloTracks,
    defaultMarkerShape,
    setDefaultMarkerShape,
    trackOrder,
    setTrackOrder,
    selectedTrack,
    setSelectedTrack,
    dragTrackId,
    setDragTrackId,
    dropTrackId,
    setDropTrackId,
    setDefaultTrackColors,
    getDefaultTrackColor,
    setTrackColor,
    getResolvedTrackSetting,
    buildResolvedTrackVisualOptions,
    reorderTracks,
  };
};
