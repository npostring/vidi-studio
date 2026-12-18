import { useEffect, useMemo } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { TRACK_COLORS_UI } from '../app/presets';
import type { MidiData } from '../core/audio/MidiParser';
import type { MarkerShape, NoteLineStyle, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';
import type { TrackSetting } from '../core/settings/settingsSchema';

type TrackListItem = {
  index: number;
  name: string;
  color: number;
  markerShape: MarkerShape;
  lineStyle?: PreviewRenderOptions['noteLineStyle'];
};

const shallowEqualRecord = <V>(
  a: Record<number, V> | undefined,
  b: Record<number, V> | undefined,
): boolean => {
  if (a === b) return true;
  if (!a || !b) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    const numKey = Number(key);
    if (a[numKey] !== b[numKey]) return false;
  }
  return true;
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
      const resolved = getResolvedTrackSetting(i, visualIndex);
      return {
        index: i,
        name: midiData.trackNames[i]?.trim() ? midiData.trackNames[i].trim() : `Track ${i + 1}`,
        color: resolved.color ?? TRACK_COLORS_UI[visualIndex % TRACK_COLORS_UI.length],
        markerShape: resolved.markerShape ?? defaultMarkerShape,
        lineStyle: resolved.lineStyle,
      };
    });
  }, [defaultMarkerShape, getResolvedTrackSetting, midiData, trackOrder]);

  useEffect(() => {
    // Do not overwrite restored trackColors/etc. with empty objects while no MIDI is loaded (trackOrder is empty)
    if (trackOrder.length === 0) {
      setOptions(prev => (
        prev.defaultMarkerShape === defaultMarkerShape
          ? prev
          : { ...prev, defaultMarkerShape }
      ));
      return;
    }
    const { trackOrderMap, colors, markerShapes, lineStyles } = buildResolvedTrackVisualOptions(trackOrder);
    setOptions(prev => {
      if (
        prev.defaultMarkerShape === defaultMarkerShape
        && shallowEqualRecord(prev.trackOrder, trackOrderMap)
        && shallowEqualRecord(prev.trackColors, colors)
        && shallowEqualRecord(prev.trackMarkerShapes, markerShapes)
        && shallowEqualRecord(prev.trackLineStyles, lineStyles)
      ) {
        return prev;
      }
      return {
        ...prev,
        trackOrder: trackOrderMap,
        trackColors: colors,
        trackMarkerShapes: markerShapes,
        trackLineStyles: lineStyles,
        defaultMarkerShape,
      };
    });
  }, [buildResolvedTrackVisualOptions, defaultMarkerShape, setOptions, trackOrder]);

  useEffect(() => {
    // Only correct a missing sourceTrack to the first valid track once MIDI is loaded and trackOrder is finalized
    if (trackOrder.length === 0) return;
    setOptions(prev => {
      const current = prev.cameraReactionSourceTrack;
      if (typeof current === 'number' && trackOrder.includes(current)) return prev;
      return { ...prev, cameraReactionSourceTrack: trackOrder[0] };
    });
  }, [setOptions, trackOrder]);

  useEffect(() => {
    midiDataRef.current = midiData;
  }, [midiData, midiDataRef]);

  useEffect(() => {
    sourceMidiDataRef.current = sourceMidiData;
  }, [sourceMidiData, sourceMidiDataRef]);

  useEffect(() => {
    optionsRef.current = options;
    introDelayRef.current = options.introDelay;
    rendererRef.current?.updateOptions(options);
    applyPreviewViewport();
  }, [applyPreviewViewport, introDelayRef, options, optionsRef, rendererRef]);

  useEffect(() => {
    const audioDur = audioDurationRef.current;
    const midiDur = midiData?.duration ?? 0;
    const mediaDur = Math.max(audioDur, midiDur);
    if (mediaDur > 0) {
      setDuration(Math.max(0, mediaDur + options.introDelay));
    }
  }, [audioDurationRef, midiData?.duration, options.introDelay, setDuration]);

  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying, isPlayingRef]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode, repeatModeRef]);
  useEffect(() => { volumeRef.current = volume; }, [volume, volumeRef]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted, isMutedRef]);

  useEffect(() => {
    if (trackOrder.length === 0) return;
    const anySolo = Object.values(soloTracks).some(Boolean);
    const effective: Record<number, boolean> = {};
    if (anySolo) {
      trackOrder.forEach(trackId => {
        if (!soloTracks[trackId]) effective[trackId] = true;
      });
    } else {
      Object.entries(mutedTracks).forEach(([id, muted]) => {
        if (muted) effective[Number(id)] = true;
      });
    }
    setOptions(prev => (
      shallowEqualRecord(prev.mutedTracks, effective)
        ? prev
        : { ...prev, mutedTracks: effective }
    ));
  }, [mutedTracks, setOptions, soloTracks, trackOrder]);

  return { trackList };
};
