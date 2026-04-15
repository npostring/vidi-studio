import type { MutableRefObject } from 'react';
import type { MidiData } from '../core/audio/MidiParser';
import { PlaybackPanel } from './PlaybackPanel';
import { PlaybackControls } from './PlaybackControls';

type SeekHint = { dir: 'fwd' | 'bwd'; amount: number; key: number } | null;
type PlayHint = { playing: boolean; key: number } | null;
type VolumeHint = { percent: number; key: number } | null;
type UploadToast = { message: string; key: number } | null;

type PreviewWorkspaceProps = {
  previewFileDropActive: boolean;
  previewRef: MutableRefObject<HTMLDivElement | null>;
  handlePreviewClick: () => void;
  handlePreviewDoubleClick: () => void;
  handlePreviewFileDragEnter: (e: React.DragEvent<HTMLDivElement>) => void;
  handlePreviewFileDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  handlePreviewFileDragLeave: (e: React.DragEvent<HTMLDivElement>) => void;
  handlePreviewFileDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  previewCanvasSize: { width: number; height: number };
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  cropPadX: number;
  cropPadY: number;
  safeAreaSize: { width: number; height: number };
  playHint: PlayHint;
  seekHint: SeekHint;
  volumeHint: VolumeHint;
  uploadToast: UploadToast;
  isExporting: boolean;
  progress: number;
  exportStartTimeRef: MutableRefObject<number | null>;
  onCancelExport: () => void;
  verticalRangeRef: MutableRefObject<HTMLDivElement | null>;
  tip: (en: string, ja: string) => string;
  startVerticalScrollEdit: (e: React.PointerEvent<HTMLDivElement>) => void;
  verticalTopPct: number;
  verticalVisibleRatio: number;
  handleVerticalZoom: (v: number) => void;
  pitchSlider: number;
  resetOnCtrlClick: (reset: () => void) => React.MouseEventHandler<HTMLElement>;
  isPreviewMaximized: boolean;
  isMaxControlBarVisible: boolean;
  setIsMaxControlBarVisible: React.Dispatch<React.SetStateAction<boolean>>;
  maxControlBarHoverRef: MutableRefObject<boolean>;
  scheduleMaxControlsHide: () => void;
  playbackControls: {
    playbackSeekRef: MutableRefObject<HTMLDivElement | null>;
    startPlaybackSeekEdit: (e: React.PointerEvent<HTMLDivElement>) => void;
    playbackSeekPct: number;
    handleHorizZoom: (v: number) => void;
    scrollSlider: number;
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
    togglePreviewMaximize: () => void;
  };
};

export function PreviewWorkspace({
  previewFileDropActive,
  previewRef,
  handlePreviewClick,
  handlePreviewDoubleClick,
  handlePreviewFileDragEnter,
  handlePreviewFileDragOver,
  handlePreviewFileDragLeave,
  handlePreviewFileDrop,
  previewCanvasSize,
  canvasRef,
  cropPadX,
  cropPadY,
  safeAreaSize,
  playHint,
  seekHint,
  volumeHint,
  uploadToast,
  isExporting,
  progress,
  exportStartTimeRef,
  onCancelExport,
  verticalRangeRef,
  tip,
  startVerticalScrollEdit,
  verticalTopPct,
  verticalVisibleRatio,
  handleVerticalZoom,
  pitchSlider,
  resetOnCtrlClick,
  isPreviewMaximized,
  isMaxControlBarVisible,
  setIsMaxControlBarVisible,
  maxControlBarHoverRef,
  scheduleMaxControlsHide,
  playbackControls,
}: PreviewWorkspaceProps) {
  return (
    <div className="preview-stage">
      <div className="preview-main-row">
        <div
          className={`preview-section${previewFileDropActive ? ' drop-file-over' : ''}`}
          ref={previewRef}
          onClick={handlePreviewClick}
          onDoubleClick={handlePreviewDoubleClick}
          onDragEnter={handlePreviewFileDragEnter}
          onDragOver={handlePreviewFileDragOver}
          onDragLeave={handlePreviewFileDragLeave}
          onDrop={handlePreviewFileDrop}
          style={{ cursor: 'pointer' }}
        >
          <div className="preview-safe-wrap">
            <div className="preview-safe-area" style={{ width: `${previewCanvasSize.width}px`, height: `${previewCanvasSize.height}px` }}>
              <canvas ref={canvasRef} className="preview-canvas" />
              <div className="preview-crop-mask preview-crop-mask--top" style={{ height: `${cropPadY}px` }} />
              <div className="preview-crop-mask preview-crop-mask--bottom" style={{ height: `${cropPadY}px` }} />
              <div className="preview-crop-mask preview-crop-mask--left" style={{ width: `${cropPadX}px`, top: `${cropPadY}px`, bottom: `${cropPadY}px` }} />
              <div className="preview-crop-mask preview-crop-mask--right" style={{ width: `${cropPadX}px`, top: `${cropPadY}px`, bottom: `${cropPadY}px` }} />
              <div className="preview-crop-overlay" style={{ left: `${cropPadX}px`, top: `${cropPadY}px`, width: `${safeAreaSize.width}px`, height: `${safeAreaSize.height}px` }} />
            </div>
          </div>
          {playHint && (
            <div key={playHint.key} className="play-hint">
              {playHint.playing
                ? <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21" /></svg>
                : <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>}
            </div>
          )}
          {seekHint && (
            <div key={seekHint.key} className={`seek-hint seek-hint--${seekHint.dir}`}>
              {seekHint.dir === 'bwd'
                ? <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><polygon points="11,5 4,12 11,19" /><polygon points="20,5 13,12 20,19" /></svg>
                : <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><polygon points="4,5 11,12 4,19" /><polygon points="13,5 20,12 13,19" /></svg>}
              <span>{seekHint.amount}s</span>
            </div>
          )}
          {volumeHint && (
            <div key={volumeHint.key} className="volume-hint">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
              </svg>
              <span>{volumeHint.percent}%</span>
            </div>
          )}
          {uploadToast && <div key={uploadToast.key} className="upload-toast">{uploadToast.message}</div>}
          {isExporting && (
            <div className="overlay">
              <div className="export-ui-v-container">
                {/* Ring Progress */}
                <div className="export-ring-wrap">
                  <svg className="export-ring-svg" viewBox="0 0 100 100">
                    <circle className="export-ring-bg" cx="50" cy="50" r="45" />
                    <circle 
                      className="export-ring-fill" 
                      cx="50" cy="50" r="45" 
                      style={{ 
                        strokeDashoffset: 283 * (1 - progress) 
                      }} 
                    />
                  </svg>
                  <div className="export-ring-percent">
                    {Math.round(progress * 100)}%
                  </div>
                </div>

                {/* Status Text */}
                <p className="export-status-label">Exporting...</p>

                {/* Time ETA */}
                {progress > 0.01 && exportStartTimeRef.current && (
                  <p className="export-eta-text">
                    {(() => {
                      const elapsed = Date.now() - exportStartTimeRef.current;
                      const remaining = (elapsed / progress) * (1 - progress);
                      const remainingSec = Math.round(remaining / 1000);
                      const mm = Math.floor(remainingSec / 60).toString().padStart(2, '0');
                      const ss = (remainingSec % 60).toString().padStart(2, '0');
                      return `${mm}:${ss} left`;
                    })()}
                  </p>
                )}

                {/* Cancel Button */}
                <button 
                  className="export-cancel-btn-outline" 
                  onClick={(e) => { e.stopPropagation(); onCancelExport(); }}
                >
                  CANCEL
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="timeline-v-controls">
          <div
            ref={verticalRangeRef}
            className="timeline-vrangebar"
            title={tip('Preview vertical move bar (Wheel)', 'プレビューの縦方向移動バー (Wheel)')}
            aria-label={tip('Preview vertical move bar (Wheel)', 'プレビューの縦方向移動バー (Wheel)')}
            onPointerDown={startVerticalScrollEdit}
          >
            <div className="timeline-vrange-window" style={{ top: `${verticalTopPct * 100}%`, height: `${verticalVisibleRatio * 100}%` }} />
          </div>
          <div className="timeline-vzoom">
            <button className="timeline-zoom-btn" title={tip('Zoom out vertically', '縦方向に縮小します')} aria-label={tip('Zoom out vertically', '縦方向に縮小')} onClick={() => handleVerticalZoom(pitchSlider + 0.05)}>−</button>
            <div className="timeline-vzoom-slider-wrap">
              <input
                className="timeline-zoom-slider timeline-zoom-slider--v"
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={pitchSlider}
                title={tip('Vertical zoom bar (Ctrl + Shift + Wheel)', '縦方向の拡大縮小バー (Ctrl + Shift + Wheel)')}
                aria-label={tip('Vertical zoom bar (Ctrl + Shift + Wheel)', '縦方向の拡大縮小バー (Ctrl + Shift + Wheel)')}
                onChange={e => handleVerticalZoom(parseFloat(e.target.value))}
                onClick={resetOnCtrlClick(() => handleVerticalZoom(0.5))}
              />
            </div>
            <button className="timeline-zoom-btn" title={tip('Zoom in vertically', '縦方向に拡大します')} aria-label={tip('Zoom in vertically', '縦方向に拡大')} onClick={() => handleVerticalZoom(pitchSlider - 0.05)}>+</button>
          </div>
        </div>
      </div>
      <PlaybackPanel
        isMaximized={isPreviewMaximized}
        isVisibleInMaximized={isMaxControlBarVisible}
        onClick={e => e.stopPropagation()}
        onMouseEnter={() => {
          maxControlBarHoverRef.current = true;
          if (isPreviewMaximized) setIsMaxControlBarVisible(true);
        }}
        onMouseLeave={() => {
          maxControlBarHoverRef.current = false;
          if (isPreviewMaximized) scheduleMaxControlsHide();
        }}
      >
        <PlaybackControls
          playbackSeekRef={playbackControls.playbackSeekRef}
          tip={tip}
          startPlaybackSeekEdit={playbackControls.startPlaybackSeekEdit}
          playbackSeekPct={playbackControls.playbackSeekPct}
          handleHorizZoom={playbackControls.handleHorizZoom}
          scrollSlider={playbackControls.scrollSlider}
          resetOnCtrlClick={resetOnCtrlClick}
          repeatMode={playbackControls.repeatMode}
          setRepeatMode={playbackControls.setRepeatMode}
          text={playbackControls.text}
          togglePlay={playbackControls.togglePlay}
          isPlaying={playbackControls.isPlaying}
          formatTime={playbackControls.formatTime}
          currentTime={playbackControls.currentTime}
          duration={playbackControls.duration}
          isMuted={playbackControls.isMuted}
          setIsMuted={playbackControls.setIsMuted}
          volume={playbackControls.volume}
          setVolume={playbackControls.setVolume}
          defaultVolume={playbackControls.defaultVolume}
          midiData={playbackControls.midiData}
          togglePreviewMaximize={playbackControls.togglePreviewMaximize}
          isPreviewMaximized={isPreviewMaximized}
        />
      </PlaybackPanel>
    </div>
  );
}
