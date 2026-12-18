import { useCallback, useRef } from 'react';
import type { MutableRefObject } from 'react';
import type { PlaybackRange } from '../core/audio/audioFade';
import { MidiParser, type MidiData } from '../core/audio/MidiParser';
import { isMidiFile, mergeMidiDataAsNewTracks } from '../core/audio/midiUtils';
import type { TrackSetting } from '../core/settings/settingsSchema';
import { useAudioImport } from './useAudioImport';
import { useMediaDropHandlers } from './useMediaDropHandlers';

type ImportTexts = {
  statusInvalidAudio: string;
  statusInvalidMidi: string;
  statusMidiParseError: string;
  statusAudioLoaded: (name: string) => string;
  statusMidiLoaded: (name: string, noteCount: number) => string;
  toastUploaded: (name: string) => string;
};

type UseMediaImportArgs = {
  audioFile?: File | null;
  setAudioFile: (file: File) => void;
  setMidiData: (data: MidiData) => void;
  setMidiFileName: (name: string) => void;
  setTrackOrder: (updater: number[] | ((prev: number[]) => number[])) => void;
  setTrackSettings: (updater: Record<number, TrackSetting> | ((prev: Record<number, TrackSetting>) => Record<number, TrackSetting>)) => void;
  setStatusMessage: (message: string) => void;
  reportError: (context: string, error: unknown) => void;
  showUploadToast: (message: string) => void;
  text: ImportTexts;
  duration: number;
  defaultHorizRatio: number;
  setDuration: (value: number) => void;
  setCurrentTime: (value: number) => void;
  setIsPlaying: (value: boolean) => void;
  isPlayingRef: MutableRefObject<boolean>;
  applyHorizontalViewport: (start: number, viewDuration: number, totalDuration?: number) => void;
  fitPitchViewportToMidi: (data: MidiData) => void;
  setScrollSlider: (value: number) => void;
  setViewStartTime: (value: number) => void;
  setViewDuration: (value: number) => void;
  audioRef: MutableRefObject<HTMLAudioElement | null>;
  analyzerRef: MutableRefObject<AnalyserNode | null>;
  audioCtxRef: MutableRefObject<AudioContext | null>;
  audioGainRef: MutableRefObject<GainNode | null>;
  playbackRangeRef: MutableRefObject<PlaybackRange>;
  volumeRef: MutableRefObject<number>;
  isMutedRef: MutableRefObject<boolean>;
  audioUrlRef: MutableRefObject<string | null>;
  sourceMidiDataRef: MutableRefObject<MidiData | null>;
  isMountedRef: MutableRefObject<boolean>;
  repeatModeRef: MutableRefObject<boolean>;
  introDelayRef: MutableRefObject<number>;
  audioDurationRef: MutableRefObject<number>;
  videoTimeRef: MutableRefObject<number>;
  isIntroPhaseRef: MutableRefObject<boolean>;
  introStartWallRef: MutableRefObject<number>;
  timelineBootstrappedRef: MutableRefObject<boolean>;
  previewDropDepthRef: MutableRefObject<number>;
  setAudioDropActive: (value: boolean) => void;
  setMidiDropActive: (value: boolean) => void;
  setPreviewFileDropActive: (value: boolean) => void;
};

const joinMidiFileNames = (files: File[]) => files.map(file => file.name).join(', ');

export const useMediaImport = ({
  setAudioFile,
  setMidiData,
  setMidiFileName,
  setTrackOrder,
  setTrackSettings,
  setStatusMessage,
  reportError,
  showUploadToast,
  text,
  duration,
  defaultHorizRatio,
  setDuration,
  setCurrentTime,
  setIsPlaying,
  isPlayingRef,
  applyHorizontalViewport,
  fitPitchViewportToMidi,
  setScrollSlider,
  setViewStartTime,
  setViewDuration,
  audioRef,
  analyzerRef,
  audioCtxRef,
  audioGainRef,
  playbackRangeRef,
  volumeRef,
  isMutedRef,
  audioUrlRef,
  sourceMidiDataRef,
  isMountedRef,
  repeatModeRef,
  introDelayRef,
  audioDurationRef,
  videoTimeRef,
  isIntroPhaseRef,
  introStartWallRef,
  timelineBootstrappedRef,
  previewDropDepthRef,
  setAudioDropActive,
  setMidiDropActive,
  setPreviewFileDropActive,
}: UseMediaImportArgs) => {
  const midiImportChainRef = useRef<Promise<void>>(Promise.resolve());

  const { processAudioFile } = useAudioImport({
    setAudioFile,
    setStatusMessage,
    reportError,
    showUploadToast,
    text,
    defaultHorizRatio,
    setDuration,
    setCurrentTime,
    setIsPlaying,
    isPlayingRef,
    applyHorizontalViewport,
    audioRef,
    analyzerRef,
    audioCtxRef,
    audioGainRef,
    playbackRangeRef,
    volumeRef,
    isMutedRef,
    audioUrlRef,
    sourceMidiDataRef,
    isMountedRef,
    repeatModeRef,
    introDelayRef,
    audioDurationRef,
    videoTimeRef,
    isIntroPhaseRef,
    introStartWallRef,
    timelineBootstrappedRef,
  });

  const processMidiFile = useCallback((file: File, opts: { suppressToast?: boolean } = {}): Promise<boolean> => {
    if (!file) return Promise.resolve(false);
    if (!isMidiFile(file)) {
      setStatusMessage(text.statusInvalidMidi);
      return Promise.resolve(false);
    }

    let result = false;
    const job = midiImportChainRef.current.then(async () => {
      try {
        const hadMidi = Boolean(sourceMidiDataRef.current);
        const data = await MidiParser.parse(file);
        if (!isMountedRef.current) return;
        const mergedData = mergeMidiDataAsNewTracks(sourceMidiDataRef.current, data);
        sourceMidiDataRef.current = mergedData;
        setMidiData(mergedData);
        setMidiFileName(file.name);

        if (!hadMidi) fitPitchViewportToMidi(mergedData);

        const ids = [...new Set(mergedData.notes.map(n => n.track))].sort((a, b) => a - b);
        setTrackOrder(prev => (prev.length === 0 ? ids : [...new Set([...prev, ...ids])]));
        setTrackSettings(prev => {
          const next: Record<number, TrackSetting> = { ...prev };
          ids.forEach(id => {
            if (!next[id]) next[id] = {};
          });
          return next;
        });

        const audioTotal = audioDurationRef.current > 0 ? Math.max(0, audioDurationRef.current + introDelayRef.current) : 0;
        const midiTotal = Math.max(0, mergedData.duration + introDelayRef.current);
        const knownTotal = Math.max(duration, audioTotal, midiTotal);
        if (knownTotal > 0) setDuration(knownTotal);
        if (!hadMidi) {
          if (knownTotal > 0) {
            applyHorizontalViewport(0, knownTotal * defaultHorizRatio, knownTotal);
            timelineBootstrappedRef.current = true;
          } else {
            timelineBootstrappedRef.current = false;
            setScrollSlider(0);
            setViewStartTime(0);
            setViewDuration(1);
          }
        }

        setStatusMessage(text.statusMidiLoaded(file.name, mergedData.notes.length));
        if (hadMidi && !opts.suppressToast) showUploadToast(text.toastUploaded(file.name));
        result = true;
      } catch (err) {
        if (!isMountedRef.current) return;
        console.error('MIDI parse error:', err);
        setStatusMessage(text.statusMidiParseError);
        reportError('MIDI parse', err);
      }
    });

    midiImportChainRef.current = job.catch(() => {});
    return job.then(() => result);
  }, [
    applyHorizontalViewport,
    audioDurationRef,
    defaultHorizRatio,
    duration,
    fitPitchViewportToMidi,
    introDelayRef,
    isMountedRef,
    reportError,
    setDuration,
    setMidiData,
    setMidiFileName,
    setScrollSlider,
    setStatusMessage,
    setTrackOrder,
    setTrackSettings,
    setViewDuration,
    setViewStartTime,
    showUploadToast,
    sourceMidiDataRef,
    text,
    timelineBootstrappedRef,
  ]);

  const processMidiBatch = useCallback(async (allCandidates: File[]) => {
    if (!allCandidates.length) return;
    const validFiles = allCandidates.filter(isMidiFile);
    if (validFiles.length === 0) {
      setStatusMessage(text.statusInvalidMidi);
      return;
    }
    const hadMidiBeforeBatch = Boolean(sourceMidiDataRef.current);
    const loadedFiles: File[] = [];
    for (const file of validFiles) {
      if (await processMidiFile(file, { suppressToast: validFiles.length > 1 })) {
        loadedFiles.push(file);
      }
    }
    if (!isMountedRef.current) return;
    if (validFiles.length > 1 && loadedFiles.length > 0) {
      const joined = joinMidiFileNames(loadedFiles);
      setMidiFileName(joined);
      if (hadMidiBeforeBatch) showUploadToast(text.toastUploaded(joined));
    }
  }, [isMountedRef, processMidiFile, setMidiFileName, setStatusMessage, showUploadToast, sourceMidiDataRef, text]);

  const dropHandlers = useMediaDropHandlers({
    processAudioFile,
    processMidiBatch,
    previewDropDepthRef,
    setAudioDropActive,
    setMidiDropActive,
    setPreviewFileDropActive,
    setStatusMessage,
    invalidAudioMessage: text.statusInvalidAudio,
  });

  return {
    ...dropHandlers,
    processAudioFile,
    processMidiFile,
  };
};
