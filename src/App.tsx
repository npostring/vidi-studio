import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import './App.css'
import { VidiRenderer } from './core/engine/VidiRenderer'
import type { RenderOptions } from './core/engine/VidiRenderer'
import { MidiParser } from './core/audio/MidiParser'
import type { MidiData } from './core/audio/MidiParser'

const TRACK_COLORS_UI = [
  0x06b6d4, 0xf97316, 0x8b5cf6, 0x22c55e,
  0xec4899, 0x3b82f6, 0xeab308, 0xef4444,
  0x14b8a6, 0xd946ef, 0x84cc16, 0xf43f5e,
  0x0ea5e9, 0xa855f7, 0xfb923c, 0x64748b,
];

const COLOR_PICKER_PALETTE = [
  0x06b6d4, 0x22d3ee, 0x0ea5e9, 0x3b82f6,
  0x6366f1, 0x8b5cf6, 0xa855f7, 0xd946ef,
  0xec4899, 0xf43f5e, 0xef4444, 0xf97316,
  0xfb923c, 0xeab308, 0x84cc16, 0x22c55e,
];

const BG_PALETTE = [
  0x0c111d, 0x000000, 0x1e293b, 0x0f172a,
  0x111827, 0x18181b, 0x27272a, 0x020617,
];

const toHexColor = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

function App() {
  const [options, setOptions] = useState<RenderOptions>({
    width: 1280, height: 720, fps: 60,
    backgroundColor: 0x0c111d,
    scrollSpeed: 1.0,
    particleAmount: 50,
    introDelay: 0,
    trackColors: {},
    noteHeight: 20,
    perspectiveAmount: 0.5,
    pitchMin: 23,
    pitchMax: 105,
  });

  const [scrollSlider, setScrollSlider] = useState(0);
  const [pitchSlider, setPitchSlider] = useState(0.5);
  const [midiData, setMidiData] = useState<MidiData | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Waiting for input…');
  const [colorPickerTrack, setColorPickerTrack] = useState<number | null>(null);
  const [colorPickerPos, setColorPickerPos] = useState<{ x: number; y: number } | null>(null);
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [mutedTracks, setMutedTracks] = useState<Record<number, boolean>>({});
  const [soloTracks, setSoloTracks] = useState<Record<number, boolean>>({});
  const [expandedTracks, setExpandedTracks] = useState<Record<number, boolean>>({});
  const [markerShape, setMarkerShape] = useState<'rect' | 'diamond' | 'heart' | 'none'>('diamond');
  const [midiPitchCenter, setMidiPitchCenter] = useState(64);
  const [repeatMode, setRepeatMode] = useState(false);
  const [trackOrder, setTrackOrder] = useState<number[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<number | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [seekHint, setSeekHint] = useState<{ dir: 'fwd' | 'bwd'; amount: number; key: number } | null>(null);
  const [playHint, setPlayHint] = useState<{ playing: boolean; key: number } | null>(null);

  const canvasRef      = useRef<HTMLCanvasElement>(null);
  const rendererRef    = useRef<VidiRenderer | null>(null);
  const audioRef       = useRef<HTMLAudioElement | null>(null);
  const analyzerRef    = useRef<AnalyserNode | null>(null);
  const midiDataRef    = useRef<MidiData | null>(null);
  const optionsRef     = useRef<RenderOptions>(options);
  const isInitializing = useRef(false);
  const rafIdRef       = useRef(0);
  const seekbarRef     = useRef<HTMLDivElement>(null);
  const audioUrlRef    = useRef<string | null>(null);
  const introDelayRef  = useRef(0);
  const videoTimeRef   = useRef(0);
  const isIntroPhaseRef = useRef(false);
  const introStartWallRef = useRef(0);
  const isPlayingRef   = useRef(false);
  const repeatModeRef  = useRef(false);
  const audioDurationRef = useRef(0);
  const togglePlayRef  = useRef<(() => void) | null>(null);
  const playHintTimerRef = useRef<number | null>(null);
  const audioCtxRef    = useRef<AudioContext | null>(null);
  const previewRef     = useRef<HTMLDivElement>(null);
  const selectedTrackRef = useRef<number | null>(null);
  const scrollSliderRef  = useRef(0);
  const midiPitchCenterRef = useRef(64);
  const pitchSliderRef   = useRef(0.5);
  const seekHintTimerRef = useRef<number | null>(null);

  // Derive track list in user-specified visual order (closest first → farthest last)
  const trackList = useMemo(() => {
    if (!midiData || trackOrder.length === 0) return [];
    return trackOrder.map(i => ({
      index: i,
      name: (midiData.trackNames[i]?.trim()) ? midiData.trackNames[i].toUpperCase() : `TRACK ${i + 1}`,
      color: options.trackColors?.[i] ?? TRACK_COLORS_UI[i % TRACK_COLORS_UI.length],
    }));
  }, [midiData, trackOrder, options.trackColors]);

  // Sync trackOrder → options as a map (MIDI track id → visual order index)
  useEffect(() => {
    const map: Record<number, number> = {};
    trackOrder.forEach((id, idx) => { map[id] = idx; });
    setOptions(prev => ({ ...prev, trackOrder: map }));
  }, [trackOrder]);

  useEffect(() => { midiDataRef.current = midiData; }, [midiData]);

  useEffect(() => {
    optionsRef.current = options;
    introDelayRef.current = options.introDelay;
    if (rendererRef.current) rendererRef.current.updateOptions(options);
    // Duration display follows audio duration + intro delay
    if (audioDurationRef.current > 0) {
      setDuration(audioDurationRef.current + options.introDelay);
    }
  }, [options]);

  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);

  // Sync mutedTracks/soloTracks to options (solo wins if any track is soloed)
  useEffect(() => {
    const anySolo = Object.values(soloTracks).some(v => v);
    let effective: Record<number, boolean>;
    if (anySolo) {
      effective = {};
      // Mute everything not explicitly soloed
      trackList.forEach(t => {
        if (!soloTracks[t.index]) effective[t.index] = true;
      });
    } else {
      effective = mutedTracks;
    }
    setOptions(prev => ({ ...prev, mutedTracks: effective }));
  }, [mutedTracks, soloTracks, trackList]);

  // Sync markerShape to options
  useEffect(() => {
    setOptions(prev => ({ ...prev, markerShape }));
  }, [markerShape]);

  // Close popups on document click
  useEffect(() => {
    const close = () => { setColorPickerTrack(null); setColorPickerPos(null); setBgPickerOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const startPreviewLoop = () => {
    const tick = () => {
      if (rendererRef.current) {
        const delay = introDelayRef.current;
        let videoTime = videoTimeRef.current;

        if (isPlayingRef.current) {
          if (isIntroPhaseRef.current) {
            videoTime = (performance.now() - introStartWallRef.current) / 1000;
            if (videoTime >= delay) {
              // Transition into audio phase
              isIntroPhaseRef.current = false;
              if (audioRef.current) {
                audioRef.current.currentTime = 0;
                audioRef.current.play().catch(() => {});
              }
              videoTime = delay + (audioRef.current?.currentTime ?? 0);
            }
          } else if (audioRef.current && !audioRef.current.paused) {
            videoTime = delay + audioRef.current.currentTime;
          }
          videoTimeRef.current = videoTime;
          setCurrentTime(videoTime);
        }

        // Pass un-clamped song time so notes scroll in during the intro phase
        rendererRef.current.renderFrame(videoTime - delay, midiDataRef.current);
      }
      rafIdRef.current = requestAnimationFrame(tick);
    };
    rafIdRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    if (canvasRef.current && !rendererRef.current && !isInitializing.current) {
      isInitializing.current = true;
      const renderer = new VidiRenderer(optionsRef.current);
      renderer.init(canvasRef.current).then(() => {
        rendererRef.current = renderer;
        if (canvasRef.current) {
          canvasRef.current.style.width = '';
          canvasRef.current.style.height = '';
        }
        startPreviewLoop();
      }).catch(err => {
        console.error('Renderer init failed:', err);
        isInitializing.current = false;
      });
    }
    return () => {
      cancelAnimationFrame(rafIdRef.current);
      if (rendererRef.current) {
        rendererRef.current.destroy();
        rendererRef.current = null;
        isInitializing.current = false;
      }
    };
  }, []);

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioFile(file);
    if (audioRef.current) audioRef.current.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    if (audioCtxRef.current) audioCtxRef.current.close();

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
    audio.onended = () => {
      if (repeatModeRef.current) {
        // Loop: jump back to 0 and restart (re-plays intro as well)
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
          audio.play().catch(() => {});
        }
      } else {
        const endTime = audioDurationRef.current + introDelayRef.current;
        videoTimeRef.current = endTime;
        setCurrentTime(endTime);
        setIsPlaying(false);
      }
    };
    audio.onloadedmetadata = () => {
      audioDurationRef.current = audio.duration;
      setDuration(audio.duration + introDelayRef.current);
    };
    audio.volume = isMuted ? 0 : volume;
    setStatusMessage(`Audio: ${file.name}`);
  };

  const showPlayHint = (playing: boolean) => {
    if (playHintTimerRef.current) window.clearTimeout(playHintTimerRef.current);
    setPlayHint({ playing, key: Date.now() });
    playHintTimerRef.current = window.setTimeout(() => setPlayHint(null), 600);
  };

  const togglePlay = useCallback(() => {
    if (!audioRef.current) return;
    const audio = audioRef.current;
    if (isPlaying) {
      audio.pause();
      isIntroPhaseRef.current = false;
      setIsPlaying(false);
      showPlayHint(false);
    } else {
      const delay = introDelayRef.current;
      const vt = videoTimeRef.current;
      if (vt < delay) {
        // Start/resume in intro phase
        isIntroPhaseRef.current = true;
        introStartWallRef.current = performance.now() - vt * 1000;
        audio.pause();
        audio.currentTime = 0;
      } else {
        isIntroPhaseRef.current = false;
        audio.currentTime = Math.min(audio.duration || 0, vt - delay);
        audio.play().catch(err => {
          console.error('Playback error:', err);
          setStatusMessage('Playback blocked. Click again.');
        });
      }
      setIsPlaying(true);
      showPlayHint(true);
    }
  }, [isPlaying]);

  useEffect(() => { togglePlayRef.current = togglePlay; }, [togglePlay]);

  // Sync audio element volume with volume slider and mute state
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const seekToVideoTime = (target: number) => {
    if (!audioRef.current) return;
    const audio = audioRef.current;
    const delay = introDelayRef.current;
    // Prefer live audio.duration when available (audioDurationRef may lag)
    const liveAudioDur = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : audioDurationRef.current;
    const totalDur = liveAudioDur + delay;
    const t = Math.max(0, Math.min(totalDur, target));
    videoTimeRef.current = t;
    setCurrentTime(t);
    if (t < delay) {
      audio.pause();
      audio.currentTime = 0;
      if (isPlayingRef.current) {
        isIntroPhaseRef.current = true;
        introStartWallRef.current = performance.now() - t * 1000;
      } else {
        isIntroPhaseRef.current = false;
      }
    } else {
      isIntroPhaseRef.current = false;
      // Back off from the very end by a tiny epsilon so setting currentTime doesn't
      // immediately fire 'ended' (which would stop playback mid-drag)
      const audioTarget = Math.max(0, Math.min(liveAudioDur - 0.01, t - delay));
      audio.currentTime = audioTarget;
      if (isPlayingRef.current) audio.play().catch(() => {});
    }
  };

  const seekByClientX = (clientX: number) => {
    if (!seekbarRef.current || !duration) return;
    const rect = seekbarRef.current.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    seekToVideoTime(pct * duration);
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    return `${m}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
  };

  const handleMidiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = await MidiParser.parse(file);
      midiDataRef.current = data;
      setMidiData(data);

      // Auto-calculate pitch range to fit all notes with padding
      if (data.notes.length > 0) {
        let minP = 127, maxP = 0;
        for (const n of data.notes) {
          if (n.pitch < minP) minP = n.pitch;
          if (n.pitch > maxP) maxP = n.pitch;
        }
        const pad = 4; // padding in semitones
        const pMin = Math.max(0, minP - pad);
        const pMax = Math.min(127, maxP + pad);
        const center = Math.round((pMin + pMax) / 2);
        const span = pMax - pMin;
        setMidiPitchCenter(center);
        // Linear slider position: span 36 → 0, span 127 → 1
        const sliderVal = Math.max(0, Math.min(1, (span - 36) / (127 - 36)));
        setPitchSlider(sliderVal);
        setOptions(prev => ({ ...prev, pitchMin: pMin, pitchMax: pMax }));
      }

      // Reset track order to natural MIDI track order
      const ids = [...new Set(data.notes.map(n => n.track))].sort((a, b) => a - b);
      setTrackOrder(ids);
      setMutedTracks({});
      setSoloTracks({});
      setExpandedTracks({});
      setSelectedTrack(null);
      setStatusMessage(`MIDI: ${file.name} (${data.notes.length} notes)`);
    } catch (err) {
      console.error('MIDI parse error:', err);
      setStatusMessage('Error parsing MIDI');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      setOptions(prev => {
        prev.backgroundImageBitmap?.close();
        return { ...prev, backgroundImageBitmap: bitmap };
      });
      setStatusMessage(`BG: ${file.name}`);
    } catch (err) {
      console.error('BG load failed:', err);
      setStatusMessage('BG load failed');
    }
  };

  // Recompute pitchMin/Max for a given center (keeps current span from slider).
  // Default sliderVal reads from ref so stale closures (wheel handler) get the live value.
  const applyPitchWindow = (center: number, sliderVal: number = pitchSliderRef.current) => {
    const minSpan = 36;
    const maxSpan = 127;
    const span = Math.round(minSpan + (maxSpan - minSpan) * sliderVal);
    const halfSpan = span / 2;
    let pMin = Math.round(center - halfSpan);
    let pMax = pMin + span;
    if (pMin < 0) { pMin = 0; pMax = span; }
    if (pMax > 127) { pMax = 127; pMin = 127 - span; }
    setOptions(prev => ({ ...prev, pitchMin: pMin, pitchMax: pMax }));
    // Keep center state in sync if clamping shifted it
    const actualCenter = Math.round((pMin + pMax) / 2);
    if (actualCenter !== center) setMidiPitchCenter(actualCenter);
  };

  const handlePitchCenterScroll = (center: number) => {
    const clamped = Math.max(0, Math.min(127, center));
    setMidiPitchCenter(clamped);
    applyPitchWindow(clamped);
  };

  // Toggle repeat: propagate to audio element
  useEffect(() => {
    if (audioRef.current) audioRef.current.loop = repeatMode;
  }, [repeatMode]);

  // Keep refs in sync for global listeners
  useEffect(() => { selectedTrackRef.current = selectedTrack; }, [selectedTrack]);
  useEffect(() => { scrollSliderRef.current = scrollSlider; }, [scrollSlider]);
  useEffect(() => { midiPitchCenterRef.current = midiPitchCenter; }, [midiPitchCenter]);
  useEffect(() => { pitchSliderRef.current = pitchSlider; }, [pitchSlider]);

  const seekBy = (delta: number) => {
    if (!audioRef.current) return;
    seekToVideoTime(videoTimeRef.current + delta);
  };

  const showSeekHint = (dir: 'fwd' | 'bwd', step: number) => {
    if (seekHintTimerRef.current) window.clearTimeout(seekHintTimerRef.current);
    setSeekHint(prev => {
      if (prev && prev.dir === dir) {
        return { dir, amount: prev.amount + step, key: prev.key + 1 };
      }
      return { dir, amount: step, key: Date.now() };
    });
    seekHintTimerRef.current = window.setTimeout(() => setSeekHint(null), 500);
  };

  // Preview wheel handler (Ctrl=H zoom, Shift=H scrub, plain=V scroll)
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey && e.shiftKey) {
        // V zoom (pitch range)
        const delta = -Math.sign(e.deltaY) * 0.05;
        handlePitchRange(pitchSliderRef.current + delta);
      } else if (e.ctrlKey) {
        const delta = -Math.sign(e.deltaY) * 0.1;
        handleHorizZoom(scrollSliderRef.current + delta);
      } else if (e.shiftKey) {
        seekBy(Math.sign(e.deltaY) * 0.5);
      } else {
        // Plain wheel → scroll pitch center vertically (up = higher pitch)
        const step = 2;
        handlePitchCenterScroll(midiPitchCenterRef.current + (e.deltaY < 0 ? step : -step));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Ignore text inputs / textareas / contentEditable
      if (target && (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'text' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayRef.current?.();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-5);
        showSeekHint('bwd', 5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekBy(5);
        showSeekHint('fwd', 5);
      } else if (e.key === 'm' || e.key === 'M') {
        const t = selectedTrackRef.current;
        if (t !== null) {
          e.preventDefault();
          setMutedTracks(prev => {
            const next = !prev[t];
            if (next) setSoloTracks(s => ({ ...s, [t]: false }));
            return { ...prev, [t]: next };
          });
        }
      } else if (e.key === 's' || e.key === 'S') {
        const t = selectedTrackRef.current;
        if (t !== null) {
          e.preventDefault();
          setSoloTracks(prev => {
            const next = !prev[t];
            if (next) setMutedTracks(m => ({ ...m, [t]: false }));
            return { ...prev, [t]: next };
          });
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePitchRange = (v: number) => {
    // v: 0 = min range (3 octaves = 36 semitones), 1 = max range (full 127)
    const clamped = Math.max(0, Math.min(1, v));
    setPitchSlider(clamped);
    applyPitchWindow(midiPitchCenterRef.current, clamped);
  };

  // Ctrl/Cmd + Click on any slider to reset to its default value
  const resetOnCtrlClick = (reset: () => void) =>
    (e: React.MouseEvent<HTMLInputElement>) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        reset();
      }
    };

  // H zoom: slider −1..1 → scrollSpeed 0.1..10 (log10), default 0 = 1.0
  const handleHorizZoom = (v: number) => {
    const clamped = Math.max(-1, Math.min(1, +v.toFixed(2)));
    setScrollSlider(clamped);
    setOptions(prev => ({ ...prev, scrollSpeed: Math.pow(10, clamped) }));
  };

  const startExport = async (type: 'mp4' | 'webm') => {
    if (!midiDataRef.current || !audioFile) {
      setStatusMessage('Audio and MIDI required for export!');
      return;
    }
    setIsExporting(true);
    setProgress(0);
    setStatusMessage('Decoding audio…');
    try {
      const arrayBuffer = await audioFile.arrayBuffer();
      const audioCtx = new AudioContext();
      const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
      await audioCtx.close();
      const channels: Float32Array[] = [];
      for (let i = 0; i < audioBuffer.numberOfChannels; i++) channels.push(audioBuffer.getChannelData(i));
      const audioSamples = { sampleRate: audioBuffer.sampleRate, channels };

      // Clone the preview's ImageBitmap so transferring to the worker doesn't detach the live one
      const bgBitmap: ImageBitmap | null = optionsRef.current.backgroundImageBitmap
        ? await createImageBitmap(optionsRef.current.backgroundImageBitmap)
        : null;

      const sanitizedMidi = {
        ...midiDataRef.current,
        pitchBend: Object.fromEntries(midiDataRef.current.pitchBend || []),
        cc1: Object.fromEntries(midiDataRef.current.cc1 || []),
      };

      const worker = new Worker(new URL('./core/export/video-worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        if (e.data.progress !== undefined) {
          setProgress(e.data.progress);
        } else if (e.data.status === 'complete') {
          const url = URL.createObjectURL(e.data.blob);
          const a = document.createElement('a');
          a.href = url; a.download = `vidi-export-${Date.now()}.${type}`; a.click();
          setIsExporting(false); setStatusMessage('Export complete!'); worker.terminate();
        } else if (e.data.error) {
          setStatusMessage(`Export Error: ${e.data.error}`);
          setIsExporting(false); worker.terminate();
        }
      };

      const workerData = {
        options: { ...optionsRef.current, backgroundImageBitmap: bgBitmap },
        midiData: sanitizedMidi, audioData: audioSamples, type,
      };
      const transferables: Transferable[] = [];
      if (bgBitmap) transferables.push(bgBitmap);
      audioSamples.channels.forEach(ch => transferables.push(ch.buffer));
      worker.postMessage(workerData, transferables);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatusMessage(`Export Error: ${message}`);
      setIsExporting(false);
    }
  };

  const isExportReady = !!audioFile && !!midiData;
  const seekPct = duration ? (currentTime / duration) * 100 : 0;

  return (
    <div className="app-shell" onClick={() => { setColorPickerTrack(null); setColorPickerPos(null); setBgPickerOpen(false); }}>

      {/* ── Header ── */}
      <header className="app-header">
        <h1 className="app-logo">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="6" cy="6" r="4" fill="#06b6d4" />
            <circle cx="18" cy="6" r="3" fill="#22d3ee" />
            <circle cx="12" cy="18" r="5" fill="#0891b2" />
          </svg>
          VIDI STUDIO
        </h1>
        <span className="status-text">{statusMessage}</span>
      </header>

      {/* ── Body: Sidebar + Preview + V slider ── */}
      <div className="app-body">

        {/* Tracks sidebar */}
        <aside className="tracks-panel" onClick={e => e.stopPropagation()}>
          <div className="tracks-header">
            <span>TRACKS</span>
            <div className="track-ms-group tracks-header-ms">
              <button
                className="track-mute-btn"
                onClick={() => setMutedTracks({})}
                title="Unmute all"
              >M</button>
              <button
                className="track-solo-btn"
                onClick={() => setSoloTracks({})}
                title="Clear all solo"
              >S</button>
            </div>
          </div>
          {trackList.length === 0 ? (
            <div className="tracks-empty">Load MIDI</div>
          ) : trackList.map((track, visualIdx) => {
            const hex = toHexColor(track.color);
            const r = (track.color >> 16) & 0xff;
            const g = (track.color >> 8) & 0xff;
            const b = track.color & 0xff;
            const isSelected = selectedTrack === track.index;
            const bgFaded = `rgba(${r},${g},${b},${isSelected ? 0.5 : 0.28})`;
            return (
            <div
              className={`track-item${isSelected ? ' selected' : ''}${dragIndex === visualIdx ? ' dragging' : ''}`}
              key={track.index}
              style={{ background: bgFaded }}
              draggable
              onDragStart={() => setDragIndex(visualIdx)}
              onDragOver={e => {
                e.preventDefault();
                if (dragIndex === null || dragIndex === visualIdx) return;
                setTrackOrder(prev => {
                  const next = [...prev];
                  const [moved] = next.splice(dragIndex, 1);
                  next.splice(visualIdx, 0, moved);
                  return next;
                });
                setDragIndex(visualIdx);
              }}
              onDragEnd={() => setDragIndex(null)}
              onClick={() => setSelectedTrack(track.index)}
            >
              <div className="track-color-bar" style={{ background: hex }}>
                <span className="track-number">{visualIdx + 1}</span>
              </div>
              <div className="track-content">
                <div className="track-row">
                  <div className="track-ms-group" onClick={e => e.stopPropagation()}>
                    <button
                      className={`track-mute-btn${mutedTracks[track.index] ? ' muted' : ''}`}
                      onClick={() => {
                        const next = !mutedTracks[track.index];
                        setMutedTracks(prev => ({ ...prev, [track.index]: next }));
                        if (next) setSoloTracks(prev => ({ ...prev, [track.index]: false }));
                      }}
                      title="Mute"
                    >M</button>
                    <button
                      className={`track-solo-btn${soloTracks[track.index] ? ' soloed' : ''}`}
                      onClick={() => {
                        const next = !soloTracks[track.index];
                        setSoloTracks(prev => ({ ...prev, [track.index]: next }));
                        if (next) setMutedTracks(prev => ({ ...prev, [track.index]: false }));
                      }}
                      title="Solo"
                    >S</button>
                  </div>
                  <span className="track-name">{track.name}</span>
                  <button
                    className={`track-expand-btn${expandedTracks[track.index] ? ' expanded' : ''}`}
                    onClick={e => { e.stopPropagation(); setExpandedTracks(prev => ({ ...prev, [track.index]: !prev[track.index] })); }}
                  >&#9661;</button>
                </div>
                {expandedTracks[track.index] && (
                  <div className="track-details">
                    <button
                      className="track-color-circle"
                      style={{ background: toHexColor(track.color) }}
                      onClick={e => {
                        e.stopPropagation();
                        if (colorPickerTrack === track.index) {
                          setColorPickerTrack(null);
                          setColorPickerPos(null);
                        } else {
                          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                          setColorPickerPos({ x: rect.right + 8, y: rect.top });
                          setColorPickerTrack(track.index);
                        }
                        setBgPickerOpen(false);
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
            );
          })}
        </aside>

        {/* Preview area (canvas + scrollbars + zoom sliders + transport) */}
        <div className="preview-area">
          {/* Main preview */}
          <div
            className="preview-section"
            ref={previewRef}
            onClick={() => { if (!isExporting) togglePlayRef.current?.(); }}
            style={{ cursor: 'pointer' }}
          >
            <canvas ref={canvasRef} className="preview-canvas" />
            {playHint && (
              <div key={playHint.key} className="play-hint">
                {playHint.playing
                  ? <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg>
                  : <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>}
              </div>
            )}
            {seekHint && (
              <div
                key={seekHint.key}
                className={`seek-hint seek-hint--${seekHint.dir}`}
              >
                {seekHint.dir === 'bwd'
                  ? <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><polygon points="11,5 4,12 11,19"/><polygon points="20,5 13,12 20,19"/></svg>
                  : <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><polygon points="4,5 11,12 4,19"/><polygon points="13,5 20,12 13,19"/></svg>}
                <span>{seekHint.amount}s</span>
              </div>
            )}
            {isExporting && (
              <div className="overlay">
                <div className="loader" />
                <p>Exporting… {Math.round(progress * 100)}%</p>
              </div>
            )}
          </div>

          {/* V scroll + zoom column (right of preview) */}
          <div className="v-slider-bar" onClick={e => e.stopPropagation()}>
            {/* Pitch-center scrollbar (top = high pitch, DAW-style) */}
            <div className="v-scroll-wrap">
              {(() => {
                const pMin = options.pitchMin ?? 0;
                const pMax = options.pitchMax ?? 127;
                const span = pMax - pMin;
                const halfSpan = span / 2;
                // Scrollbar value = distance from top (inverted).
                // Restrict range so edges correspond to pMax=127 (top) / pMin=0 (bottom).
                const scrollMin = halfSpan;
                const scrollMax = 127 - halfSpan;
                return (
                  <input
                    type="range" min={scrollMin} max={scrollMax} step="1"
                    value={127 - midiPitchCenter}
                    className="v-scroll"
                    onChange={e => handlePitchCenterScroll(127 - parseFloat(e.target.value))}
                  />
                );
              })()}
            </div>
            {/* V zoom slider (pitch range) — aligned to bottom */}
            <div className="slider-with-labels slider-with-labels--v">
              <span className="slider-label">−</span>
              <div className="v-slider-track">
                <input
                  type="range" min="0" max="1" step="0.01" value={pitchSlider}
                  className="v-slider"
                  onClick={resetOnCtrlClick(() => handlePitchRange(0.5))}
                  onChange={e => handlePitchRange(parseFloat(e.target.value))}
                />
              </div>
              <span className="slider-label">+</span>
            </div>
          </div>

          {/* H scroll + zoom row (below preview) */}
          <div className="h-slider-bar" onClick={e => e.stopPropagation()}>
            {/* Time scrollbar (seek) on the left */}
            <div
              ref={seekbarRef}
              className="h-scroll"
              onPointerDown={e => {
                e.currentTarget.setPointerCapture(e.pointerId);
                seekByClientX(e.clientX);
              }}
              onPointerMove={e => {
                // e.buttons & 1 = primary button still pressed
                if ((e.buttons & 1) === 0) return;
                seekByClientX(e.clientX);
              }}
            >
              <div className="h-scroll-fill" style={{ width: `${seekPct}%` }}>
                <div className="h-scroll-thumb" />
              </div>
            </div>
            {/* H zoom slider on the right */}
            <div className="slider-with-labels slider-with-labels--h">
              <span className="slider-label">−</span>
              <input
                type="range" min="-1" max="1" step="0.1" value={scrollSlider}
                className="h-slider"
                onClick={resetOnCtrlClick(() => handleHorizZoom(0))}
                onChange={e => handleHorizZoom(parseFloat(e.target.value))}
              />
              <span className="slider-label">+</span>
            </div>
          </div>

          {/* DAW-style transport row */}
          <div className="transport-bar" onClick={e => e.stopPropagation()}>
            <button
              className={`transport-btn${repeatMode ? ' active' : ''}`}
              onClick={() => setRepeatMode(m => !m)}
              title="Repeat"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>
              </svg>
            </button>
            <button className="transport-btn transport-btn--play" onClick={togglePlay} title={isPlaying ? 'Pause' : 'Play'}>
              {isPlaying
                ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21"/></svg>
              }
            </button>
            <span className="time-display">{formatTime(currentTime)} / {formatTime(duration)}</span>
            <div className="volume-group">
              <button className="transport-btn" onClick={() => setIsMuted(!isMuted)} title={isMuted ? 'Unmute' : 'Mute'}>
                {isMuted
                  ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/><line x1="17" y1="9" x2="23" y2="15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/></svg>
                  : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"/></svg>
                }
              </button>
              <input
                className="volume-slider" type="range" min="0" max="1" step="0.05"
                value={isMuted ? 0 : volume}
                onClick={resetOnCtrlClick(() => { setVolume(0.8); setIsMuted(false); })}
                onChange={e => {
                  const v = parseFloat(e.target.value);
                  setVolume(v);
                  // Sync mute icon with slider position
                  if (v === 0) setIsMuted(true);
                  else if (isMuted) setIsMuted(false);
                }}
              />
            </div>
            <div className="bpm-display">
              <span className="bpm-label">BPM</span>
              <span className="bpm-value">{midiData?.bpm ?? '—'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom Bar ── */}
      <footer className="bottom-bar" onClick={e => e.stopPropagation()}>

        {/* Assets */}
        <div className="assets-zone">
          <div className="settings-label">ASSETS</div>
          <div className="upload-grid">
            <label className="upload-item">
              <input type="file" hidden accept="audio/*" onChange={handleAudioUpload} />
              <span>♪</span><span>AUDIO</span>
            </label>
            <label className="upload-item">
              <input type="file" hidden accept=".mid,.midi" onChange={handleMidiUpload} />
              <span>♩</span><span>MIDI</span>
            </label>
            <label className="upload-item">
              <input type="file" hidden accept="image/*" onChange={handleImageUpload} />
              <span>⊞</span><span>BG</span>
            </label>
          </div>
        </div>

        {/* Global Settings */}
        <div className="global-settings">
          <div className="settings-label">GLOBAL SETTINGS</div>
          <div className="settings-row">

            {/* BG Color */}
            <div className="setting-item">
              <span className="setting-label">BG COLOR</span>
              <div className="setting-ctrl">
                <button
                  className="bg-tile"
                  style={{ background: toHexColor(options.backgroundColor) }}
                  onClick={e => { e.stopPropagation(); setBgPickerOpen(o => !o); setColorPickerTrack(null); }}
                />
                {bgPickerOpen && (
                  <div className="color-popup color-popup--up" onClick={e => e.stopPropagation()}>
                    {BG_PALETTE.map(c => (
                      <div
                        key={c}
                        className={`color-swatch${options.backgroundColor === c ? ' active' : ''}`}
                        style={{ background: toHexColor(c) }}
                        onClick={() => { setOptions(prev => ({ ...prev, backgroundColor: c })); setBgPickerOpen(false); }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Intro (leading silent pause before audio/MIDI start) */}
            <div className="setting-item setting-item--slider">
              <div className="setting-label-row">
                <span className="setting-label">INTRO</span>
                <span className="setting-value">{options.introDelay.toFixed(1)}s</span>
              </div>
              <input
                type="range" min="0" max="5" step="0.1" value={options.introDelay}
                onClick={resetOnCtrlClick(() => setOptions(prev => ({ ...prev, introDelay: 0 })))}
                onChange={e => {
                  const v = parseFloat(e.target.value);
                  setOptions(prev => ({ ...prev, introDelay: v }));
                }}
              />
            </div>

            {/* Perspective */}
            <div className="setting-item setting-item--slider">
              <div className="setting-label-row">
                <span className="setting-label">PERSPECTIVE</span>
                <span className="setting-value">{(options.perspectiveAmount ?? 0.5).toFixed(2)}</span>
              </div>
              <input
                type="range" min="0" max="1" step="0.01" value={options.perspectiveAmount ?? 0.5}
                onClick={resetOnCtrlClick(() => setOptions(prev => ({ ...prev, perspectiveAmount: 0.5 })))}
                onChange={e => {
                  const v = parseFloat(e.target.value);
                  setOptions(prev => ({ ...prev, perspectiveAmount: v }));
                }}
              />
            </div>

            {/* Marker Shape */}
            <div className="setting-item">
              <span className="setting-label">MARKER</span>
              <div className="marker-shape-group">
                {([
                  ['rect', '▮'],
                  ['diamond', '◇'],
                  ['heart', '♡'],
                  ['none', '∅'],
                ] as const).map(([shape, icon]) => (
                  <button
                    key={shape}
                    className={`marker-shape-btn${markerShape === shape ? ' active' : ''}`}
                    onClick={() => setMarkerShape(shape)}
                    title={shape}
                  >{icon}</button>
                ))}
              </div>
            </div>

          </div>
        </div>

        {/* Export */}
        <div className="export-zone">
          <button
            className="export-btn"
            onClick={() => startExport('mp4')}
            disabled={!isExportReady || isExporting}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style={{flexShrink:0}}>
              <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
            </svg>
            Export MP4
          </button>
        </div>

      </footer>

      {/* Floating track color picker (escapes tracks-panel overflow) */}
      {colorPickerTrack !== null && colorPickerPos && (
        <div
          className="color-popup color-popup--floating"
          style={{ left: colorPickerPos.x, top: colorPickerPos.y }}
          onClick={e => e.stopPropagation()}
        >
          {COLOR_PICKER_PALETTE.map(c => (
            <div
              key={c}
              className={`color-swatch${options.trackColors?.[colorPickerTrack] === c ? ' active' : ''}`}
              style={{ background: toHexColor(c) }}
              onClick={() => {
                setOptions(prev => ({ ...prev, trackColors: { ...prev.trackColors, [colorPickerTrack]: c } }));
                setColorPickerTrack(null);
                setColorPickerPos(null);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default App
