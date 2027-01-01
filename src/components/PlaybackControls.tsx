import { memo, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { MidiData } from '../core/audio/MidiParser';
import { clamp } from '../utils/number';

const formatBpmDisplay = (bpm: number): string => {
  if (!Number.isFinite(bpm) || bpm <= 0) return '120';
  const rounded = Math.round(bpm * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
};

type PlaybackControlsProps = {
  playbackSeekRef: MutableRefObject<HTMLDivElement | null>;
  tip: (en: string, ja: string) => string;
  startPlaybackSeekEdit: (e: React.PointerEvent<HTMLDivElement>) => void;
  startExportRangeEdit: (edge: 'start' | 'end' | 'range', e: React.PointerEvent<HTMLElement>) => void;
  playbackSeekPct: number;
  exportStartTime: number;
  exportEndTime: number;
  handleHorizZoom: (v: number) => void;
  scrollSlider: number;
  resetOnCtrlClick: (reset: () => void) => (e: React.MouseEvent<HTMLElement> | React.PointerEvent<HTMLElement>) => void;
  repeatMode: boolean;
  setRepeatMode: React.Dispatch<React.SetStateAction<boolean>>;
  text: {
    tooltipRepeat: string;
    tooltipUnmuteAudio: string;
    tooltipMuteAudio: string;
  };
  togglePlay: () => void;
  isPlaying: boolean;
  formatTime: (s: number) => string;
  currentTime: number;
  duration: number;
  isMuted: boolean;
  setIsMuted: React.Dispatch<React.SetStateAction<boolean>>;
  volume: number;
  setVolume: React.Dispatch<React.SetStateAction<number>>;
  defaultVolume: number;
  midiData: MidiData | null;
  liveBpm: number;
  sourceBpm: number;
  applyBpmOverride: (value: number | null) => void;
  bpmOverrideDisabled: boolean;
  togglePreviewMaximize: () => void;
  isPreviewMaximized: boolean;
};

export const PlaybackControls = memo(function PlaybackControls(props: PlaybackControlsProps) {
  const {
    playbackSeekRef, tip, startPlaybackSeekEdit, startExportRangeEdit, playbackSeekPct,
    exportStartTime, exportEndTime, handleHorizZoom, scrollSlider, resetOnCtrlClick,
    repeatMode, setRepeatMode, text, togglePlay, isPlaying, formatTime, currentTime,
    duration, isMuted, setIsMuted, volume, setVolume, defaultVolume, midiData, liveBpm,
    sourceBpm, applyBpmOverride, bpmOverrideDisabled, togglePreviewMaximize, isPreviewMaximized,
  } = props;
  const hasMidiLoaded = !!midiData;
  const exportStartPct = duration > 0 ? clamp((exportStartTime / duration) * 100, 0, 100) : 0;
  const exportEndPct = duration > 0 ? clamp((exportEndTime / duration) * 100, exportStartPct, 100) : 100;
  const clampedSeekPct = clamp(playbackSeekPct, 0, 100);
  const [bpmInputDraft, setBpmInputDraft] = useState<{ midiData: MidiData | null; value: string } | null>(null);
  const skipNextBlurCommitRef = useRef(false);
  const draftValue = bpmInputDraft?.midiData === midiData ? bpmInputDraft.value : null;
  const bpmInput = bpmOverrideDisabled ? '' : draftValue ?? formatBpmDisplay(liveBpm);

  const commitBpmEditor = () => {
    if (bpmOverrideDisabled || draftValue === null) return;
    const trimmed = draftValue.trim();
    if (trimmed === '') {
      // Allow committing an empty field to reset BPM back to the original MIDI tempo
      applyBpmOverride(null);
      setBpmInputDraft(null);
      return;
    }
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      const parsed = Number.parseFloat(trimmed);
      if (Number.isFinite(parsed)) {
        const clamped = Math.round(clamp(parsed, 20, 999) * 100) / 100;
        applyBpmOverride(clamped);
      }
    }
    setBpmInputDraft(null);
  };

  const playPauseLabel = isPlaying ? tip('Pause (Space)', '一時停止 (Space)') : tip('Play (Space)', '再生 (Space)');
  const muteLabel = isMuted ? text.tooltipUnmuteAudio : text.tooltipMuteAudio;
  const maximizeLabel = isPreviewMaximized
    ? tip('Exit maximized preview (F)', '最大化表示を終了 (F)')
    : tip('Maximize preview (F)', 'プレビューを最大化 (F)');

  return (
    <>
      <div className="control-top-row">
        <div
          className="playback-seek-column"
          onPointerDown={startPlaybackSeekEdit}
        >
          <div
            className="playback-seekbar"
            ref={playbackSeekRef}
            title={tip('Preview seek bar (Shift + Wheel)', 'プレビューのシークバー (Shift + Wheel)')}
            aria-label={tip('Preview seek bar (Shift + Wheel)', 'プレビューのシークバー (Shift + Wheel)')}
          >
            <div
              className="playback-locator-range"
              style={{ left: `${exportStartPct}%`, width: `${Math.max(0, exportEndPct - exportStartPct)}%` }}
              aria-hidden="true"
            />
            <button
              type="button"
              className="playback-locator-range-hit"
              style={{ left: `${exportStartPct}%`, width: `${Math.max(0, exportEndPct - exportStartPct)}%` }}
              title={tip('Move export range', '出力範囲を移動')}
              aria-label={tip('Move export range', '出力範囲を移動')}
              onPointerDown={e => startExportRangeEdit('range', e)}
            />
            <div className="playback-seekbar-fill" style={{ width: `${clampedSeekPct}%` }}>
              <span className="playback-seekbar-thumb" />
            </div>
            <button
              type="button"
              className="playback-locator-handle playback-locator-handle--start"
              style={{ left: `${exportStartPct}%` }}
              title={tip('Range start locator', '範囲開始ロケーター')}
              aria-label={tip('Move range start locator', '範囲開始ロケーターを移動')}
              onPointerDown={e => startExportRangeEdit('start', e)}
            />
            <button
              type="button"
              className="playback-locator-handle playback-locator-handle--end"
              style={{ left: `${exportEndPct}%` }}
              title={tip('Range end locator', '範囲終了ロケーター')}
              aria-label={tip('Move range end locator', '範囲終了ロケーターを移動')}
              onPointerDown={e => startExportRangeEdit('end', e)}
            />
          </div>
        </div>
        <div className="timeline-hzoom">
          <button
            type="button"
            className="timeline-zoom-btn"
            title={tip('Zoom out horizontally', '横方向に縮小します')}
            aria-label={tip('Zoom out horizontally', '横方向に縮小')}
            onClick={() => handleHorizZoom(scrollSlider - 0.05)}
          >−</button>
          <input
            className="timeline-zoom-slider timeline-zoom-slider--h"
            type="range"
            min="-1"
            max="1"
            step="0.01"
            value={scrollSlider}
            title={tip('Horizontal zoom bar (Ctrl + Wheel)', '横方向の拡大縮小バー (Ctrl + Wheel)')}
            aria-label={tip('Horizontal zoom bar (Ctrl + Wheel)', '横方向の拡大縮小バー (Ctrl + Wheel)')}
            onChange={e => handleHorizZoom(parseFloat(e.target.value))}
            onPointerDown={resetOnCtrlClick(() => handleHorizZoom(0))}
          />
          <button
            type="button"
            className="timeline-zoom-btn"
            title={tip('Zoom in horizontally', '横方向に拡大します')}
            aria-label={tip('Zoom in horizontally', '横方向に拡大')}
            onClick={() => handleHorizZoom(scrollSlider + 0.05)}
          >+</button>
        </div>
      </div>
      <div className="transport-bar">
        <div className="transport-left">
          <button
            type="button"
            className={`transport-btn${repeatMode ? ' active' : ''}`}
            aria-label={`${text.tooltipRepeat} (R)`}
            aria-pressed={repeatMode}
            onClick={() => setRepeatMode(m => !m)}
            title={`${text.tooltipRepeat} (R)`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
            </svg>
          </button>
          <button
            type="button"
            className="transport-btn transport-btn--play"
            aria-label={playPauseLabel}
            onClick={togglePlay}
            title={playPauseLabel}
          >
            {isPlaying
              ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
              : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21" /></svg>}
          </button>
          <div className="volume-group">
            <button
              type="button"
              className="transport-btn"
              aria-label={muteLabel}
              aria-pressed={isMuted}
              onClick={() => setIsMuted(!isMuted)}
              title={muteLabel}
            >
              {isMuted
                ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M11 5L6 9H2v6h4l5 4V5z" /><line x1="23" y1="9" x2="17" y2="15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /><line x1="17" y1="9" x2="23" y2="15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
                : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>}
            </button>
            <input
              className="volume-slider"
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              title={tip('Volume', '音量')}
              aria-label={tip('Volume', '音量')}
              onPointerDown={resetOnCtrlClick(() => { setVolume(defaultVolume); setIsMuted(false); })}
              onChange={e => {
                const v = parseFloat(e.target.value);
                setVolume(v);
                if (v === 0) setIsMuted(true);
                else if (isMuted) setIsMuted(false);
              }}
            />
          </div>
          <span className="time-display">{formatTime(currentTime)} / {formatTime(duration)}</span>
        </div>
        <div className="transport-right">
          <div className="bpm-display">
            <span className="bpm-label">BPM</span>
            <input
              className="bpm-input"
              aria-label="BPM"
              value={bpmInput}
              onChange={e => setBpmInputDraft({ midiData, value: e.target.value })}
              onBlur={() => {
                if (skipNextBlurCommitRef.current) {
                  skipNextBlurCommitRef.current = false;
                  return;
                }
                commitBpmEditor();
              }}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  skipNextBlurCommitRef.current = true;
                  commitBpmEditor();
                  e.currentTarget.blur();
                }
                if (e.key === 'Escape') {
                  skipNextBlurCommitRef.current = true;
                  setBpmInputDraft(null);
                  e.currentTarget.blur();
                }
              }}
              type="text"
              inputMode="decimal"
              placeholder="—"
              disabled={bpmOverrideDisabled || !hasMidiLoaded}
              title={bpmOverrideDisabled
                ? tip('Load MIDI to edit BPM', 'BPMを編集するにはMIDIを読み込んでください')
                : tip(
                    `Source BPM: ${formatBpmDisplay(sourceBpm)}. Clear and press Enter to reset.`,
                    `元BPM: ${formatBpmDisplay(sourceBpm)}。空にしてEnterでリセット。`,
                  )}
            />
          </div>
          <button
            type="button"
            className="transport-btn"
            aria-label={maximizeLabel}
            aria-pressed={isPreviewMaximized}
            onClick={togglePreviewMaximize}
            title={maximizeLabel}
          >
            {isPreviewMaximized ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M9 9L3 3M3 8V3h5M15 15l6 6M16 21h5v-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M8 8L3 3M3 3v4M3 3h4M16 16l5 5M21 21v-4M21 21h-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </>
  );
});
