import { useEffect, useMemo } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { MidiData } from '../core/audio/MidiParser';
import type { MarkerShape, NoteLineStyle, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { TrackSetting } from '../core/settings/settingsSchema';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';
import { TRACK_COLORS_UI } from '../app/presets';

type TrackListItem = {
  index: number;
  name: string;
  color: number;
  markerShape: MarkerShape;
  lineStyle?: PreviewRenderOptions['noteLineStyle'];
};

type UseAppStateSynchronizationArgs = {
  midiData: MidiData | null;
  sourceMidiData: MidiData | null;
  trackOrder: number[];
  getResolvedTrackSetting: (trackId: number, visualIndex?: number) => TrackSetting;
  buildResolvedTrackVisualOptions: (order: number[]) => {
    trackOrderMap: Record<number, number>;
    colors: Record<number, number>;
    markerShapes: Record<number, MarkerShape>;
    lineStyles: Record<number, NoteLineStyle>;
  };
  defaultMarkerShape: MarkerShape;
  mutedTracks: Record<number, boolean>;
  soloTracks: Record<number, boolean>;
  isPlaying: boolean;
  repeatMode: boolean;
  volume: number;
  isMuted: boolean;
  options: PreviewRenderOptions;
  setOptions: Dispatch<SetStateAction<PreviewRenderOptions>>;
  setDuration: Dispatch<SetStateAction<number>>;
  optionsRef: MutableRefObject<PreviewRenderOptions>;
  midiDataRef: MutableRefObject<MidiData | null>;
  sourceMidiDataRef: MutableRefObject<MidiData | null>;
  rendererRef: MutableRefObject<VidiRendererType | null>;
  introDelayRef: MutableRefObject<number>;
  audioDurationRef: MutableRefObject<number>;
  isPlayingRef: MutableRefObject<boolean>;
  repeatModeRef: MutableRefObject<boolean>;
  volumeRef: MutableRefObject<number>;
  isMutedRef: MutableRefObject<boolean>;
  applyPreviewViewport: () => void;
};

export const useAppStateSynchronization = ({
  midiData,
  sourceMidiData,
  trackOrder,
  getResolvedTrackSetting,
  buildResolvedTrackVisualOptions,
  defaultMarkerShape,
  mutedTracks,
  soloTracks,
  isPlaying,
  repeatMode,
  volume,
  isMuted,
  options,
  setOptions,
  setDuration,
  optionsRef,
  midiDataRef,
  sourceMidiDataRef,
  rendererRef,
  introDelayRef,
  audioDurationRef,
  isPlayingRef,
  repeatModeRef,
  volumeRef,
  isMutedRef,
  applyPreviewViewport,
}: UseAppStateSynchronizationArgs) => {
  const trackList = useMemo<TrackListItem[]>(() => {
    if (!midiData || trackOrder.length === 0) return [];
    return trackOrder.map((i, visualIndex) => {
      const resolved = getResolvedTrackSetting(i);
      return {
      index: i,
      name: (midiData.trackNames[i]?.trim()) ? midiData.trackNames[i].trim() : `Track ${i + 1}`,
      color: resolved.color ?? TRACK_COLORS_UI[visualIndex % TRACK_COLORS_UI.length],
      markerShape: resolved.markerShape ?? defaultMarkerShape,
      lineStyle: resolved.lineStyle,
    };
    });
  }, [defaultMarkerShape, midiData, trackOrder, getResolvedTrackSetting]);

  useEffect(() => {
    const { trackOrderMap, colors, markerShapes, lineStyles } = buildResolvedTrackVisualOptions(trackOrder);
    setOptions(prev => ({
      ...prev,
      trackOrder: trackOrderMap,
      trackColors: colors,
      trackMarkerShapes: markerShapes,
      trackLineStyles: lineStyles,
      defaultMarkerShape,
    }));
  }, [trackOrder, defaultMarkerShape, buildResolvedTrackVisualOptions, setOptions]);

  useEffect(() => {
    const current = optionsRef.current.cameraReactionSourceTrack;
    if (trackOrder.length === 0) {
      if (current === null || current === undefined) return;
      setOptions(prev => ({ ...prev, cameraReactionSourceTrack: null }));
      return;
    }
    if (typeof current === 'number' && trackOrder.includes(current)) return;
    setOptions(prev => ({ ...prev, cameraReactionSourceTrack: trackOrder[0] }));
  }, [optionsRef, setOptions, trackOrder]);

  useEffect(() => {
    midiDataRef.current = midiData;
  }, [midiData, midiDataRef]);

  useEffect(() => {
    sourceMidiDataRef.current = sourceMidiData;
  }, [sourceMidiData, sourceMidiDataRef]);

  useEffect(() => {
    optionsRef.current = options;
    introDelayRef.current = options.introDelay;
    if (rendererRef.current) rendererRef.current.updateOptions(options);
    applyPreviewViewport();
    if (audioDurationRef.current > 0) {
      setDuration(Math.max(0, audioDurationRef.current + options.introDelay));
    }
  }, [applyPreviewViewport, audioDurationRef, introDelayRef, options, optionsRef, rendererRef, setDuration]);

  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying, isPlayingRef]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode, repeatModeRef]);
  useEffect(() => { volumeRef.current = volume; }, [volume, volumeRef]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted, isMutedRef]);

  useEffect(() => {
    const anySolo = Object.values(soloTracks).some(v => v);
    let effective: Record<number, boolean>;
    if (anySolo) {
      effective = {};
      trackList.forEach(t => {
        if (!soloTracks[t.index]) effective[t.index] = true;
      });
    } else {
      effective = mutedTracks;
    }
    setOptions(prev => ({ ...prev, mutedTracks: effective }));
  }, [mutedTracks, setOptions, soloTracks, trackList]);

  useEffect(() => {
    setOptions(prev => ({ ...prev, defaultMarkerShape }));
  }, [defaultMarkerShape, setOptions]);

  return { trackList };
};
