import type { BaseRenderOptions, MarkerShape, NoteLineStyle } from './renderOptions';

export const SCROLL_PIXELS_PER_SECOND = 120;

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
  _options: BaseRenderOptions,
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
