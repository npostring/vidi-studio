import { memo, useEffect, useState } from 'react';
import type { MutableRefObject } from 'react';
import type { MidiData } from '../core/audio/MidiParser';
import { PlaybackControls } from './PlaybackControls';
import { PlaybackPanel } from './PlaybackPanel';
import {
  PreviewStageOverlays,
  type PlayHint,
  type SeekHint,
  type UploadToast,
  type VolumeHint,
} from './preview/PreviewStageOverlays';

type ResetClickHandler = (
  reset: () => void,
) => (e: React.MouseEvent<HTMLElement> | React.PointerEvent<HTMLElement>) => void;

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
  onCancelExport: () => void;
  verticalRangeRef: MutableRefObject<HTMLDivElement | null>;
  tip: (en: string, ja: string) => string;
  startVerticalScrollEdit: (e: React.PointerEvent<HTMLDivElement>) => void;
  startVerticalZoomSliderEdit: () => void;
  endVerticalZoomSliderEdit: () => void;
  verticalTopPct: number;
  verticalVisibleRatio: number;
  handleVerticalZoom: (v: number) => void;
  pitchSlider: number;
  resetOnCtrlClick: ResetClickHandler;
  isPreviewMaximized: boolean;
  playbackControls: {
    playbackSeekRef: MutableRefObject<HTMLDivElement | null>;
    startPlaybackSeekEdit: (e: React.PointerEvent<HTMLDivElement>) => void;
    startExportRangeEdit: (edge: 'start' | 'end' | 'range', e: React.PointerEvent<HTMLElement>) => void;
    playbackSeekPct: number;
    exportStartTime: number;
    exportEndTime: number;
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
    liveBpm: number;
    sourceBpm: number;
    applyBpmOverride: (value: number | null) => void;
    bpmOverrideDisabled: boolean;
    togglePreviewMaximize: () => void;
  };
};

export const PreviewWorkspace = memo(function PreviewWorkspace({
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
  onCancelExport,
  verticalRangeRef,
  tip,
  startVerticalScrollEdit,
  startVerticalZoomSliderEdit,
  endVerticalZoomSliderEdit,
  verticalTopPct,
  verticalVisibleRatio,
  handleVerticalZoom,
  pitchSlider,
  resetOnCtrlClick,
  isPreviewMaximized,
  playbackControls,
}: PreviewWorkspaceProps) {
  const [isVerticalZoomDragging, setIsVerticalZoomDragging] = useState(false);

  // Ensure anchor lock is released even if the pointer is released outside the slider
  useEffect(() => {
    if (!isVerticalZoomDragging) return;
    const finish = () => {
      setIsVerticalZoomDragging(false);
      endVerticalZoomSliderEdit();
    };
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('blur', finish);
    return () => {
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('blur', finish);
    };
  }, [endVerticalZoomSliderEdit, isVerticalZoomDragging]);

  const handleVerticalSliderPointerDown = (e: React.PointerEvent<HTMLInputElement>) => {
    const resetHandler = resetOnCtrlClick(() => handleVerticalZoom(0.5));
    resetHandler(e);
    if (e.defaultPrevented) return;
    setIsVerticalZoomDragging(true);
    startVerticalZoomSliderEdit();
  };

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
          <PreviewStageOverlays
            playHint={playHint}
            seekHint={seekHint}
            volumeHint={volumeHint}
            uploadToast={uploadToast}
            isExporting={isExporting}
            progress={progress}
            onCancelExport={onCancelExport}
          />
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
            <button
              type="button"
              className="timeline-zoom-btn"
              title={tip('Zoom out vertically', '縦方向に縮小します')}
              aria-label={tip('Zoom out vertically', '縦方向に縮小')}
              onClick={() => handleVerticalZoom(pitchSlider + 0.05)}
            >−</button>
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
                onPointerDown={handleVerticalSliderPointerDown}
                onBlur={() => {
                  setIsVerticalZoomDragging(false);
                  endVerticalZoomSliderEdit();
                }}
              />
            </div>
            <button
              type="button"
              className="timeline-zoom-btn"
              title={tip('Zoom in vertically', '縦方向に拡大します')}
              aria-label={tip('Zoom in vertically', '縦方向に拡大')}
              onClick={() => handleVerticalZoom(pitchSlider - 0.05)}
            >+</button>
          </div>
        </div>
      </div>
      <PlaybackPanel
        isMaximized={isPreviewMaximized}
        onClick={e => e.stopPropagation()}
      >
        <PlaybackControls
          playbackSeekRef={playbackControls.playbackSeekRef}
          tip={tip}
          startPlaybackSeekEdit={playbackControls.startPlaybackSeekEdit}
          startExportRangeEdit={playbackControls.startExportRangeEdit}
          playbackSeekPct={playbackControls.playbackSeekPct}
          exportStartTime={playbackControls.exportStartTime}
          exportEndTime={playbackControls.exportEndTime}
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
          liveBpm={playbackControls.liveBpm}
          sourceBpm={playbackControls.sourceBpm}
          applyBpmOverride={playbackControls.applyBpmOverride}
          bpmOverrideDisabled={playbackControls.bpmOverrideDisabled}
          togglePreviewMaximize={playbackControls.togglePreviewMaximize}
          isPreviewMaximized={isPreviewMaximized}
        />
      </PlaybackPanel>
    </div>
  );
});
