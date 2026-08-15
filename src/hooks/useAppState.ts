import { useCallback, useState, useEffect } from 'react';
import type { MidiData } from '../core/audio/MidiParser';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { type AspectPreset, type ExportFormat, type ExportFps, type ShortEdgeResolution, type TrackColorSource } from '../core/settings/settingsSchema';
import { createDefaultPreviewOptions, DEFAULT_AUDIO_FADE_SECONDS, DEFAULT_VOLUME } from '../app/appConstants';
import { DEFAULT_TRACK_COLOR_SET, TRACK_COLORS_UI } from '../app/presets';
import { UI_TEXT, detectUiLang } from '../app/uiText';
import { useTrackVisualState } from './useTrackVisualState';
import { useInspectorState } from './useInspectorState';
import { useUploadToast } from './useUploadToast';

const PANE_WIDTHS_STORAGE_KEY = 'vidi.pane-widths.v1';
const DEFAULT_LEFT_PANE_WIDTH = 228;
const DEFAULT_RIGHT_PANE_WIDTH = 330;

const readPaneWidth = (value: unknown, fallback: number, min: number, max: number) => (
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
);

const readPaneWidths = () => {
  if (typeof window === 'undefined') return { left: DEFAULT_LEFT_PANE_WIDTH, right: DEFAULT_RIGHT_PANE_WIDTH };
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(PANE_WIDTHS_STORAGE_KEY) ?? 'null');
    const saved = typeof parsed === 'object' && parsed !== null ? parsed as { left?: unknown; right?: unknown } : {};
    return {
      left: readPaneWidth(saved.left, DEFAULT_LEFT_PANE_WIDTH, 188, 420),
      right: readPaneWidth(saved.right, DEFAULT_RIGHT_PANE_WIDTH, 280, 460),
    };
  } catch {
    return { left: DEFAULT_LEFT_PANE_WIDTH, right: DEFAULT_RIGHT_PANE_WIDTH };
  }
};

export function useAppState() {
  const [options, setOptions] = useState<PreviewRenderOptions>(() => createDefaultPreviewOptions());
  const [scrollSlider, setScrollSlider] = useState(0);
  const [pitchSlider, setPitchSlider] = useState(0.5);
  const [midiData, setMidiData] = useState<MidiData | null>(null);
  const [bpmOverride, setBpmOverride] = useState<number | null>(null);
  const [midiFileName, setMidiFileName] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [isMuted, setIsMuted] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(() => UI_TEXT[detectUiLang()].waitingInput);
  const [errorDialogOpen, setErrorDialogOpen] = useState(false);
  const [errorDialogTitle, setErrorDialogTitle] = useState<string | null>(null);
  const [errorDialogMessage, setErrorDialogMessage] = useState<string | null>(null);
  const [errorDialogDetails, setErrorDialogDetails] = useState<string | null>(null);
  const [colorPickerTrack, setColorPickerTrack] = useState<number | null>(null);
  const [colorPickerPos, setColorPickerPos] = useState<{ x: number; y: number } | null>(null);
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [bgPickerAdvancedOpen, setBgPickerAdvancedOpen] = useState(false);
  const trackVisualState = useTrackVisualState({ defaultColors: TRACK_COLORS_UI, initialMarkerShape: 'diamond' });
  const [midiPitchCenter, setMidiPitchCenter] = useState(64);
  const [repeatMode, setRepeatMode] = useState(false);
  const [seekHint, setSeekHint] = useState<{ dir: 'fwd' | 'bwd'; amount: number; key: number } | null>(null);
  const [playHint, setPlayHint] = useState<{ playing: boolean; key: number } | null>(null);
  const [volumeHint, setVolumeHint] = useState<{ percent: number; key: number } | null>(null);
  const inspectorState = useInspectorState();
  const [audioDropActive, setAudioDropActive] = useState(false);
  const [midiDropActive, setMidiDropActive] = useState(false);
  const [previewFileDropActive, setPreviewFileDropActive] = useState(false);
  const [allTrackColorPickerOpen, setAllTrackColorPickerOpen] = useState(false);
  const [allTrackColorAdvancedOpen, setAllTrackColorAdvancedOpen] = useState(false);
  const [trackColorAdvancedOpen, setTrackColorAdvancedOpen] = useState(false);
  const [playheadColorPickerOpen, setPlayheadColorPickerOpen] = useState(false);
  const [playheadColorAdvancedOpen, setPlayheadColorAdvancedOpen] = useState(false);
  const [particleColorPickerOpen, setParticleColorPickerOpen] = useState(false);
  const [particleColorAdvancedOpen, setParticleColorAdvancedOpen] = useState(false);
  const [trackColorSource, setTrackColorSource] = useState<TrackColorSource>('preset');
  const [customTrackColors, setCustomTrackColors] = useState<number[]>(DEFAULT_TRACK_COLOR_SET);
  const [markerEmojiPickerOpen, setMarkerEmojiPickerOpen] = useState(false);
  const [markerEmojiPickerPos, setMarkerEmojiPickerPos] = useState<{ x: number; y: number } | null>(null);
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>('16:9');
  const [shortEdgeResolution, setShortEdgeResolution] = useState<ShortEdgeResolution>(1080);
  const [exportBitrateMbps, setExportBitrateMbps] = useState<number>(24);
  const [exportFps, setExportFps] = useState<ExportFps>(60);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('mp4');
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);
  const [initialPaneWidths] = useState(readPaneWidths);
  const [leftPaneWidth, setLeftPaneWidth] = useState(initialPaneWidths.left);
  const [rightPaneWidth, setRightPaneWidth] = useState(initialPaneWidths.right);
  const [viewStartTime, setViewStartTime] = useState(0);
  const [viewDuration, setViewDuration] = useState(1);
  const [previewCanvasSize, setPreviewCanvasSize] = useState({ width: 1, height: 1 });
  const [safeAreaSize, setSafeAreaSize] = useState({ width: 1, height: 1 });
  const [exportRange, setExportRange] = useState({ start: 0, end: 0 });
  const [audioFadeEnabled, setAudioFadeEnabled] = useState(false);
  const [audioFadeDuration, setAudioFadeDuration] = useState(DEFAULT_AUDIO_FADE_SECONDS);
  const [infoTermsModalOpen, setInfoTermsModalOpen] = useState(() => typeof window !== 'undefined' && window.location.hash === '#terms');
  const [changelogModalOpen, setChangelogModalOpenState] = useState(() => typeof window !== 'undefined' && window.location.hash === '#changelog');
  const setChangelogModalOpen = useCallback((open: boolean) => {
    setChangelogModalOpenState(open);
    setInfoTermsModalOpen(false);
    if (typeof window === 'undefined') return;
    if (open) {
      if (window.location.hash !== '#changelog') {
        window.history.pushState(null, '', `${window.location.pathname}${window.location.search}#changelog`);
      }
    } else if (window.location.hash === '#changelog') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);
  
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      setInfoTermsModalOpen(hash === '#terms');
      setChangelogModalOpenState(hash === '#changelog');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const uploadToastState = useUploadToast();

  useEffect(() => {
    try {
      window.localStorage.setItem(PANE_WIDTHS_STORAGE_KEY, JSON.stringify({ left: leftPaneWidth, right: rightPaneWidth }));
    } catch {
      // Storage can be unavailable in private browsing or restricted environments.
    }
  }, [leftPaneWidth, rightPaneWidth]);

  return {
    options,
    setOptions,
    scrollSlider,
    setScrollSlider,
    pitchSlider,
    setPitchSlider,
    midiData,
    setMidiData,
    bpmOverride,
    setBpmOverride,
    midiFileName,
    setMidiFileName,
    audioFile,
    setAudioFile,
    isExporting,
    setIsExporting,
    progress,
    setProgress,
    isPlaying,
    setIsPlaying,
    currentTime,
    setCurrentTime,
    duration,
    setDuration,
    volume,
    setVolume,
    isMuted,
    setIsMuted,
    statusMessage,
    setStatusMessage,
    errorDialogOpen,
    setErrorDialogOpen,
    errorDialogTitle,
    setErrorDialogTitle,
    errorDialogMessage,
    setErrorDialogMessage,
    errorDialogDetails,
    setErrorDialogDetails,
    colorPickerTrack,
    setColorPickerTrack,
    colorPickerPos,
    setColorPickerPos,
    bgPickerOpen,
    setBgPickerOpen,
    bgPickerAdvancedOpen,
    setBgPickerAdvancedOpen,
    midiPitchCenter,
    setMidiPitchCenter,
    repeatMode,
    setRepeatMode,
    seekHint,
    setSeekHint,
    playHint,
    setPlayHint,
    volumeHint,
    setVolumeHint,
    audioDropActive,
    setAudioDropActive,
    midiDropActive,
    setMidiDropActive,
    previewFileDropActive,
    setPreviewFileDropActive,
    allTrackColorPickerOpen,
    setAllTrackColorPickerOpen,
    allTrackColorAdvancedOpen,
    setAllTrackColorAdvancedOpen,
    trackColorAdvancedOpen,
    setTrackColorAdvancedOpen,
    playheadColorPickerOpen,
    setPlayheadColorPickerOpen,
    playheadColorAdvancedOpen,
    setPlayheadColorAdvancedOpen,
    particleColorPickerOpen,
    setParticleColorPickerOpen,
    particleColorAdvancedOpen,
    setParticleColorAdvancedOpen,
    trackColorSource,
    setTrackColorSource,
    customTrackColors,
    setCustomTrackColors,
    markerEmojiPickerOpen,
    setMarkerEmojiPickerOpen,
    markerEmojiPickerPos,
    setMarkerEmojiPickerPos,
    aspectPreset,
    setAspectPreset,
    shortEdgeResolution,
    setShortEdgeResolution,
    exportBitrateMbps,
    setExportBitrateMbps,
    exportFps,
    setExportFps,
    exportFormat,
    setExportFormat,
    isPreviewMaximized,
    setIsPreviewMaximized,
    leftPaneWidth,
    setLeftPaneWidth,
    rightPaneWidth,
    setRightPaneWidth,
    viewStartTime,
    setViewStartTime,
    viewDuration,
    setViewDuration,
    previewCanvasSize,
    setPreviewCanvasSize,
    safeAreaSize,
    setSafeAreaSize,
    exportRange,
    setExportRange,
    audioFadeEnabled,
    setAudioFadeEnabled,
    audioFadeDuration,
    setAudioFadeDuration,
    ...trackVisualState,
    ...inspectorState,
    ...uploadToastState,
    infoTermsModalOpen,
    setInfoTermsModalOpen,
    changelogModalOpen,
    setChangelogModalOpen,
  };
}
