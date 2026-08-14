import { useRef } from 'react';
import type { MidiData } from '../core/audio/MidiParser';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { VidiRenderer as VidiRendererType } from '../core/engine/VidiRenderer';
import { DEFAULT_VOLUME } from '../app/appConstants';
import type { PlaybackRange } from '../core/audio/audioFade';

type PreviewLayoutRef = { canvasW: number; canvasH: number; safeW: number; safeH: number };

export function useAppRefs(options: PreviewRenderOptions) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<VidiRendererType | null>(null);
  const backgroundImageFileRef = useRef<File | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const midiDataRef = useRef<MidiData | null>(null);
  const sourceMidiDataRef = useRef<MidiData | null>(null);
  const optionsRef = useRef<PreviewRenderOptions>(options);
  const playbackSeekRef = useRef<HTMLDivElement>(null);
  const verticalRangeRef = useRef<HTMLDivElement>(null);
  const audioUrlRef = useRef<string | null>(null);
  const introDelayRef = useRef(0);
  const videoTimeRef = useRef(0);
  const isIntroPhaseRef = useRef(false);
  const introStartWallRef = useRef(0);
  const isPlayingRef = useRef(false);
  const repeatModeRef = useRef(false);
  const audioDurationRef = useRef(0);
  const playbackRangeRef = useRef<PlaybackRange>({ start: 0, end: 0, fadeIn: 0, fadeOut: 0 });
  const togglePlayRef = useRef<(() => void) | null>(null);
  const playHintTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioGainRef = useRef<GainNode | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const appShellRef = useRef<HTMLDivElement>(null);
  const bgColorControlRef = useRef<HTMLDivElement>(null);
  const allTrackColorControlRef = useRef<HTMLDivElement>(null);
  const playheadColorControlRef = useRef<HTMLDivElement>(null);
  const particleColorControlRef = useRef<HTMLDivElement>(null);
  const markerControlRef = useRef<HTMLDivElement>(null);
  const presetControlRef = useRef<HTMLDivElement>(null);
  const markerEmojiPickerRef = useRef<HTMLDivElement>(null);
  const selectedTrackRef = useRef<number | null>(null);
  const volumeRef = useRef(DEFAULT_VOLUME);
  const isMutedRef = useRef(false);
  const scrollSliderRef = useRef(0);
  const viewDurationRef = useRef(1);
  const midiPitchCenterRef = useRef(64);
  const pitchSliderRef = useRef(0.5);
  const seekHintTimerRef = useRef<number | null>(null);
  const volumeHintTimerRef = useRef<number | null>(null);
  const previewRafRef = useRef<number | null>(null);
  const timelineBootstrappedRef = useRef(false);
  const previewResizeRafRef = useRef<number | null>(null);
  const previewLayoutRef = useRef<PreviewLayoutRef | null>(null);
  const isMountedRef = useRef(true);
  const viewportSizeRef = useRef({ width: 0, height: 0 });
  const previewClickTimerRef = useRef<number | null>(null);
  const previewDropDepthRef = useRef(0);
  const currentTimeUiLastUpdateRef = useRef(0);
  const dragTrackIdRef = useRef<number | null>(null);

  return {
    canvasRef,
    rendererRef,
    backgroundImageFileRef,
    audioRef,
    analyzerRef,
    midiDataRef,
    sourceMidiDataRef,
    optionsRef,
    playbackSeekRef,
    verticalRangeRef,
    audioUrlRef,
    introDelayRef,
    videoTimeRef,
    isIntroPhaseRef,
    introStartWallRef,
    isPlayingRef,
    repeatModeRef,
    audioDurationRef,
    playbackRangeRef,
    togglePlayRef,
    playHintTimerRef,
    audioCtxRef,
    audioGainRef,
    previewRef,
    appShellRef,
    bgColorControlRef,
    allTrackColorControlRef,
    playheadColorControlRef,
    particleColorControlRef,
    markerControlRef,
    presetControlRef,
    markerEmojiPickerRef,
    selectedTrackRef,
    volumeRef,
    isMutedRef,
    scrollSliderRef,
    viewDurationRef,
    midiPitchCenterRef,
    pitchSliderRef,
    seekHintTimerRef,
    volumeHintTimerRef,
    previewRafRef,
    timelineBootstrappedRef,
    previewResizeRafRef,
    previewLayoutRef,
    isMountedRef,
    viewportSizeRef,
    previewClickTimerRef,
    previewDropDepthRef,
    currentTimeUiLastUpdateRef,
    dragTrackIdRef,
  };
}
