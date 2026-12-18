import type { MarkerShape, NoteLineStyle } from '../engine/renderOptions';
import type { SanitizedRenderOptions } from './sanitizeRenderOptions';
import {
  asLineStyle,
  asMarkerShape,
  isObject,
  normalizeColor,
  normalizeMarkerShape,
  normalizeTrackKey,
} from './settingNormalizers';
import type { TrackSetting } from './settingsSchema';

export const buildAndSyncTrackSettings = (
  options: SanitizedRenderOptions,
  trackSettingsInput: unknown,
): Record<number, TrackSetting> => {
  const next: Record<number, TrackSetting> = {};
  if (isObject(trackSettingsInput)) {
    for (const [rawKey, value] of Object.entries(trackSettingsInput)) {
      const key = normalizeTrackKey(rawKey);
      if (key === null || !isObject(value)) continue;
      const slot: TrackSetting = {};
      const color = normalizeColor(value.color);
      if (color !== undefined) slot.color = color;
      const markerShape = asMarkerShape(value.markerShape);
      if (markerShape) slot.markerShape = markerShape;
      const lineStyle = asLineStyle(value.lineStyle);
      if (lineStyle) slot.lineStyle = lineStyle;
      next[key] = slot;
    }
  }

  const applyFromMap = (
    source: Record<number, unknown> | undefined,
    assign: (slot: TrackSetting, value: unknown) => void,
  ) => {
    if (!source) return;
    for (const [rawKey, value] of Object.entries(source)) {
      const key = normalizeTrackKey(rawKey);
      if (key === null) continue;
      const slot = next[key] ?? {};
      assign(slot, value);
      next[key] = slot;
    }
  };

  applyFromMap(options.trackColors, (slot, value) => {
    if (slot.color === undefined) {
      const color = normalizeColor(value);
      if (color !== undefined) slot.color = color;
    }
  });
  applyFromMap(options.trackMarkerShapes, (slot, value) => {
    if (
      slot.markerShape === undefined
      && (value === 'rect' || value === 'diamond' || value === 'heart' || value === 'none' || value === 'emoji')
    ) {
      slot.markerShape = normalizeMarkerShape(value);
    }
  });
  applyFromMap(options.trackLineStyles, (slot, value) => {
    if (slot.lineStyle === undefined) {
      const lineStyle = asLineStyle(value);
      if (lineStyle) slot.lineStyle = lineStyle;
    }
  });

  // Synchronize trackSettings and options.trackColors / trackMarkerShapes / trackLineStyles bidirectionally
  const syncedColors: Record<number, number> = { ...(options.trackColors ?? {}) };
  const syncedMarkers: Record<number, MarkerShape> = { ...(options.trackMarkerShapes ?? {}) };
  const syncedLines: Record<number, NoteLineStyle> = { ...(options.trackLineStyles ?? {}) };

  for (const [rawKey, slot] of Object.entries(next)) {
    const key = Number(rawKey);
    if (slot.color !== undefined) syncedColors[key] = slot.color;
    if (slot.markerShape !== undefined) syncedMarkers[key] = slot.markerShape;
    if (slot.lineStyle !== undefined) syncedLines[key] = slot.lineStyle;
  }

  options.trackColors = syncedColors;
  options.trackMarkerShapes = syncedMarkers;
  options.trackLineStyles = syncedLines;

  return next;
};
