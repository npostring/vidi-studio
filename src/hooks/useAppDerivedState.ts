import { useMemo } from 'react';
import type { ScrubPreview } from './useInspectorState';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { TRACK_COLORS_UI } from '../app/presets';
import { PITCH_MIN_SPAN, TOTAL_PITCH_RANGE, V_MIN_RATIO } from '../app/previewMath';
import { clamp } from '../utils/number';

type TrackListItem = { index: number; color: number };
type TrackResolved = { color: number };

type UseAppDerivedStateArgs = {
  options: PreviewRenderOptions;
  scrubPreview: ScrubPreview;
  trackOrder: number[];
  selectedTrack: number | null;
  trackList: TrackListItem[];
  getResolvedTrackSetting: (trackId: number, visualIndex?: number) => TrackResolved;
  previewCanvasSize: { width: number; height: number };
  safeAreaSize: { width: number; height: number };
};

export const useAppDerivedState = ({
  options,
  scrubPreview,
  trackOrder,
  selectedTrack,
  trackList,
  getResolvedTrackSetting,
  previewCanvasSize,
  safeAreaSize,
}: UseAppDerivedStateArgs) => useMemo(() => {
  const liveIntroDelay = scrubPreview.introDelay ?? options.introDelay;
  const liveOffset = scrubPreview.offsetTime ?? (options.offsetTime ?? 0);
  const livePerspective = scrubPreview.perspectiveAmount ?? (options.perspectiveAmount ?? 0.5);
  const liveRoundness = scrubPreview.noteRoundness ?? (options.noteRoundness ?? 0);
  const liveBgImageOpacity = scrubPreview.backgroundImageOpacity ?? (options.backgroundImageOpacity ?? 1);
  const liveCameraReactionPunch = scrubPreview.cameraReactionPunch ?? (options.cameraReactionPunch ?? 0.5);
  const liveCameraReactionShake = scrubPreview.cameraReactionShake ?? (options.cameraReactionShake ?? 0.5);
  const liveAmbientParticleAmount = scrubPreview.ambientParticleAmount ?? (options.ambientParticleAmount ?? 120);
  const liveAmbientParticleSize = scrubPreview.ambientParticleSize ?? (options.ambientParticleSize ?? 1.5);
  const liveAmbientDriftSpeed = scrubPreview.ambientDriftSpeed ?? (options.ambientDriftSpeed ?? 0.6);
  const liveAmbientOpacity = scrubPreview.ambientOpacity ?? (options.ambientOpacity ?? 0.5);
  const liveAmbientDirection: 'top_down' | 'right_left' =
    options.ambientDirection === 'top_down' ? 'top_down' : 'right_left';
  const liveCameraReactionSourceTrack = (
    typeof options.cameraReactionSourceTrack === 'number' && trackOrder.includes(options.cameraReactionSourceTrack)
      ? options.cameraReactionSourceTrack
      : null
  );
  const liveBloomIntensity = scrubPreview.bloomIntensity ?? (options.bloomIntensity ?? 0.5);
  const liveBloomRadius = scrubPreview.bloomRadius ?? (options.bloomRadius ?? 25);
  const selectedTrackId = selectedTrack !== null && trackOrder.includes(selectedTrack) ? selectedTrack : null;
  const selectedTrackVisualIndex = selectedTrackId !== null ? Math.max(0, trackOrder.indexOf(selectedTrackId)) : 0;
  const selectedTrackResolved = selectedTrackId !== null
    ? getResolvedTrackSetting(selectedTrackId, selectedTrackVisualIndex)
    : null;
  const allTrackColorSwatch = selectedTrackResolved?.color ?? trackList[0]?.color ?? TRACK_COLORS_UI[0];
  const hasBackgroundImage = !!options.backgroundImageBitmap;
  const pitchSpan = Math.max((options.pitchMax ?? 127) - (options.pitchMin ?? 0), PITCH_MIN_SPAN);
  const verticalVisibleRatio = Math.max(pitchSpan / TOTAL_PITCH_RANGE, V_MIN_RATIO);
  const maxPitchStart = Math.max(0, TOTAL_PITCH_RANGE - pitchSpan);
  const verticalStartRatio = maxPitchStart > 0
    ? clamp((options.pitchMin ?? 0) / maxPitchStart, 0, 1)
    : 0;
  const verticalTopPct = (1 - verticalStartRatio) * (1 - verticalVisibleRatio);
  const cropPadX = Math.max(0, Math.round((previewCanvasSize.width - safeAreaSize.width) / 2));
  const cropPadY = Math.max(0, Math.round((previewCanvasSize.height - safeAreaSize.height) / 2));

  return {
    liveIntroDelay,
    liveOffset,
    livePerspective,
    liveRoundness,
    liveBgImageOpacity,
    liveCameraReactionPunch,
    liveCameraReactionShake,
    liveAmbientParticleAmount,
    liveAmbientParticleSize,
    liveAmbientDriftSpeed,
    liveAmbientOpacity,
    liveAmbientDirection,
    liveCameraReactionSourceTrack,
    liveBloomIntensity,
    liveBloomRadius,
    allTrackColorSwatch,
    hasBackgroundImage,
    verticalVisibleRatio,
    verticalTopPct,
    cropPadX,
    cropPadY,
  };
}, [
  getResolvedTrackSetting,
  options,
  previewCanvasSize.height,
  previewCanvasSize.width,
  safeAreaSize.height,
  safeAreaSize.width,
  scrubPreview,
  selectedTrack,
  trackList,
  trackOrder,
]);
