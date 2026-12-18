import { memo, useEffect, useRef, useState } from 'react';

export type SeekHint = { dir: 'fwd' | 'bwd'; amount: number; key: number } | null;
export type PlayHint = { playing: boolean; key: number } | null;
export type VolumeHint = { percent: number; key: number } | null;
export type UploadToast = { message: string; key: number } | null;

const formatExportEta = (seconds: number) => {
  const totalSeconds = Math.max(1, Math.ceil(seconds));
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`;
};

type PreviewStageOverlaysProps = {
  playHint: PlayHint;
  seekHint: SeekHint;
  volumeHint: VolumeHint;
  uploadToast: UploadToast;
  isExporting: boolean;
  progress: number;
  onCancelExport: () => void;
};

export const PreviewStageOverlays = memo(function PreviewStageOverlays({
  playHint,
  seekHint,
  volumeHint,
  uploadToast,
  isExporting,
  progress,
  onCancelExport,
}: PreviewStageOverlaysProps) {
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null);
  const exportStartedAtRef = useRef<number | null>(null);
  const wasExportingRef = useRef(false);

  useEffect(() => {
    if (!isExporting) {
      wasExportingRef.current = false;
      exportStartedAtRef.current = null;
      return;
    }
    if (!wasExportingRef.current) {
      wasExportingRef.current = true;
      exportStartedAtRef.current = null;
    }
    if (progress <= 0.05) {
      exportStartedAtRef.current = null;
      const resetId = window.requestAnimationFrame(() => setEtaSeconds(null));
      return () => window.cancelAnimationFrame(resetId);
    }
    const now = performance.now();
    const startedAt = exportStartedAtRef.current ?? now;
    exportStartedAtRef.current = startedAt;
    const completed = (progress - 0.05) / 0.95;
    const elapsed = now - startedAt;
    // Wait at least 500ms before computing ETA to avoid showing a misleading 0:01 right at export start
    if (completed <= 0.01 || elapsed < 500) return;
    const nextEta = (elapsed / completed / 1000) * (1 - completed);
    const rafId = window.requestAnimationFrame(() => {
      setEtaSeconds(nextEta);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [isExporting, progress]);

  const visibleEta = isExporting && progress > 0.05 ? etaSeconds : null;
  const clampedProgress = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));

  return (
    <>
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
        <div className="overlay" onClick={e => e.stopPropagation()}>
          <div className="export-ui-v-container">
            <div className="export-ring-wrap">
              <svg className="export-ring-svg" viewBox="0 0 100 100">
                <circle className="export-ring-bg" cx="50" cy="50" r="45" />
                <circle
                  className="export-ring-fill"
                  cx="50"
                  cy="50"
                  r="45"
                  style={{ strokeDashoffset: 283 * (1 - clampedProgress) }}
                />
              </svg>
              <div className="export-ring-percent">
                {Math.round(clampedProgress * 100)}%
              </div>
            </div>
            <p className="export-eta-text">
              {visibleEta === null ? '--:-- Remaining' : `${formatExportEta(visibleEta)} Remaining`}
            </p>
            <button
              type="button"
              className="export-cancel-btn-outline"
              onClick={(e) => {
                e.stopPropagation();
                onCancelExport();
              }}
            >
              CANCEL
            </button>
          </div>
        </div>
      )}
    </>
  );
});
