import * as PIXI from 'pixi.js';
import { createDeterministicRng, hashSeed, sampleRange } from './deterministicRng';
import { FisheyeFilter } from './FisheyeFilter';
import { computeCameraReactionStep, computeScreenEntrance, resolveScreenEntrance } from './renderMath';
import type { PreviewRenderOptions } from './renderOptions';

export class PostProcessPipeline {
  public readonly screenFadeGraphics = new PIXI.Graphics();
  public readonly bloomSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
  public readonly bloomSpriteSecondary = new PIXI.Sprite(PIXI.Texture.EMPTY);
  private readonly postLayer: PIXI.Container;
  private readonly isWebGL: boolean;
  private colorGradeFilter: PIXI.ColorMatrixFilter | null = null;
  private fisheyeFilter: FisheyeFilter | null = null;
  private bloomFilter: PIXI.BlurFilter | null = null;
  private bloomFisheyeFilter: FisheyeFilter | null = null;
  private bloomTexture: PIXI.RenderTexture | null = null;
  private readonly postFilterArea = new PIXI.Rectangle(0, 0, 1, 1);
  private lastPostFilterKey = '';
  private lastBloomFisheyeEnabled: boolean | null = null;
  private cameraState = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    punch: 0,
    punchV: 0,
    lastTime: null as number | null,
  };

  public constructor(postLayer: PIXI.Container, options: PreviewRenderOptions, isWebGL: boolean) {
    this.postLayer = postLayer;
    this.isWebGL = isWebGL;

    this.bloomSprite.visible = false;
    this.bloomSprite.blendMode = 'add';
    this.bloomSpriteSecondary.visible = false;
    this.bloomSpriteSecondary.blendMode = 'add';

    if (this.isWebGL) {
      this.colorGradeFilter = new PIXI.ColorMatrixFilter();
      this.fisheyeFilter = new FisheyeFilter();
      this.bloomFilter = new PIXI.BlurFilter({ strength: 4, quality: 2 });
      this.bloomFisheyeFilter = new FisheyeFilter();
      const fisheyeEnabled = Boolean(options.cameraFisheyeEnabled);
      const initialBloomFilters = fisheyeEnabled
        ? [this.bloomFilter, this.bloomFisheyeFilter]
        : [this.bloomFilter];
      this.bloomSprite.filters = initialBloomFilters;
      this.bloomSpriteSecondary.filters = initialBloomFilters;
      this.lastBloomFisheyeEnabled = fisheyeEnabled;
    }
  }

  public resetCamera(time: number | null = null) {
    this.cameraState.x = 0;
    this.cameraState.y = 0;
    this.cameraState.vx = 0;
    this.cameraState.vy = 0;
    this.cameraState.punch = 0;
    this.cameraState.punchV = 0;
    this.cameraState.lastTime = time;
  }

  public triggerCameraReaction(options: PreviewRenderOptions, track: number, eventSeed: number, forced = false) {
    if (!options.cameraReactionEnabled) return;
    const sourceTrack = options.cameraReactionSourceTrack;
    if (!forced && (typeof sourceTrack !== 'number' || track !== sourceTrack)) return;
    const punchStrength = Math.max(0, Math.min(1, options.cameraReactionPunch ?? 0.5));
    const shakeStrength = Math.max(0, Math.min(1, options.cameraReactionShake ?? 0.5));
    if (punchStrength <= 0.0001 && shakeStrength <= 0.0001) return;

    const rng = createDeterministicRng(hashSeed(eventSeed, track, forced ? 1 : 0));
    const angle = sampleRange(rng, 0, Math.PI * 2);
    const shakeKick = sampleRange(rng, 0.35, 0.9) * shakeStrength * 3;
    this.cameraState.vx += Math.cos(angle) * shakeKick;
    this.cameraState.vy += Math.sin(angle) * shakeKick;
    this.cameraState.punchV += sampleRange(rng, 0.02, 0.05) * punchStrength;
  }

  public updateCameraTransform(options: PreviewRenderOptions, time: number) {
    const camera = computeCameraReactionStep(this.cameraState, Number.isFinite(time) ? time : 0);
    const centerX = options.width / 2;
    const centerY = options.height / 2;
    const applyToDisplay = (display: PIXI.Container | PIXI.Sprite) => {
      display.pivot.set(centerX, centerY);
      display.position.set(centerX + camera.offsetX, centerY + camera.offsetY);
      display.scale.set(camera.scale, camera.scale);
    };
    applyToDisplay(this.postLayer);
    applyToDisplay(this.bloomSprite);
    applyToDisplay(this.bloomSpriteSecondary);
  }

  public updateFiltersAndBloom(
    options: PreviewRenderOptions,
    renderer: PIXI.Renderer,
    sourceContainer: PIXI.Container,
  ) {
    if (!this.isWebGL) {
      this.bloomSprite.visible = false;
      this.bloomSpriteSecondary.visible = false;
      return;
    }

    if (this.colorGradeFilter && this.fisheyeFilter) {
      const filters: PIXI.Filter[] = [];
      const colorGradeEnabled = Boolean(options.colorGradeEnabled);
      const fisheyeEnabled = Boolean(options.cameraFisheyeEnabled);
      if (colorGradeEnabled) {
        this.colorGradeFilter.reset();
        this.colorGradeFilter.brightness(Math.max(0, Math.min(2, options.colorGradeBrightness ?? 1)), false);
        this.colorGradeFilter.saturate(Math.max(-1, Math.min(1, (options.colorGradeSaturation ?? 1) - 1)), true);
        filters.push(this.colorGradeFilter);
      }
      const aspect = options.width / Math.max(1, options.height);
      const mode = options.cameraFisheyeMode ?? 'fisheye';
      if (fisheyeEnabled) {
        const strength = Math.max(0, Math.min(1, options.cameraFisheyeStrength ?? 0.35));
        this.fisheyeFilter.setStrength(strength, aspect, mode);
        filters.push(this.fisheyeFilter);
      }
      const bloomFisheyeStrength = fisheyeEnabled
        ? Math.max(0, Math.min(1, options.cameraFisheyeStrength ?? 0.35))
        : 0;
      this.bloomFisheyeFilter?.setStrength(bloomFisheyeStrength, aspect, mode);

      if (this.bloomFilter && this.lastBloomFisheyeEnabled !== fisheyeEnabled) {
        const bloomFilters = fisheyeEnabled && this.bloomFisheyeFilter
          ? [this.bloomFilter, this.bloomFisheyeFilter]
          : [this.bloomFilter];
        this.bloomSprite.filters = bloomFilters;
        this.bloomSpriteSecondary.filters = bloomFilters;
        this.lastBloomFisheyeEnabled = fisheyeEnabled;
      }

      this.postFilterArea.width = Math.max(1, options.width);
      this.postFilterArea.height = Math.max(1, options.height);
      this.postLayer.filterArea = this.postFilterArea;

      const filterKey = `${colorGradeEnabled ? '1' : '0'}:${fisheyeEnabled ? '1' : '0'}`;
      if (this.lastPostFilterKey !== filterKey) {
        this.postLayer.filters = filters.length > 0 ? filters : null;
        this.lastPostFilterKey = filterKey;
      }
    }

    const bloomEnabled = Boolean(options.bloomEnabled);
    const bloomIntensity = Math.max(0, Math.min(2, (options.bloomIntensity ?? 0) * 2));
    const bloomRadius = Math.max(0, Math.min(50, options.bloomRadius ?? 0));
    if (this.bloomFilter && bloomEnabled && bloomIntensity > 0.001 && bloomRadius > 0.1) {
      const targetW = Math.max(1, options.width);
      const targetH = Math.max(1, options.height);
      if (!this.bloomTexture) {
        this.bloomTexture = PIXI.RenderTexture.create({
          width: targetW,
          height: targetH,
          resolution: 0.5,
          antialias: false,
        });
      } else if (this.bloomTexture.width !== targetW || this.bloomTexture.height !== targetH) {
        this.bloomTexture.resize(targetW, targetH, 0.5);
      }
      renderer.render({ container: sourceContainer, target: this.bloomTexture, clear: true });
      this.bloomSprite.texture = this.bloomTexture;
      this.bloomSpriteSecondary.texture = this.bloomTexture;
      this.bloomSprite.visible = true;
      this.bloomSprite.alpha = Math.min(1, bloomIntensity) * 0.8;
      this.bloomSpriteSecondary.visible = bloomIntensity > 1.001;
      this.bloomSpriteSecondary.alpha = Math.max(0, bloomIntensity - 1) * 0.8;
      const blurStrength = Math.max(0.2, bloomRadius * 0.18);
      this.bloomFilter.strengthX = blurStrength;
      this.bloomFilter.strengthY = blurStrength;
    } else {
      this.bloomSprite.visible = false;
      this.bloomSpriteSecondary.visible = false;
      this.releaseBloomTexture();
    }
  }

  public renderScreenFade(
    options: PreviewRenderOptions,
    time: number,
    audioDuration?: number,
    transitionStartTime = 0,
    transitionEndTime?: number,
  ) {
    const entrance = computeScreenEntrance(
      time,
      audioDuration,
      options.introDelay,
      options.offsetTime,
      resolveScreenEntrance(options),
      transitionStartTime,
      transitionEndTime,
      options.screenFadeDuration,
    );
    this.screenFadeGraphics.clear();
    if (entrance.alpha > 0.001) {
      this.screenFadeGraphics
        .rect(0, 0, Math.max(1, options.width), Math.max(1, options.height))
        .fill({ color: entrance.color, alpha: entrance.alpha });
    }
  }

  private releaseBloomTexture() {
    this.bloomSprite.texture = PIXI.Texture.EMPTY;
    this.bloomSpriteSecondary.texture = PIXI.Texture.EMPTY;
    if (this.bloomTexture) {
      this.bloomTexture.destroy(true);
      this.bloomTexture = null;
    }
  }

  public destroy() {
    // Detach filter and render-texture references before destroying child containers
    this.postLayer.filters = null;
    this.bloomSprite.filters = null;
    this.bloomSpriteSecondary.filters = null;
    this.releaseBloomTexture();

    this.colorGradeFilter?.destroy(true);
    this.colorGradeFilter = null;
    this.fisheyeFilter?.destroy(true);
    this.fisheyeFilter = null;
    if (this.bloomFilter) {
      this.bloomFilter.blurXFilter?.destroy(true);
      this.bloomFilter.blurYFilter?.destroy(true);
      this.bloomFilter.destroy(true);
      this.bloomFilter = null;
    }
    this.bloomFisheyeFilter?.destroy(true);
    this.bloomFisheyeFilter = null;
    this.lastPostFilterKey = '';
    this.lastBloomFisheyeEnabled = null;
    this.resetCamera(null);
  }
}
