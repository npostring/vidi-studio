import { useCallback } from 'react';
import type { ChangeEvent, DragEvent, MutableRefObject } from 'react';
import { MidiParser, type MidiData } from '../core/audio/MidiParser';
import { safeCloseAudioContext } from '../core/audio/audioContextUtils';
import type { TrackSetting } from '../core/settings/settingsSchema';

type ImportTexts = {
  statusInvalidAudio: string;
  statusInvalidMidi: string;
  statusMidiParseError: string;
  statusAudioLoaded: (name: string) => string;
  statusMidiLoaded: (name: string, noteCount: number) => string;
  toastUploaded: (name: string) => string;
};

type UseMediaImportArgs = {
  audioFile: File | null;
  setAudioFile: (file: File) => void;
  setMidiData: (data: MidiData) => void;
  setMidiFileName: (name: string) => void;
  setTrackOrder: (updater: number[] | ((prev: number[]) => number[])) => void;
  setTrackSettings: (updater: Record<number, TrackSetting> | ((prev: Record<number, TrackSetting>) => Record<number, TrackSetting>)) => void;
  setMutedTracks: (updater: Record<number, boolean>) => void;
  setSoloTracks: (updater: Record<number, boolean>) => void;
  setSelectedTrack: (track: number | null) => void;
  setStatusMessage: (message: string) => void;
  reportError: (context: string, error: unknown) => void;
  showUploadToast: (message: string) => void;
  text: ImportTexts;
  volume: number;
  isMuted: boolean;
  duration: number;
  defaultHorizRatio: number;
  setDuration: (value: number) => void;
  setCurrentTime: (value: number) => void;
  setIsPlaying: (value: boolean) => void;
  applyHorizontalViewport: (start: number, viewDuration: number, totalDuration?: number) => void;
  fitPitchViewportToMidi: (data: MidiData) => void;
  setScrollSlider: (value: number) => void;
  setViewStartTime: (value: number) => void;
  setViewDuration: (value: number) => void;
  audioRef: MutableRefObject<HTMLAudioElement | null>;
  analyzerRef: MutableRefObject<AnalyserNode | null>;
  audioCtxRef: MutableRefObject<AudioContext | null>;
  audioUrlRef: MutableRefObject<string | null>;
  midiDataRef: MutableRefObject<MidiData | null>;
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

const isMidiFile = (file: File) => {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.mid') || lowerName.endsWith('.midi')) return true;
  const type = file.type.toLowerCase();
  return type === 'audio/midi'
    || type === 'audio/x-midi'
    || type === 'application/midi'
    || type === 'application/x-midi';
};

const getDroppedFile = (files: FileList, kind: 'audio' | 'midi') => {
  const candidates = Array.from(files);
  if (kind === 'audio') {
    return candidates.find(file => file.type.startsWith('audio/') && !isMidiFile(file)) ?? candidates[0] ?? null;
  }
  return candidates.find(isMidiFile) ?? candidates[0] ?? null;
};

export const useMediaImport = ({
  audioFile,
  setAudioFile,
  setMidiData,
  setMidiFileName,
  setTrackOrder,
  setTrackSettings,
  setMutedTracks,
  setSoloTracks,
  setSelectedTrack,
  setStatusMessage,
  reportError,
  showUploadToast,
  text,
  volume,
  isMuted,
  duration,
  defaultHorizRatio,
  setDuration,
  setCurrentTime,
  setIsPlaying,
  applyHorizontalViewport,
  fitPitchViewportToMidi,
  setScrollSlider,
  setViewStartTime,
  setViewDuration,
  audioRef,
  analyzerRef,
  audioCtxRef,
  audioUrlRef,
  midiDataRef,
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
  const processAudioFile = useCallback(async (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('audio/') || isMidiFile(file)) {
      setStatusMessage(text.statusInvalidAudio);
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const decodeCtx = new AudioContext();
      try {
        await decodeCtx.decodeAudioData(buffer);
      } finally {
        await safeCloseAudioContext(decodeCtx);
      }
    } catch (err) {
      setStatusMessage(text.statusInvalidAudio);
      reportError('Audio decode', err);
      return;
    }

    const hadAudio = !!audioFile;
    setAudioFile(file);
    if (audioRef.current) audioRef.current.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    if (audioCtxRef.current) {
      void safeCloseAudioContext(audioCtxRef.current);
      audioCtxRef.current = null;
    }

    const url = URL.createObjectURL(file);
    audioUrlRef.current = url;
    const audio = new Audio(url);
    audioRef.current = audio;

    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const source = ctx.createMediaElementSource(audio);
    const analyzer = ctx.createAnalyser();
    analyzer.fftSize = 512;
    source.connect(analyzer);
    analyzer.connect(ctx.destination);
    analyzerRef.current = analyzer;

    audio.loop = false;
    audio.preload = 'auto';
    audio.onended = () => {
      if (repeatModeRef.current) {
        videoTimeRef.current = 0;
        setCurrentTime(0);
        const delay = introDelayRef.current;
        if (delay > 0) {
          isIntroPhaseRef.current = true;
          introStartWallRef.current = performance.now();
          audio.pause();
          audio.currentTime = 0;
        } else {
          isIntroPhaseRef.current = false;
          audio.currentTime = 0;
          audio.play().catch(() => { });
        }
      } else {
        const endTime = audioDurationRef.current + introDelayRef.current;
        videoTimeRef.current = endTime;
        setCurrentTime(endTime);
        setIsPlaying(false);
      }
    };
    audio.onloadedmetadata = () => {
      const totalDuration = audio.duration + introDelayRef.current;
      audioDurationRef.current = audio.duration;
      setDuration(totalDuration);
      if (midiDataRef.current) {
        const defaultDuration = totalDuration * defaultHorizRatio;
        applyHorizontalViewport(0, defaultDuration, totalDuration);
        timelineBootstrappedRef.current = true;
      }
    };
    audio.load();
    audio.volume = isMuted ? 0 : volume;
    setStatusMessage(text.statusAudioLoaded(file.name));
    if (hadAudio) showUploadToast(text.toastUploaded(file.name));
  }, [
    analyzerRef,
    applyHorizontalViewport,
    audioCtxRef,
    audioDurationRef,
    audioFile,
    audioRef,
    audioUrlRef,
    defaultHorizRatio,
    introDelayRef,
    introStartWallRef,
    isIntroPhaseRef,
    isMuted,
    midiDataRef,
    repeatModeRef,
    setAudioFile,
    setCurrentTime,
    setDuration,
    setIsPlaying,
    setStatusMessage,
    showUploadToast,
    text,
    timelineBootstrappedRef,
    videoTimeRef,
    volume,
  ]);

  const processMidiFile = useCallback(async (file: File) => {
    if (!file) return;
    if (!isMidiFile(file)) {
      setStatusMessage(text.statusInvalidMidi);
      return;
    }
    try {
      const hadMidi = !!midiDataRef.current;
      const data = await MidiParser.parse(file);
      midiDataRef.current = data;
      setMidiData(data);
      setMidiFileName(file.name);

      fitPitchViewportToMidi(data);

      const ids = [...new Set(data.notes.map(n => n.track))].sort((a, b) => a - b);
      setTrackOrder(ids);
      setTrackSettings(prev => {
        const next: Record<number, TrackSetting> = {};
        ids.forEach((id) => {
          next[id] = {
            color: prev[id]?.color,
            markerShape: prev[id]?.markerShape,
          };
        });
        return next;
      });
      setMutedTracks({});
      setSoloTracks({});
      setSelectedTrack(null);

      const audioTotal = Math.max(0, audioDurationRef.current + introDelayRef.current);
      const midiTotal = Math.max(0, data.duration + introDelayRef.current);
      const knownTotal = Math.max(duration, audioTotal, midiTotal);
      if (knownTotal > 0) {
        const defaultDuration = knownTotal * defaultHorizRatio;
        applyHorizontalViewport(0, defaultDuration, knownTotal);
        timelineBootstrappedRef.current = true;
      } else {
        timelineBootstrappedRef.current = false;
        setScrollSlider(0);
        setViewStartTime(0);
        setViewDuration(1);
      }
      setStatusMessage(text.statusMidiLoaded(file.name, data.notes.length));
      if (hadMidi) showUploadToast(text.toastUploaded(file.name));
    } catch (err) {
      console.error('MIDI parse error:', err);
      setStatusMessage(text.statusMidiParseError);
      reportError('MIDI parse', err);
    }
  }, [
    applyHorizontalViewport,
    audioDurationRef,
    defaultHorizRatio,
    duration,
    fitPitchViewportToMidi,
    introDelayRef,
    midiDataRef,
    setMidiData,
    setMidiFileName,
    setMutedTracks,
    setScrollSlider,
    setSelectedTrack,
    setSoloTracks,
    setStatusMessage,
    reportError,
    setTrackOrder,
    setTrackSettings,
    setViewDuration,
    setViewStartTime,
    showUploadToast,
    text,
    timelineBootstrappedRef,
  ]);

  const handleAudioUpload = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processAudioFile(file);
    e.target.value = '';
  }, [processAudioFile]);

  const handleMidiUpload = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processMidiFile(file);
    e.target.value = '';
  }, [processMidiFile]);

  const handleGateDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleAudioDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setAudioDropActive(false);
    const file = getDroppedFile(e.dataTransfer.files, 'audio');
    if (!file) return;
    void processAudioFile(file);
  }, [processAudioFile, setAudioDropActive]);

  const handleMidiDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setMidiDropActive(false);
    const file = getDroppedFile(e.dataTransfer.files, 'midi');
    if (!file) return;
    void processMidiFile(file);
  }, [processMidiFile, setMidiDropActive]);

  const handlePreviewFileDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    previewDropDepthRef.current += 1;
    setPreviewFileDropActive(true);
  }, [previewDropDepthRef, setPreviewFileDropActive]);

  const handlePreviewFileDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const handlePreviewFileDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    previewDropDepthRef.current = Math.max(0, previewDropDepthRef.current - 1);
    if (previewDropDepthRef.current === 0) setPreviewFileDropActive(false);
  }, [previewDropDepthRef, setPreviewFileDropActive]);

  const handlePreviewFileDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    previewDropDepthRef.current = 0;
    setPreviewFileDropActive(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (!dropped.length) return;
    const midi = dropped.find(isMidiFile) ?? null;
    const audio = dropped.find(file => !isMidiFile(file) && file.type.startsWith('audio/')) ?? null;
    if (audio) void processAudioFile(audio);
    if (midi) void processMidiFile(midi);
    if (!audio && !midi) {
      setStatusMessage(text.statusInvalidAudio);
    }
  }, [previewDropDepthRef, processAudioFile, processMidiFile, setPreviewFileDropActive, setStatusMessage, text.statusInvalidAudio]);

  return {
    handleAudioUpload,
    handleMidiUpload,
    handleGateDragOver,
    handleAudioDrop,
    handleMidiDrop,
    handlePreviewFileDragEnter,
    handlePreviewFileDragOver,
    handlePreviewFileDragLeave,
    handlePreviewFileDrop,
    processAudioFile,
    processMidiFile,
  };
};
