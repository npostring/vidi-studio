import type { BaseRenderOptions, MarkerShape, NoteLineStyle, ScreenEntrance } from './renderOptions';

export const SCROLL_PIXELS_PER_SECOND = 120;
export const SCREEN_ENTRANCE_SECONDS = 1;
export const CHORD_COMPONENT_SCALE = 0.5;

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const easeInOut = (value: number) => value * value * (3 - 2 * value);

export const resolveScreenEntrance = (
  options: Pick<BaseRenderOptions, 'screenEntrance' | 'screenFadeEnabled'>,
): ScreenEntrance => {
  if (options.screenEntrance === 'none' || options.screenFadeEnabled === false) return 'none';
  return 'fade';
};

export const computeScreenEntrance = (
  time: number,
  audioDuration: number | undefined,
  introDelay = 0,
  offsetTime = 0,
  entrance: ScreenEntrance = 'none',
  transitionStartTime = 0,
  transitionEndTime?: number,
  fadeDuration = SCREEN_ENTRANCE_SECONDS,
) => {
  if (entrance === 'none') return { alpha: 0, color: 0x000000 };
  const duration = Math.max(0, Math.min(2, Number.isFinite(fadeDuration) ? fadeDuration : SCREEN_ENTRANCE_SECONDS));
  const videoTime = time + introDelay - offsetTime;
  const startTime = Math.max(0, Number.isFinite(transitionStartTime) ? transitionStartTime : 0);
  const fallbackEndTime = typeof audioDuration === 'number' && Number.isFinite(audioDuration)
    ? audioDuration + introDelay
    : startTime;
  const endTime = typeof transitionEndTime === 'number' && Number.isFinite(transitionEndTime) && transitionEndTime > startTime
    ? transitionEndTime
    : fallbackEndTime;
  const enterProgress = duration === 0
    ? (videoTime >= startTime ? 1 : 0)
    : easeInOut(clamp01((videoTime - startTime) / duration));
  const exitProgress = endTime > startTime
    ? duration === 0
      ? (videoTime >= endTime ? 1 : 0)
      : easeInOut(clamp01((videoTime - (endTime - duration)) / duration))
    : 0;
  const alpha = Math.max(1 - enterProgress, exitProgress);
  return {
    alpha,
    color: 0x000000,
  };
};

type CameraState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  punch: number;
  punchV: number;
  lastTime: number | null;
};

export const resolveTrackLineStyle = (options: BaseRenderOptions, track: number): NoteLineStyle =>
  options.trackLineStyles?.[track] ?? options.noteLineStyle ?? 'solid';

export const resolveTrackMarkerShape = (options: BaseRenderOptions, track: number): MarkerShape => {
  const rawShape = options.trackMarkerShapes?.[track] ?? options.defaultMarkerShape ?? options.markerShape ?? 'diamond';
  // Keep legacy "rect" data readable, but render as diamond since rect marker is retired from UI.
  return rawShape === 'rect' ? 'diamond' : rawShape;
};

export const computeCameraReactionStep = (
  cameraState: CameraState,
  time: number
) => {
  // Decay speed is fixed to the former baseline slider value (0.5).
  const decay = 0.5;
  const dtRaw = cameraState.lastTime === null ? (1 / 60) : (time - cameraState.lastTime);
  const dt = Math.max(1 / 240, Math.min(1 / 20, Number.isFinite(dtRaw) ? dtRaw : (1 / 60)));
  const frameScale = dt * 60;
  cameraState.lastTime = time;

  const velDamping = Math.max(0.32, 0.76 - decay * 0.22);
  const posDamping = Math.max(0.5, 0.9 - decay * 0.2);
  cameraState.x += cameraState.vx * frameScale;
  cameraState.y += cameraState.vy * frameScale;
  cameraState.vx *= Math.pow(velDamping, frameScale);
  cameraState.vy *= Math.pow(velDamping, frameScale);
  cameraState.x *= Math.pow(posDamping, frameScale);
  cameraState.y *= Math.pow(posDamping, frameScale);

  const spring = 0.2 + decay * 0.24;
  const punchDamping = Math.max(0.28, 0.74 - decay * 0.2);
  cameraState.punch += cameraState.punchV * frameScale;
  cameraState.punchV -= cameraState.punch * spring * frameScale;
  cameraState.punchV *= Math.pow(punchDamping, frameScale);
  cameraState.punch *= Math.pow(0.88 - decay * 0.22, frameScale);
  if (Math.abs(cameraState.punch) < 0.00001) cameraState.punch = 0;

  return {
    offsetX: Math.max(-32, Math.min(32, cameraState.x)),
    offsetY: Math.max(-32, Math.min(32, cameraState.y)),
    scale: 1 + Math.max(0, Math.min(0.12, cameraState.punch)),
  };
};
