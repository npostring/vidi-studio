import { useCallback, useRef } from 'react';
import type { ChangeEvent, DragEvent, MutableRefObject } from 'react';
import { MidiParser, type MidiData } from '../core/audio/MidiParser';
import { isPlaybackAbortError, safeCloseAudioContext } from '../core/audio/audioContextUtils';
import type { PlaybackRange } from '../core/audio/audioFade';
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

const isMidiFile = (file: File) => {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.mid') || lowerName.endsWith('.midi')) return true;
  const type = file.type.toLowerCase();
  return type === 'audio/midi'
    || type === 'audio/x-midi'
    || type === 'application/midi'
    || type === 'application/x-midi';
};

const isAudioFile = (file: File) => {
  if (isMidiFile(file)) return false;
  const lowerName = file.name.toLowerCase();
  return file.type.toLowerCase().startsWith('audio/')
    || /\.(aac|flac|m4a|mp3|ogg|wav)$/.test(lowerName);
};

const cleanupAudioElement = (audio: HTMLAudioElement | null) => {
  if (!audio) return;
  audio.pause();
  audio.onended = null;
  audio.onloadedmetadata = null;
  audio.onerror = null;
  audio.src = '';
};

const getDroppedAudioFile = (files: FileList) => {
  const candidates = Array.from(files);
  return candidates.find(isAudioFile) ?? candidates[0] ?? null;
};

const joinMidiFileNames = (files: File[]) => files.map(file => file.name).join(', ');

type ProcessMidiOptions = {
  suppressToast?: boolean;
};

const mergeMidiDataAsNewTracks = (base: MidiData | null, incoming: MidiData): MidiData => {
  if (!base) return incoming;

  const existingTrackIds = new Set<number>(base.notes.map(note => note.track));
  base.pitchBend.forEach((_, trackId) => existingTrackIds.add(trackId));
  base.cc1.forEach((_, trackId) => existingTrackIds.add(trackId));
  if (base.trackNames.length > 0) existingTrackIds.add(base.trackNames.length - 1);
  const baseMaxTrackId = existingTrackIds.size > 0 ? Math.max(...existingTrackIds) : -1;
  const offset = baseMaxTrackId + 1;

  const remappedNotes = incoming.notes.map(note => ({
    ...note,
    track: note.track + offset,
  }));

  const remappedPitchBend = new Map(base.pitchBend);
  incoming.pitchBend.forEach((events, trackId) => {
    remappedPitchBend.set(trackId + offset, events);
  });

  const remappedCc1 = new Map(base.cc1);
  incoming.cc1.forEach((events, trackId) => {
    remappedCc1.set(trackId + offset, events);
  });

  const mergedTrackNames = [...base.trackNames];
  incoming.trackNames.forEach((name, trackId) => {
    mergedTrackNames[trackId + offset] = name;
  });

  const hasBaseNotes = base.notes.length > 0;
  const hasIncomingNotes = incoming.notes.length > 0;
  const pitchMin = hasBaseNotes && hasIncomingNotes
    ? Math.min(base.pitchMin, incoming.pitchMin)
    : hasBaseNotes
      ? base.pitchMin
      : incoming.pitchMin;
  const pitchMax = hasBaseNotes && hasIncomingNotes
    ? Math.max(base.pitchMax, incoming.pitchMax)
    : hasBaseNotes
      ? base.pitchMax
      : incoming.pitchMax;

  return {
    ...base,
    notes: [...base.notes, ...remappedNotes].sort((a, b) => a.time - b.time),
    pitchBend: remappedPitchBend,
    cc1: remappedCc1,
    duration: Math.max(base.duration, incoming.duration),
    trackNames: mergedTrackNames,
    pitchMin,
    pitchMax,
  };
};

export const useMediaImport = ({
  audioFile,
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
  const audioImportGenerationRef = useRef(0);

  const processAudioFile = useCallback(async (file: File) => {
    if (!file) return;
    if (!isAudioFile(file)) {
      setStatusMessage(text.statusInvalidAudio);
      return;
    }

    const generation = ++audioImportGenerationRef.current;
    const isCurrentImport = () => isMountedRef.current && audioImportGenerationRef.current === generation;

    try {
      const buffer = await file.arrayBuffer();
      if (!isCurrentImport()) return;
      // Prefer OfflineAudioContext for decoding checks to respect Safari's strict hardware AudioContext limit
      if (typeof OfflineAudioContext !== 'undefined') {
        const offlineCtx = new OfflineAudioContext(1, 1, 48_000);
        await offlineCtx.decodeAudioData(buffer);
      } else {
        const decodeCtx = new AudioContext();
        try {
          await decodeCtx.decodeAudioData(buffer);
        } finally {
          await safeCloseAudioContext(decodeCtx);
        }
      }
    } catch (err) {
      if (!isCurrentImport()) return;
      setStatusMessage(text.statusInvalidAudio);
      reportError('Audio decode', err);
      return;
    }
    if (!isCurrentImport()) return;

    const hadAudio = !!audioFile;
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    let ctx: AudioContext | null = null;
    let analyzer: AnalyserNode | null = null;
    let gain: GainNode | null = null;
    try {
      ctx = new AudioContext();
      const source = ctx.createMediaElementSource(audio);
      analyzer = ctx.createAnalyser();
      gain = ctx.createGain();
      analyzer.fftSize = 512;
      source.connect(analyzer);
      analyzer.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.value = isMutedRef.current ? 0 : volumeRef.current;

      audio.loop = false;
      audio.preload = 'auto';
      audio.onended = () => {
        if (!isMountedRef.current || audioRef.current !== audio) return;
        const rangeStart = Math.max(0, playbackRangeRef.current.start);
        const rawRangeEnd = Math.max(0, playbackRangeRef.current.end);
        const hasRange = rangeStart > 0 || rawRangeEnd > rangeStart;
        const rangeEnd = hasRange
          ? Math.max(rangeStart, rawRangeEnd || audioDurationRef.current + introDelayRef.current)
          : 0;
        if (repeatModeRef.current) {
          const loopStart = hasRange ? rangeStart : 0;
          videoTimeRef.current = loopStart;
          setCurrentTime(loopStart);
          const delay = introDelayRef.current;
          if (loopStart < delay) {
            isIntroPhaseRef.current = true;
            introStartWallRef.current = performance.now() - loopStart * 1000;
            audio.pause();
            audio.currentTime = 0;
          } else {
            isIntroPhaseRef.current = false;
            if (audioCtxRef.current && audioCtxRef.current.state !== 'running') {
              void audioCtxRef.current.resume().catch(() => {});
            }
            audio.currentTime = Math.max(0, loopStart - delay);
            audio.play().catch(err => {
              if (isPlaybackAbortError(err) || !isMountedRef.current) return;
              isPlayingRef.current = false;
              setIsPlaying(false);
              reportError('Playback repeat', err);
            });
          }
        } else {
          const endTime = hasRange
            ? rangeEnd
            : Math.max(0, audioDurationRef.current + introDelayRef.current);
          videoTimeRef.current = endTime;
          setCurrentTime(endTime);
          isPlayingRef.current = false;
          setIsPlaying(false);
        }
      };
      audio.onloadedmetadata = () => {
        if (!isMountedRef.current || audioRef.current !== audio) return;
        if (!Number.isFinite(audio.duration) || audio.duration < 0) return;
        const totalDuration = Math.max(0, audio.duration + introDelayRef.current);
        audioDurationRef.current = audio.duration;
        setDuration(totalDuration);
        if (sourceMidiDataRef.current) {
          const defaultDuration = totalDuration * defaultHorizRatio;
          applyHorizontalViewport(0, defaultDuration, totalDuration);
          timelineBootstrappedRef.current = true;
        }
      };
      audio.volume = 1;
      if (!isCurrentImport()) {
        cleanupAudioElement(audio);
        await safeCloseAudioContext(ctx);
        URL.revokeObjectURL(url);
        return;
      }

      // Stop previous playback cleanly before replacing audio to avoid inconsistent state
      isIntroPhaseRef.current = false;
      isPlayingRef.current = false;
      setIsPlaying(false);
      videoTimeRef.current = 0;
      setCurrentTime(0);

      cleanupAudioElement(audioRef.current);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      if (audioCtxRef.current) void safeCloseAudioContext(audioCtxRef.current);
      audioUrlRef.current = url;
      audioRef.current = audio;
      audioCtxRef.current = ctx;
      analyzerRef.current = analyzer;
      audioGainRef.current = gain;
      setAudioFile(file);
      audio.load();
    } catch (err) {
      cleanupAudioElement(audio);
      if (ctx) await safeCloseAudioContext(ctx);
      URL.revokeObjectURL(url);
      if (audioRef.current === audio) audioRef.current = null;
      if (analyzerRef.current === analyzer) analyzerRef.current = null;
      if (audioCtxRef.current === ctx) audioCtxRef.current = null;
      if (audioGainRef.current === gain) audioGainRef.current = null;
      if (audioUrlRef.current === url) audioUrlRef.current = null;
      if (!isCurrentImport()) return;
      setStatusMessage(text.statusInvalidAudio);
      reportError('Audio setup', err);
      return;
    }

    setStatusMessage(text.statusAudioLoaded(file.name));
    if (hadAudio) showUploadToast(text.toastUploaded(file.name));
  }, [
    analyzerRef,
    applyHorizontalViewport,
    audioCtxRef,
    audioGainRef,
    audioDurationRef,
    audioFile,
    audioRef,
    audioUrlRef,
    defaultHorizRatio,
    introDelayRef,
    introStartWallRef,
    isIntroPhaseRef,
    isPlayingRef,
    isMutedRef,
    isMountedRef,
    playbackRangeRef,
    repeatModeRef,
    setAudioFile,
    setCurrentTime,
    setDuration,
    setIsPlaying,
    setStatusMessage,
    reportError,
    showUploadToast,
    text,
    timelineBootstrappedRef,
    videoTimeRef,
    volumeRef,
    sourceMidiDataRef,
  ]);

  const processMidiFile = useCallback(async (file: File, opts: ProcessMidiOptions = {}): Promise<boolean> => {
    if (!file) return false;
    if (!isMidiFile(file)) {
      setStatusMessage(text.statusInvalidMidi);
      return false;
    }
    try {
      const hadMidi = !!sourceMidiDataRef.current;
      const data = await MidiParser.parse(file);
      if (!isMountedRef.current) return false;
      const mergedData = mergeMidiDataAsNewTracks(sourceMidiDataRef.current, data);
      sourceMidiDataRef.current = mergedData;
      setMidiData(mergedData);
      setMidiFileName(file.name);

      if (!hadMidi) {
        fitPitchViewportToMidi(mergedData);
      }

      const ids = [...new Set(mergedData.notes.map(n => n.track))].sort((a, b) => a - b);
      setTrackOrder(prev => {
        if (prev.length === 0) return ids;
        const merged = [...new Set([...prev, ...ids])];
        merged.sort((a, b) => a - b);
        return merged;
      });
      setTrackSettings(prev => {
        const next: Record<number, TrackSetting> = { ...prev };
        ids.forEach((id) => {
          if (next[id]) return;
          next[id] = {};
        });
        return next;
      });

      const audioTotal = Math.max(0, audioDurationRef.current + introDelayRef.current);
      const midiTotal = Math.max(0, mergedData.duration + introDelayRef.current);
      const knownTotal = Math.max(duration, audioTotal, midiTotal);
      if (!hadMidi) {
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
      } else if (knownTotal > duration) {
        setDuration(knownTotal);
      }
      setStatusMessage(text.statusMidiLoaded(file.name, mergedData.notes.length));
      if (hadMidi && !opts.suppressToast) showUploadToast(text.toastUploaded(file.name));
      return true;
    } catch (err) {
      if (!isMountedRef.current) return false;
      console.error('MIDI parse error:', err);
      setStatusMessage(text.statusMidiParseError);
      reportError('MIDI parse', err);
      return false;
    }
  }, [
    applyHorizontalViewport,
    audioDurationRef,
    defaultHorizRatio,
    duration,
    fitPitchViewportToMidi,
    introDelayRef,
    isMountedRef,
    setMidiData,
    setMidiFileName,
    setScrollSlider,
    setStatusMessage,
    reportError,
    setTrackOrder,
    setTrackSettings,
    setDuration,
    setViewDuration,
    setViewStartTime,
    showUploadToast,
    text,
    timelineBootstrappedRef,
    sourceMidiDataRef,
  ]);

  const handleAudioUpload = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processAudioFile(file);
    e.target.value = '';
  }, [processAudioFile]);

  const processMidiBatch = useCallback(async (files: File[]) => {
    if (!files.length) return;
    const hadMidiBeforeBatch = !!sourceMidiDataRef.current;
    const loadedFiles: File[] = [];
    for (const file of files) {
      if (await processMidiFile(file, { suppressToast: files.length > 1 })) {
        loadedFiles.push(file);
      }
    }
    if (!isMountedRef.current) return;
    if (files.length > 1 && loadedFiles.length > 0) {
      const joined = joinMidiFileNames(loadedFiles);
      setMidiFileName(joined);
      if (hadMidiBeforeBatch) showUploadToast(text.toastUploaded(joined));
    }
  }, [isMountedRef, processMidiFile, setMidiFileName, showUploadToast, sourceMidiDataRef, text]);

  const handleMidiUpload = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const files = input.files ? Array.from(input.files).filter(isMidiFile) : [];
    input.value = '';
    await processMidiBatch(files);
  }, [processMidiBatch]);

  const handleGateDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleAudioDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setAudioDropActive(false);
    const file = getDroppedAudioFile(e.dataTransfer.files);
    if (!file) return;
    void processAudioFile(file);
  }, [processAudioFile, setAudioDropActive]);

  const handleMidiDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setMidiDropActive(false);
    const files = Array.from(e.dataTransfer.files).filter(isMidiFile);
    void processMidiBatch(files);
  }, [processMidiBatch, setMidiDropActive]);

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
    const midis = dropped.filter(isMidiFile);
    const audio = dropped.find(isAudioFile) ?? null;
    if (audio) void processAudioFile(audio);
    if (midis.length > 0) void processMidiBatch(midis);
    if (!audio && midis.length === 0) {
      setStatusMessage(text.statusInvalidAudio);
    }
  }, [previewDropDepthRef, processAudioFile, processMidiBatch, setPreviewFileDropActive, setStatusMessage, text]);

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
