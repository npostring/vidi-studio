import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { PREVIEW_BASE_ASPECT, WORLD_HEIGHT, WORLD_WIDTH } from '../core/config/defaults';

export const MAX_CONTROL_HIDE_DELAY_MS = 2500;
export const PREVIEW_CLICK_DELAY_MS = 300;
export const DEFAULT_VOLUME = 1.0;
export const APP_VERSION = '1.0.1';
export const VOLUME_STORAGE_KEY = 'vidi.volume.v1';
export const MUTE_STORAGE_KEY = 'vidi.muted.v1';

export const createDefaultPreviewOptions = (): PreviewRenderOptions => ({
  width: WORLD_WIDTH,
  height: WORLD_HEIGHT,
  fps: 60,
  backgroundColor: 0x0c111d,
  backgroundImageOpacity: 1,
  backgroundFrameAspect: PREVIEW_BASE_ASPECT,
  scrollSpeed: 1.0,
  introDelay: 0,
  trackColors: {},
  trackLineStyles: {},
  noteHeight: 20,
  perspectiveAmount: 0.5,
  pitchMin: 23,
  pitchMax: 105,
  showPlayheadLine: false,
  playheadColor: 0xffffff,
  noteLineStyle: 'solid',
  noteRoundness: 0,
  noteRippleStyle: 'ring',
  noteAnimationStyle: 'sink',
  bloomEnabled: false,
  bloomIntensity: 0.5,
  bloomRadius: 25,
  offsetTime: 0,
  cameraReactionEnabled: false,
  cameraReactionPunch: 0.5,
  cameraReactionShake: 0.5,
  cameraReactionSourceTrack: null,
  ambientEnabled: false,
  ambientDirection: 'right_left',
  ambientParticleAmount: 120,
  ambientParticleSize: 1.5,
  ambientDriftSpeed: 0.6,
  ambientOpacity: 0.5,
  ambientParticleColor: 0xffffff,
  defaultMarkerShape: 'diamond',
  trackMarkerShapes: {},
});
