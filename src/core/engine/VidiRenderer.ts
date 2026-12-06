import * as PIXI from 'pixi.js';
import { FisheyeFilter } from './FisheyeFilter';
import { computeBackgroundPlacement } from './backgroundPlacement';
import { DEFAULT_TRACK_COLORS } from './colorConstants';
import { createDeterministicRng, hashSeed, sampleRange } from './deterministicRng';
import { CHORD_COMPONENT_SCALE, computeCameraReactionStep, computeScreenEntrance, resolveScreenEntrance, resolveTrackLineStyle, resolveTrackMarkerShape } from './renderMath';
import { buildNoteTriggerKey, didCrossNoteTime } from './noteEventKeys';
import { computeGlowAlpha, computeMarkerHorizontalScale, computeMarkerState, computeMarkerVerticalScale, computeSinkAmount, computeStretchScale, getBrushStrokePath, getBrushStrokeSegments, getBrushStrokeVariant } from './noteRenderMath';
import { buildNoteIndex, getActiveRange, getVisibleRange, type NoteWindowIndex } from './noteWindowIndex';
import { easeOutExpo, hash01 } from './mathUtils';
import { detectChordAtTime, NO_CHORD_LABEL } from './chordDetection';
import { getTitlePlacement } from './elementLayout';
import { ensureGoogleFontStylesheet, getElementFontFamily, getElementFontName, isGoogleFontFamily } from './elementFonts';
import { getElementAnimation } from './elementAnimation';
import { isAmbientEnabled, resolveAmbientMode, type AmbientDirection, type MidiRenderData, type PreviewRenderOptions } from './renderOptions';
import { lightenColor, mixColor, drawHeartPath, getInterpolated, getTrackAutomation } from './shared-logic';
import { SCROLL_PIXELS_PER_SECOND } from './renderMath';

type NoteRect = {
  noteX: number;
  noteY: number;
  noteW: number;
  noteH: number;
  alpha: number;
  brushSeed: number;
};

type BrushGeometry = {
  points: ReturnType<typeof getBrushStrokePath>;
  segments: ReturnType<typeof getBrushStrokeSegments>;
};

type MarkerInfo = {
  cy: number;
  dt: number;
  duration: number;
};

type ElementTextKey = 'title' | 'chord' | 'chord-components';
const CHORD_HOLD_SECONDS = 0.75;


export class VidiRenderer {
  public renderer: PIXI.Renderer | null = null;
  public stage: PIXI.Container | null = null;
  private options: PreviewRenderOptions;
  private displayedTitleFontFamily: string;
  private displayedChordFontFamily: string;
  private fontLoadPromises = new Map<string, Promise<boolean>>();
  private contentLayer: PIXI.Container | null = null;
  private postLayer: PIXI.Container | null = null;
  private container: PIXI.Container | null = null;
  private backgroundGraphics: PIXI.Graphics | null = null;
  private ambientGraphics: PIXI.Graphics | null = null;
  private notesLayer: PIXI.Container | null = null;
  private markerEmojiLayer: PIXI.Container | null = null;
  private elementTextLayer: PIXI.Container | null = null;
  private overlayLayer: PIXI.Container | null = null;
  private overlayGraphics: PIXI.Graphics | null = null;
  private screenFadeGraphics: PIXI.Graphics | null = null;
  private colorGradeFilter: PIXI.ColorMatrixFilter | null = null;
  private fisheyeFilter: FisheyeFilter | null = null;
  private rippleGraphics: PIXI.Graphics | null = null;
  private bloomSprite: PIXI.Sprite | null = null;
  private bloomSpriteSecondary: PIXI.Sprite | null = null;
  private bloomFilter: PIXI.BlurFilter | null = null;
  private bloomFisheyeFilter: FisheyeFilter | null = null;
  private bloomTexture: PIXI.RenderTexture | null = null;
  private bgSprite: PIXI.Sprite | null = null;
  private bgBitmap: ImageBitmap | null = null;
  private viewportWidth: number;
  private viewportHeight: number;
  private trackGraphics = new Map<number, PIXI.Graphics>();
  private noteWindowIndex: NoteWindowIndex<MidiRenderData['notes'][number]> | null = null;
  private noteWindowSource: MidiRenderData | null = null;
  private inactiveByTrack = new Map<number, NoteRect[]>();
  private activeByTrack = new Map<number, NoteRect[]>();
  private markersByTrack = new Map<number, MarkerInfo[]>();
  private trackPresence = new Set<number>();
  private sortedTracksScratch: number[] = [];
  private markerEmojiPool: PIXI.Text[] = [];
  private brushGeometryCache = new Map<string, BrushGeometry>();
  private elementTextPool = new Map<ElementTextKey, PIXI.Text>();
  private rippleEffects: Array<{
    kind: 'ring' | 'spark' | 'flare';
    x: number;
    y: number;
    color: number;
    scale: number;
    createdAt: number;
    duration: number;
    radius?: number;
    sparks?: Array<{ angle: number; length: number; speed: number; phase: number }>;
  }> = [];
  private destroyed = false;
  private postFilterArea = new PIXI.Rectangle(0, 0, 1, 1);
  private lastPostFilterKey = '';
  private lastBloomFisheyeEnabled: boolean | null = null;
  private triggeredRippleIds = new Map<string, number>();
  private releasedModulationByNote = new Map<string, { value: number; expiresAt: number }>();
  private lastActiveModulationByNote = new Map<string, { value: number; expiresAt: number }>();
  private lastRippleTime: number | null = null;
  private lastChordName: string | null = null;
  private lastChordDetectedTime: number | null = null;
  private lastChordSource: MidiRenderData | null = null;
  private lastChordTrackKey = '';
  private titleDisplayText = '';
  private ambientParticles: Array<{
    resetCount: number;
    x: number;
    y: number;
    sizeMul: number;
    speedMul: number;
    swayAmp: number;
    swayFreq: number;
    swayPhase: number;
    life: number;
    age: number;
  }> = [];
  private lastAmbientTime: number | null = null;
  private cameraState = {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    punch: 0,
    punchV: 0,
    lastTime: null as number | null,
  };

  constructor(options: PreviewRenderOptions) {
    this.options = options;
    this.displayedTitleFontFamily = options.titleFontFamily ?? 'Arial';
    this.displayedChordFontFamily = options.chordFontFamily ?? 'Arial';
    this.viewportWidth = options.width;
    this.viewportHeight = options.height;
  }

  private loadElementFont(family?: string) {
    const name = getElementFontName(family);
    const existing = this.fontLoadPromises.get(name);
    if (existing) return existing;
    const load = (async () => {
      if (typeof document === 'undefined' || !document.fonts) return true;
      if (!isGoogleFontFamily(name)) return true;
      try {
        await ensureGoogleFontStylesheet([name]);
        const loadedFaces = await Promise.race([
          document.fonts.load(`600 32px "${name}"`, 'VIDI あAa'),
          new Promise<FontFace[]>((resolve) => window.setTimeout(() => resolve([]), 5000)),
        ]);
        return loadedFaces.length > 0 || document.fonts.check(`600 32px "${name}"`, 'VIDI あAa');
      } catch {
        return false;
      }
    })();
    const tracked = load.finally(() => this.fontLoadPromises.delete(name));
    this.fontLoadPromises.set(name, tracked);
    return tracked;
  }

  private getAmbientParticleSeed(index: number, resetCount: number, direction: AmbientDirection) {
    return hashSeed(
      this.options.width,
      this.options.height,
      index,
      resetCount,
      direction === 'right_left' ? 1 : 0,
      this.options.ambientParticleAmount ?? 0,
    );
  }

  private applyViewportTransform() {
    if (!this.renderer || !this.stage) return;
    const vw = Math.max(1, Math.round(this.viewportWidth));
    const vh = Math.max(1, Math.round(this.viewportHeight));
    this.renderer.resize(vw, vh);
    const logicalW = Math.max(1, this.options.width);
    const logicalH = Math.max(1, this.options.height);
    // Use the same 1:1 cover-crop and center alignment as preview safe-area to prevent aspect distortion in 4:3 / 1:1 / 9:16 exports
    const scale = Math.max(vw / logicalW, vh / logicalH);
    this.stage.pivot.set(logicalW / 2, logicalH / 2);
    this.stage.position.set(vw / 2, vh / 2);
    this.stage.scale.set(scale, scale);
  }

  private fitBackgroundImage() {
    if (!this.bgSprite || !this.bgBitmap || this.bgBitmap.width <= 0 || this.bgBitmap.height <= 0) return;
    const placement = computeBackgroundPlacement({
      worldWidth: this.options.width,
      worldHeight: this.options.height,
      frameAspect: this.options.backgroundFrameAspect,
      sourceWidth: this.bgBitmap.width,
      sourceHeight: this.bgBitmap.height,
    });
    this.bgSprite.anchor.set(0, 0);
    this.bgSprite.position.set(placement.drawX, placement.drawY);
    this.bgSprite.setSize(placement.drawWidth, placement.drawHeight);
  }

  private resetAmbientParticle(
    p: {
      resetCount: number;
      x: number;
      y: number;
      sizeMul: number;
      speedMul: number;
      swayAmp: number;
      swayFreq: number;
      swayPhase: number;
      life: number;
      age: number;
    },
    index: number,
    initial: boolean,
    direction: AmbientDirection
  ) {
    const width = this.options.width;
    const height = this.options.height;
    if (!initial) p.resetCount += 1;
    const rng = createDeterministicRng(this.getAmbientParticleSeed(index, p.resetCount, direction));
    if (direction === 'right_left') {
      p.x = initial ? sampleRange(rng, 0, width) : sampleRange(rng, width + 100, width + 250); // Offset further right
      p.y = sampleRange(rng, 0, height);
    } else {
      p.x = sampleRange(rng, 0, width);
      p.y = initial ? sampleRange(rng, 0, height) : sampleRange(rng, -32, -8);
    }
    p.sizeMul = sampleRange(rng, 0.7, 1.6);
    p.speedMul = sampleRange(rng, 0.6, 1.7);
    p.swayAmp = sampleRange(rng, 2, 14);
    p.swayFreq = sampleRange(rng, 0.12, 0.67);
    p.swayPhase = sampleRange(rng, 0, Math.PI * 2);
    p.life = sampleRange(rng, 45, 85); // Significantly increased life for slow speed traversal
    p.age = initial ? sampleRange(rng, 0, p.life) : 0;
  }

  private renderAmbientSparkles(time: number) {
    if (!this.ambientGraphics || !isAmbientEnabled(this.options) || resolveAmbientMode(this.options) !== 'sparkles') return;
    const width = this.options.width;
    const height = this.options.height;
    const sizeScale = Math.max(0.5, Math.min(3, this.options.ambientParticleSize ?? 1.5));
    const opacity = Math.max(0, Math.min(1, this.options.ambientOpacity ?? this.options.ambientSparkleOpacity ?? 0.5));
    const twinkleAmount = Math.max(0, Math.min(1, this.options.ambientSparkleTwinkle ?? 1));
    const amount = Math.max(0, Math.min(500, Math.round(this.options.ambientParticleAmount ?? this.options.ambientSparkleAmount ?? 36)));
    const driftSpeed = Math.max(0, Math.min(2, this.options.ambientDriftSpeed ?? 0.6));
    const color = this.options.ambientParticleColor ?? 0xffffff;
    for (let index = 0; index < amount; index++) {
      const phase = hash01(index, width, height, 127) * Math.PI * 2;
      const speed = (0.08 + hash01(index, 131) * 0.14) * (0.4 + driftSpeed);
      const x = (hash01(width, height, index, 137) * width + Math.sin(time * speed + phase) * 42 + width) % width;
      const y = (hash01(width, height, index, 139) * height + Math.cos(time * speed * 0.8 + phase) * 30 + height) % height;
      const flicker = Math.pow((Math.sin(time * (1.1 + hash01(index, 149) * 1.6) + phase) + 1) * 0.5, 3);
      const alpha = opacity * (0.12 + flicker * 0.88 * twinkleAmount);
      const size = (0.8 + hash01(index, 151) * 1.4) * sizeScale;
      this.ambientGraphics.beginPath();
      this.ambientGraphics.arc(x, y, size * 4.5, 0, Math.PI * 2);
      this.ambientGraphics.fill({ color: 0xffd166, alpha: alpha * 0.04 });
      this.ambientGraphics.beginPath();
      this.ambientGraphics.arc(x, y, size * 1.5, 0, Math.PI * 2);
      this.ambientGraphics.fill({ color: 0xffd166, alpha: alpha * 0.18 });
      this.ambientGraphics.beginPath();
      this.ambientGraphics.arc(x, y, size * 0.6, 0, Math.PI * 2);
      this.ambientGraphics.fill({ color, alpha: alpha * 0.95 });
    }
  }

  private renderAmbientComets(time: number) {
    if (!this.ambientGraphics || !isAmbientEnabled(this.options) || resolveAmbientMode(this.options) !== 'comets') return;
    const width = this.options.width;
    const height = this.options.height;
    const sizeScale = Math.max(0.5, Math.min(3, this.options.ambientParticleSize ?? 1.5));
    const speed = Math.max(0, Math.min(2, this.options.ambientDriftSpeed ?? 0.6));
    const opacity = Math.max(0, Math.min(1, this.options.ambientOpacity ?? 0.5));
    const amount = Math.max(0, Math.min(100, Math.round(this.options.ambientParticleAmount ?? 120)));
    const color = this.options.ambientParticleColor ?? 0xffffff;
    const rightLeft = this.options.ambientDirection === 'right_left';
    for (let index = 0; index < amount; index++) {
      const seed = hash01(index, width, height, 163);
      const rawProgress = time * (0.07 + hash01(index, 167) * 0.08) * (0.4 + speed) + seed;
      const progress = ((rawProgress % 1) + 1) % 1;
      const x = rightLeft ? width + 36 - progress * (width + 90) : hash01(index, 169) * width + Math.sin(time * 0.3 + seed) * 18;
      const y = rightLeft ? hash01(index, 173) * height + Math.sin(time * 0.3 + seed) * 18 : -36 + progress * (height + 90);
      const tailLength = (12 + hash01(index, 179) * 30) * sizeScale;
      const tailX = rightLeft ? x + tailLength : x;
      const tailY = rightLeft ? y : y - tailLength;
      const alpha = opacity * (0.35 + hash01(index, 181) * 0.45);
      this.ambientGraphics.beginPath();
      this.ambientGraphics.moveTo(x, y);
      this.ambientGraphics.lineTo(tailX, tailY);
      this.ambientGraphics.stroke({ color, alpha: alpha * 0.38, width: Math.max(0.7, sizeScale) });
      this.ambientGraphics.beginPath();
      this.ambientGraphics.arc(x, y, (0.9 + hash01(index, 191) * 1.3) * sizeScale, 0, Math.PI * 2);
      this.ambientGraphics.fill({ color: 0xffffff, alpha: alpha * 0.9 });
    }
  }

  private renderAmbientParticles(time: number, isPlaying = true) {
    if (!this.ambientGraphics) return;
    if (this.lastAmbientTime === null) this.lastAmbientTime = time;
    if (!isAmbientEnabled(this.options)) {
      this.ambientGraphics.clear();
      if (isPlaying) this.lastAmbientTime = time;
      return;
    }
    const mode = resolveAmbientMode(this.options);
    if (mode === 'sparkles' || mode === 'comets') {
      this.ambientGraphics.clear();
      if (mode === 'sparkles') this.renderAmbientSparkles(time);
      else this.renderAmbientComets(time);
      if (isPlaying) this.lastAmbientTime = time;
      return;
    }
    const direction = this.options.ambientDirection === 'right_left' ? 'right_left' : 'top_down';
    const amount = Math.max(0, Math.min(500, Math.round(this.options.ambientParticleAmount ?? 120)));
    this.ambientGraphics.clear();
    if (amount <= 0) {
      if (isPlaying) this.lastAmbientTime = time;
      return;
    }

    while (this.ambientParticles.length < amount) {
      const p = {
        resetCount: 0,
        x: 0,
        y: 0,
        sizeMul: 1,
        speedMul: 1,
        swayAmp: 4,
        swayFreq: 0.4,
        swayPhase: 0,
        life: 8,
        age: 0,
      };
      this.resetAmbientParticle(p, this.ambientParticles.length, true, direction);
      this.ambientParticles.push(p);
    }
    if (this.ambientParticles.length > amount) {
      this.ambientParticles.length = amount;
    }

    const dtRaw = time - this.lastAmbientTime;
    const dt = isPlaying ? Math.max(1 / 240, Math.min(1 / 20, Number.isFinite(dtRaw) ? dtRaw : (1 / 60))) : 0;
    if (isPlaying) this.lastAmbientTime = time;

    const baseSize = Math.max(0.5, Math.min(3, this.options.ambientParticleSize ?? 1.5));
    const driftSpeed = Math.max(0, Math.min(2, this.options.ambientDriftSpeed ?? 0.6));
    const maxOpacity = Math.max(0, Math.min(1, this.options.ambientOpacity ?? 0.5));
    const width = this.options.width;
    const height = this.options.height;

    for (let index = 0; index < this.ambientParticles.length; index++) {
      const p = this.ambientParticles[index];
      p.age += dt;
      if (direction === 'right_left') {
        p.x -= (12 + 42 * p.speedMul) * driftSpeed * dt; // Reverted to slow speed
        p.y += Math.sin(time * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
        if (p.y < -8) p.y = height + 8;
        if (p.y > height + 8) p.y = -8;
        if (p.x < -8 || p.age >= p.life) {
          this.resetAmbientParticle(p, index, false, direction);
        }
      } else {
        p.y += (12 + 42 * p.speedMul) * driftSpeed * dt; // Reverted to slow speed
        p.x += Math.sin(time * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
        if (p.x < -8) p.x = width + 8;
        if (p.x > width + 8) p.x = -8;
        if (p.y > height + 8 || p.age >= p.life) {
          this.resetAmbientParticle(p, index, false, direction);
        }
      }

      let t = 0;
      if (direction === 'right_left') {
        // Position-based progress: 1.0 at spawn (right), 0.0 at exit (left)
        // Adjust bounds to include spawn offset for smooth transition
        const spawnX = width + 100;
        const exitX = -20;
        t = Math.max(0, Math.min(1, (p.x - exitX) / (spawnX - exitX)));
      } else {
        const spawnY = -20;
        const exitY = height + 100;
        t = Math.max(0, Math.min(1, (p.y - spawnY) / (exitY - spawnY)));
      }

      const envelope = Math.pow(Math.sin(Math.PI * (1 - t)), 1.2);
      const alpha = maxOpacity * envelope;
      if (alpha <= 0.002) continue;
      const r = Math.max(0.5, Math.min(4, baseSize * p.sizeMul));
      this.ambientGraphics.beginPath();
      this.ambientGraphics.arc(p.x, p.y, r, 0, Math.PI * 2);
      this.ambientGraphics.fill({ color: this.options.ambientParticleColor ?? 0xffffff, alpha });
    }
  }

  private updateCameraReaction(time: number) {
    return computeCameraReactionStep(this.cameraState, time);
  }

  private applyCameraReactionTransform(offsetX: number, offsetY: number, scale: number) {
    const centerX = this.options.width / 2;
    const centerY = this.options.height / 2;
    const applyToDisplay = (display: PIXI.Container | PIXI.Sprite | null) => {
      if (!display) return;
      display.pivot.set(centerX, centerY);
      display.position.set(centerX + offsetX, centerY + offsetY);
      display.scale.set(scale, scale);
    };
    // Background stays fixed; notes, particles, and the ripple overlay follow the camera.
    applyToDisplay(this.postLayer);
    applyToDisplay(this.bloomSprite);
    applyToDisplay(this.bloomSpriteSecondary);
  }

  private renderScreenFade(
    time: number,
    audioDuration?: number,
    transitionStartTime = 0,
    transitionEndTime?: number,
  ) {
    if (!this.screenFadeGraphics) return;
    const entrance = computeScreenEntrance(
      time,
      audioDuration,
      this.options.introDelay,
      this.options.offsetTime,
      resolveScreenEntrance(this.options),
      transitionStartTime,
      transitionEndTime,
      this.options.screenFadeDuration,
    );
    this.screenFadeGraphics.clear();
    if (entrance.alpha > 0.001) {
      this.screenFadeGraphics.rect(0, 0, this.options.width, this.options.height).fill({ color: entrance.color, alpha: entrance.alpha });
    }
  }

  private triggerCameraReaction(track: number, eventSeed: number, forced = false) {
    if (!this.options.cameraReactionEnabled) return;
    const sourceTrack = this.options.cameraReactionSourceTrack;
    if (!forced && (typeof sourceTrack !== 'number' || track !== sourceTrack)) return;
    const punchStrength = Math.max(0, Math.min(1, this.options.cameraReactionPunch ?? 0.5));
    const shakeStrength = Math.max(0, Math.min(1, this.options.cameraReactionShake ?? 0.5));
    if (punchStrength <= 0.0001 && shakeStrength <= 0.0001) return;

    const rng = createDeterministicRng(hashSeed(eventSeed, track, forced ? 1 : 0));
    const angle = sampleRange(rng, 0, Math.PI * 2);
    const shakeKick = sampleRange(rng, 0.35, 0.9) * shakeStrength * 3;
    this.cameraState.vx += Math.cos(angle) * shakeKick;
    this.cameraState.vy += Math.sin(angle) * shakeKick;
    this.cameraState.punchV += sampleRange(rng, 0.02, 0.05) * punchStrength;
  }

  private updatePostFilters() {
    if (!this.postLayer || !this.colorGradeFilter || !this.fisheyeFilter) return;
    const filters: PIXI.Filter[] = [];
    const colorGradeEnabled = Boolean(this.options.colorGradeEnabled);
    const fisheyeEnabled = Boolean(this.options.cameraFisheyeEnabled);
    if (colorGradeEnabled) {
      this.colorGradeFilter.reset();
      this.colorGradeFilter.brightness(Math.max(0, Math.min(2, this.options.colorGradeBrightness ?? 1)), false);
      this.colorGradeFilter.saturate(Math.max(-1, Math.min(1, (this.options.colorGradeSaturation ?? 1) - 1)), true);
      filters.push(this.colorGradeFilter);
    }
    if (fisheyeEnabled) {
      const strength = Math.max(0, Math.min(1, this.options.cameraFisheyeStrength ?? 0.35));
      this.fisheyeFilter.setStrength(strength, this.options.width / Math.max(1, this.options.height), this.options.cameraFisheyeMode ?? 'fisheye');
      filters.push(this.fisheyeFilter);
    }
    const bloomFisheyeStrength = fisheyeEnabled
      ? Math.max(0, Math.min(1, this.options.cameraFisheyeStrength ?? 0.35))
      : 0;
    this.bloomFisheyeFilter?.setStrength(bloomFisheyeStrength, this.options.width / Math.max(1, this.options.height), this.options.cameraFisheyeMode ?? 'fisheye');

    if (this.bloomFilter && this.bloomSprite && this.bloomSpriteSecondary && this.lastBloomFisheyeEnabled !== fisheyeEnabled) {
      const bloomFilters = fisheyeEnabled && this.bloomFisheyeFilter
        ? [this.bloomFilter, this.bloomFisheyeFilter]
        : [this.bloomFilter];
      this.bloomSprite.filters = bloomFilters;
      this.bloomSpriteSecondary.filters = bloomFilters;
      this.lastBloomFisheyeEnabled = fisheyeEnabled;
    }

    this.postFilterArea.width = this.options.width;
    this.postFilterArea.height = this.options.height;
    this.postLayer.filterArea = this.postFilterArea;

    const filterKey = `${colorGradeEnabled ? '1' : '0'}:${fisheyeEnabled ? '1' : '0'}`;
    if (this.lastPostFilterKey !== filterKey) {
      this.postLayer.filters = filters.length > 0 ? filters : null;
      this.lastPostFilterKey = filterKey;
    }
  }


  async init(
    canvas?: HTMLCanvasElement | OffscreenCanvas,
    initOptions?: {
      preserveDrawingBuffer?: boolean;
      powerPreference?: 'high-performance' | 'low-power';
    },
  ) {
    if (this.destroyed) return;
    if (typeof document !== 'undefined') {
      const titleEnabled = this.options.titleEnabled ?? Boolean(this.options.titleText?.trim());
      const chordEnabled = this.options.chordEnabled ?? (this.options.chordTrackIds?.length ?? 0) > 0;
      const [titleLoaded, chordLoaded] = await Promise.all([
        titleEnabled ? this.loadElementFont(this.options.titleFontFamily) : Promise.resolve(false),
        chordEnabled ? this.loadElementFont(this.options.chordFontFamily) : Promise.resolve(false),
      ]);
      if (this.destroyed) return;
      if (titleLoaded) this.displayedTitleFontFamily = this.options.titleFontFamily ?? 'Arial';
      if (chordLoaded) this.displayedChordFontFamily = this.options.chordFontFamily ?? 'Arial';
    }
    const baseInitConfig = {
      view: canvas as PIXI.ICanvas,
      width: this.viewportWidth,
      height: this.viewportHeight,
      background: this.options.backgroundColor,
      resolution: 1,
      antialias: true,
      hello: false,
      preserveDrawingBuffer: initOptions?.preserveDrawingBuffer ?? false,
      ...(initOptions?.powerPreference ? { powerPreference: initOptions.powerPreference } : {}),
    };
    let webglRenderer = new PIXI.WebGLRenderer();
    try {
      await webglRenderer.init({ ...baseInitConfig, preferWebGLVersion: 2 });
    } catch {
      try { webglRenderer.destroy(true); } catch { /* ignore */ }
      if (this.destroyed) return;
      // Fall back to WebGL1 on mobile devices or older GPUs that do not support WebGL2
      webglRenderer = new PIXI.WebGLRenderer();
      await webglRenderer.init({ ...baseInitConfig, preferWebGLVersion: 1 });
    }
    if (this.destroyed) {
      webglRenderer.destroy(true);
      return;
    }
    this.renderer = webglRenderer;
    this.renderer.background.color = this.options.backgroundImageBitmap ? 0x000000 : this.options.backgroundColor;

    this.stage = new PIXI.Container();
    this.contentLayer = new PIXI.Container();
    this.postLayer = new PIXI.Container();
    this.container = new PIXI.Container();
    this.backgroundGraphics = new PIXI.Graphics();
    this.ambientGraphics = new PIXI.Graphics();
    this.notesLayer = new PIXI.Container();
    this.markerEmojiLayer = new PIXI.Container();
    this.elementTextLayer = new PIXI.Container();
    this.overlayLayer = new PIXI.Container();
    this.overlayGraphics = new PIXI.Graphics();
    this.screenFadeGraphics = new PIXI.Graphics();
    this.colorGradeFilter = new PIXI.ColorMatrixFilter();
    this.fisheyeFilter = new FisheyeFilter();
    this.rippleGraphics = new PIXI.Graphics();
    this.rippleGraphics.blendMode = 'add';
    this.bloomSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
    this.bloomSprite.visible = false;
    this.bloomSprite.blendMode = 'add';
    this.bloomSpriteSecondary = new PIXI.Sprite(PIXI.Texture.EMPTY);
    this.bloomSpriteSecondary.visible = false;
    this.bloomSpriteSecondary.blendMode = 'add';
    this.bloomFilter = new PIXI.BlurFilter({ strength: 4, quality: 2 });
    this.bloomFisheyeFilter = new FisheyeFilter();
    const initialBloomFilters = this.options.cameraFisheyeEnabled
      ? [this.bloomFilter, this.bloomFisheyeFilter]
      : [this.bloomFilter];
    this.bloomSprite.filters = initialBloomFilters;
    this.bloomSpriteSecondary.filters = initialBloomFilters;
    this.lastBloomFisheyeEnabled = Boolean(this.options.cameraFisheyeEnabled);

    this.stage.addChild(this.contentLayer);
    this.stage.addChild(this.elementTextLayer);
    this.contentLayer.addChild(this.backgroundGraphics);
    this.contentLayer.addChild(this.postLayer);
    this.postLayer.addChild(this.container);
    this.container.addChild(this.ambientGraphics);
    this.container.addChild(this.notesLayer);
    this.container.addChild(this.markerEmojiLayer);
    this.overlayLayer.addChild(this.overlayGraphics);
    this.overlayLayer.addChild(this.rippleGraphics);
    this.postLayer.addChild(this.overlayLayer);
    this.contentLayer.addChild(this.bloomSprite);
    this.contentLayer.addChild(this.bloomSpriteSecondary);
    this.stage.addChild(this.screenFadeGraphics);
    this.applyViewportTransform();
  }

  public flushGpu() {
    const gl = (this.renderer as PIXI.WebGLRenderer | null)?.gl;
    gl?.flush();
  }

  public setViewportSize(width: number, height: number) {
    const nextWidth = Math.max(1, width);
    const nextHeight = Math.max(1, height);
    if (this.viewportWidth === nextWidth && this.viewportHeight === nextHeight) return;
    this.viewportWidth = nextWidth;
    this.viewportHeight = nextHeight;
    this.applyViewportTransform();
  }

  public updateOptions(newOptions: Partial<PreviewRenderOptions>) {
    const previousOptions = this.options;
    this.options = { ...this.options, ...newOptions };
    const nextTitleFont = this.options.titleFontFamily ?? 'Arial';
    const nextChordFont = this.options.chordFontFamily ?? 'Arial';
    const titleEnabled = this.options.titleEnabled ?? Boolean(this.options.titleText?.trim());
    const chordEnabled = this.options.chordEnabled ?? (this.options.chordTrackIds?.length ?? 0) > 0;
    const previousTitleEnabled = previousOptions.titleEnabled ?? Boolean(previousOptions.titleText?.trim());
    const previousChordEnabled = previousOptions.chordEnabled ?? (previousOptions.chordTrackIds?.length ?? 0) > 0;
    if (titleEnabled && (!previousTitleEnabled || getElementFontName(nextTitleFont) !== getElementFontName(this.displayedTitleFontFamily))) {
      void this.loadElementFont(nextTitleFont).then(loaded => {
        if (loaded && getElementFontName(this.options.titleFontFamily) === getElementFontName(nextTitleFont)) {
          this.displayedTitleFontFamily = nextTitleFont;
        }
      });
    }
    if (chordEnabled && (!previousChordEnabled || getElementFontName(nextChordFont) !== getElementFontName(this.displayedChordFontFamily))) {
      void this.loadElementFont(nextChordFont).then(loaded => {
        if (loaded && getElementFontName(this.options.chordFontFamily) === getElementFontName(nextChordFont)) {
          this.displayedChordFontFamily = nextChordFont;
        }
      });
    }
    if (this.renderer && (newOptions.backgroundColor !== undefined || newOptions.backgroundImageBitmap !== undefined)) {
      this.renderer.background.color = this.options.backgroundImageBitmap ? 0x000000 : this.options.backgroundColor;
    }
    if (this.renderer && (newOptions.width !== undefined || newOptions.height !== undefined)) {
      this.applyViewportTransform();
    }
  }

  public renderFrame(
    time: number,
    midiData?: MidiRenderData | null,
    audioDuration?: number,
    isPlaying = true,
    transitionStartTime = 0,
    transitionEndTime?: number,
  ) {
    if (!this.renderer || !this.stage || !this.overlayGraphics || !this.rippleGraphics) return;
    this.renderer.background.clearBeforeRender = true;
    // Swap background sprite when the ImageBitmap identity changes
    if (this.options.backgroundImageBitmap !== this.bgBitmap) {
      if (this.bgSprite) {
        this.contentLayer?.removeChild(this.bgSprite);
        this.bgSprite.destroy(true);
        this.bgSprite = null;
      }
      this.bgBitmap = this.options.backgroundImageBitmap ?? null;
      if (this.bgBitmap && this.bgBitmap.width > 0 && this.bgBitmap.height > 0) {
        const texture = new PIXI.Texture({
          source: new PIXI.ImageSource({ resource: this.bgBitmap }),
        });
        this.bgSprite = new PIXI.Sprite(texture);
        this.bgSprite.anchor.set(0, 0);
        this.bgSprite.alpha = Math.max(0, Math.min(1, this.options.backgroundImageOpacity ?? 1));
        this.contentLayer?.addChildAt(this.bgSprite, 1);
        this.fitBackgroundImage();
        this.renderer.background.color = 0x000000;
      } else {
        this.bgBitmap = null;
        this.renderer.background.color = this.options.backgroundColor;
      }
    }
    if (this.bgSprite) {
      this.fitBackgroundImage();
      this.bgSprite.alpha = Math.max(0, Math.min(1, this.options.backgroundImageOpacity ?? 1));
    }
    this.backgroundGraphics
      ?.clear()
      .rect(0, 0, this.options.width, this.options.height)
      .fill({ color: this.options.backgroundImageBitmap ? 0x000000 : this.options.backgroundColor });
    const camera = this.updateCameraReaction(time);
    this.applyCameraReactionTransform(camera.offsetX, camera.offsetY, camera.scale);
    this.renderAmbientParticles(time, isPlaying);

    this.overlayGraphics.clear();
    this.rippleGraphics.clear();
    this.trackGraphics.forEach((g) => {
      g.clear();
      g.visible = false;
    });
    this.hideUnusedMarkerEmojis(0);

    if (midiData && midiData.notes.length > 0) {
      this.renderPianoRoll(time, midiData);
    }
    this.renderElements(time, midiData, audioDuration, transitionStartTime, transitionEndTime);
    this.updatePostFilters();

    const bloomEnabled = !!this.options.bloomEnabled;
    const bloomIntensity = Math.max(0, Math.min(2, (this.options.bloomIntensity ?? 0) * 2));
    const bloomRadius = Math.max(0, Math.min(50, this.options.bloomRadius ?? 0));
    if (this.bloomSprite && this.bloomSpriteSecondary && this.bloomFilter && bloomEnabled && bloomIntensity > 0.001 && bloomRadius > 0.1 && this.container) {
      if (!this.bloomTexture) {
        this.bloomTexture = PIXI.RenderTexture.create({
          width: this.options.width,
          height: this.options.height,
          resolution: 0.5,
          antialias: false,
        });
      } else if (this.bloomTexture.width !== this.options.width || this.bloomTexture.height !== this.options.height) {
        this.bloomTexture.resize(this.options.width, this.options.height, 0.5);
      }
      this.renderer.render({ container: this.container, target: this.bloomTexture, clear: true });
      this.bloomSprite.texture = this.bloomTexture;
      this.bloomSpriteSecondary.texture = this.bloomTexture;
      this.bloomSprite.visible = true;
      this.bloomSprite.alpha = Math.min(1, bloomIntensity) * 0.8;
      this.bloomSpriteSecondary.visible = bloomIntensity > 1.001;
      this.bloomSpriteSecondary.alpha = Math.max(0, bloomIntensity - 1) * 0.8;
      const blurStrength = Math.max(0.2, bloomRadius * 0.18);
      this.bloomFilter.strengthX = blurStrength;
      this.bloomFilter.strengthY = blurStrength;
    } else if (this.bloomSprite && this.bloomSpriteSecondary) {
      this.bloomSprite.visible = false;
      this.bloomSpriteSecondary.visible = false;
      if (this.bloomTexture) {
        this.bloomSprite.texture = this.bloomTexture;
        this.bloomSpriteSecondary.texture = this.bloomTexture;
      } else {
        this.bloomSprite.texture = PIXI.Texture.EMPTY;
        this.bloomSpriteSecondary.texture = PIXI.Texture.EMPTY;
      }
    }

    this.renderScreenFade(time, audioDuration, transitionStartTime, transitionEndTime);

    this.renderer.render(this.stage);
  }

  private getMarkerEmojiSprite(index: number): PIXI.Text {
    const existing = this.markerEmojiPool[index];
    if (existing) return existing;
    const sprite = new PIXI.Text({
      text: '',
      style: {
        fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif',
        fontSize: 64,
      },
    });
    sprite.anchor.set(0.5);
    sprite.visible = false;
    this.markerEmojiPool[index] = sprite;
    this.markerEmojiLayer?.addChild(sprite);
    return sprite;
  }

  private getElementTextSprite(key: ElementTextKey) {
    const existing = this.elementTextPool.get(key);
    if (existing) return existing;
    const style = key === 'chord'
      ? { fontSize: 50, fill: 0x67e8f9 }
      : key === 'chord-components'
        ? { fontSize: 20, fill: 0x9ca3af }
      : { fontSize: 50, fill: 0xffffff };
    const sprite = new PIXI.Text({
      text: '',
      style: {
        ...style,
        fontFamily: getElementFontFamily(key === 'chord' || key === 'chord-components' ? this.displayedChordFontFamily : this.displayedTitleFontFamily),
        fontWeight: '600',
        letterSpacing: 0.4,
        align: 'center',
        dropShadow: {
          color: 0x000000,
          alpha: 0.52,
          blur: 4,
          distance: 2,
          angle: Math.PI / 2,
        },
      },
    });
    sprite.anchor.set(0.5, 0);
    sprite.visible = false;
    this.elementTextPool.set(key, sprite);
    this.elementTextLayer?.addChild(sprite);
    return sprite;
  }

  private renderElements(
    time: number,
    midiData?: MidiRenderData | null,
    audioDuration?: number,
    transitionStartTime = 0,
    transitionEndTime?: number,
  ) {
    const width = this.options.width;
    const height = this.options.height;
    const title = this.getElementTextSprite('title');
    const titleText = (this.options.titleText ?? '').split(/\r?\n/).slice(0, 2).join('\n');
    const titlePlacement = getTitlePlacement(this.options.titlePosition ?? 'bottom-center', width, height);
    const titleTime = time + (this.options.introDelay ?? 0) - (this.options.offsetTime ?? 0);
    const titleEndTime = transitionEndTime ?? (audioDuration !== undefined ? audioDuration + (this.options.introDelay ?? 0) : midiData?.duration);
    const titleEnabled = this.options.titleEnabled ?? false;
    const titleActive = titleEnabled && titleText.trim().length > 0;
    const titleAnimation = getElementAnimation(titleActive, titleTime, titleEndTime, this.options.titleEntrance, transitionStartTime);
    this.titleDisplayText = titleActive ? titleText : '';
    if (title.text !== this.titleDisplayText) title.text = this.titleDisplayText;
    const titleFontSize = this.options.titleSize ?? 40;
    const titleFill = this.options.titleColor ?? 0xffffff;
    const titleFontFamily = getElementFontFamily(this.displayedTitleFontFamily);
    if (title.style.fontSize !== titleFontSize) title.style.fontSize = titleFontSize;
    if (title.style.fill !== titleFill) title.style.fill = titleFill;
    if (title.style.fontFamily !== titleFontFamily) title.style.fontFamily = titleFontFamily;
    title.anchor.set(titlePlacement.anchorX, titlePlacement.anchorY);
    title.position.set(titlePlacement.x, titlePlacement.y + titleAnimation.offsetY);
    title.scale.set(titleAnimation.scale);
    title.alpha = titleAnimation.opacity;
    title.visible = this.titleDisplayText.length > 0 && titleAnimation.opacity > 0.001;

    const chordTrackIds = new Set(this.options.chordTrackIds ?? []);
    const chordEnabled = this.options.chordEnabled ?? false;
    const chordTrackKey = [...chordTrackIds].sort((a, b) => a - b).join(',');
    if (this.lastChordSource !== midiData || this.lastChordTrackKey !== chordTrackKey) {
      this.lastChordName = null;
      this.lastChordDetectedTime = null;
    }
    this.lastChordSource = midiData ?? null;
    this.lastChordTrackKey = chordTrackKey;
    if (midiData && (this.noteWindowSource !== midiData || !this.noteWindowIndex)) {
      this.noteWindowSource = midiData;
      this.noteWindowIndex = buildNoteIndex(midiData.notes);
    }
    const activeChordRange = midiData && this.noteWindowIndex
      ? getActiveRange(this.noteWindowIndex, time)
      : { start: 0, end: midiData?.notes.length ?? 0 };
    const detectedChord = chordEnabled && chordTrackIds.size > 0 && midiData
      ? detectChordAtTime(
        midiData.notes,
        time,
        track => chordTrackIds.has(track),
        activeChordRange.start,
        activeChordRange.end,
      )
      : null;
    if (this.lastChordDetectedTime !== null && time < this.lastChordDetectedTime) {
      this.lastChordName = null;
      this.lastChordDetectedTime = null;
    }
    if (detectedChord) {
      this.lastChordName = detectedChord.name;
      this.lastChordDetectedTime = time;
    } else if (!chordEnabled || chordTrackIds.size === 0) {
      this.lastChordName = null;
      this.lastChordDetectedTime = null;
    }
    const chordSprite = this.getElementTextSprite('chord');
    const chordComponentsSprite = this.getElementTextSprite('chord-components');
    const heldChord = this.lastChordName !== null
      && this.lastChordDetectedTime !== null
      && time - this.lastChordDetectedTime <= CHORD_HOLD_SECONDS
      ? this.lastChordName
      : null;
    const chord = chordEnabled ? detectedChord?.name ?? heldChord ?? (chordTrackIds.size > 0 ? NO_CHORD_LABEL : null) : null;
    const chordComponents = detectedChord?.components ?? '';
    const titlePosition = this.options.titlePosition ?? 'bottom-center';
    const chordPosition = this.options.chordPosition ?? 'top-center';
    const chordOffsetY = titleActive && titlePosition === chordPosition
      ? titlePosition.startsWith('bottom') ? -(this.options.titleSize ?? 40) - 12 : (this.options.titleSize ?? 40) + 12
      : 0;
    const chordPlacement = getTitlePlacement(chordPosition, width, height, 32, chordOffsetY);
    const nextChordText = chord ?? '';
    const chordFontSize = this.options.chordSize ?? 40;
    const chordFill = this.options.chordColor ?? 0x67e8f9;
    const chordFontFamily = getElementFontFamily(this.displayedChordFontFamily);
    if (chordSprite.text !== nextChordText) chordSprite.text = nextChordText;
    if (chordSprite.style.fontSize !== chordFontSize) chordSprite.style.fontSize = chordFontSize;
    if (chordSprite.style.fill !== chordFill) chordSprite.style.fill = chordFill;
    if (chordSprite.style.fontFamily !== chordFontFamily) chordSprite.style.fontFamily = chordFontFamily;
    const componentSize = chordFontSize * CHORD_COMPONENT_SCALE;
    const chordCodeY = chordPosition.startsWith('bottom')
      ? chordPlacement.y - componentSize - 8
      : chordPlacement.y;
    const chordComponentsY = chordPosition.startsWith('bottom')
      ? chordPlacement.y
      : chordPlacement.y + chordFontSize + 8;
    chordSprite.anchor.set(chordPlacement.anchorX, chordPlacement.anchorY);
    chordSprite.position.set(chordPlacement.x, chordCodeY);
    chordSprite.alpha = 1;
    chordSprite.visible = chord !== null;
    if (chordComponentsSprite.text !== chordComponents) chordComponentsSprite.text = chordComponents;
    if (chordComponentsSprite.style.fontSize !== componentSize) chordComponentsSprite.style.fontSize = componentSize;
    if (chordComponentsSprite.style.fill !== chordFill) chordComponentsSprite.style.fill = chordFill;
    if (chordComponentsSprite.style.fontFamily !== chordFontFamily) chordComponentsSprite.style.fontFamily = chordFontFamily;
    chordComponentsSprite.anchor.set(chordPlacement.anchorX, chordPosition.startsWith('bottom') ? 1 : 0);
    chordComponentsSprite.position.set(chordPlacement.x, chordComponentsY);
    chordComponentsSprite.alpha = 0.78;
    chordComponentsSprite.visible = chordComponents.length > 0;
  }

  private hideUnusedMarkerEmojis(visibleCount: number) {
    for (let i = visibleCount; i < this.markerEmojiPool.length; i++) {
      this.markerEmojiPool[i].visible = false;
    }
  }

  private getBrushGeometry(note: NoteRect, variant: number): BrushGeometry {
    const width = Math.max(0, Math.round(note.noteW * 4) / 4);
    const height = Math.max(0, Math.round(note.noteH * 4) / 4);
    const key = `${note.brushSeed}:${variant}:${width}:${height}`;
    const cached = this.brushGeometryCache.get(key);
    if (cached) return cached;
    if (this.brushGeometryCache.size >= 4096) this.brushGeometryCache.clear();
    const geometry = {
      points: getBrushStrokePath(0, 0, width, height, variant, note.brushSeed),
      segments: getBrushStrokeSegments(0, 0, width, height, variant, note.brushSeed),
    };
    this.brushGeometryCache.set(key, geometry);
    return geometry;
  }

  private renderPianoRoll(time: number, midiData: MidiRenderData) {
    if (!this.rippleGraphics || !this.overlayGraphics || !this.notesLayer) return;
    const width = this.options.width;
    const height = this.options.height;
    const reactionX = width * Math.max(0, Math.min(1, this.options.noteReactionPosition ?? 0.5));
    const scrollStep = SCROLL_PIXELS_PER_SECOND * this.options.scrollSpeed;
    const horizontalMarkerScale = computeMarkerHorizontalScale(this.options.scrollSpeed);
    const pMin = this.options.pitchMin ?? midiData.pitchMin ?? 0;
    const pMax = this.options.pitchMax ?? midiData.pitchMax ?? 127;
    const pitchRange = Math.max(1, pMax - pMin + 1);
    const verticalMarkerScale = computeMarkerVerticalScale(pitchRange);
    const SEMITONE = height / pitchRange;
    // Note height scales inversely with pitch range (wider range → thinner notes)
    const noteScale = 24 / pitchRange;
    const noteThickness = Math.max(0.25, Math.min(3, this.options.noteThickness ?? 1));
    const NOTE_H = (this.options.noteHeight ?? 10) * noteScale * noteThickness;
    const markerBaseNoteH = (this.options.noteHeight ?? 10) * (24 / 83) * noteThickness;
    const MARKER_PAD = 8;
    const MARKER_SIZE_MULTIPLIER = 1.3;
    const SINK_AMOUNT = 12;
    const RELEASE_TIME = 0.34;
    const DEPTH_FALLOFF = 0.25;

    const wavePhase = Math.sin(time * 12 * Math.PI);
    const brushVariant = getBrushStrokeVariant(time);

    this.resetBuckets();
    let markerEmojiIndex = 0;

    const mutedTracks = this.options.mutedTracks;
    const trackOrderMap = this.options.trackOrder;
    // Slider value (0..1) maps to internal strength 0..2, so default 0.5 = previous 1.0 look
    const perspective = (this.options.perspectiveAmount ?? 0.5) * 2;

    // Unified perspective decay (orderIdx = visual position, 0 = closest)
    const decay = (orderIdx: number) => 1 - Math.exp(-orderIdx * DEPTH_FALLOFF);
    const sizeScaleFor = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.28;
    const scrollScaleFor = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.45;
    const centerY = height / 2;

    if (this.options.showPlayheadLine) {
      this.overlayGraphics.beginPath();
      this.overlayGraphics.rect(reactionX - 1, 0, 2, height);
      this.overlayGraphics.fill({ color: this.options.playheadColor ?? 0xffffff, alpha: 0.32 });
    }

    const prevTime = this.lastRippleTime;
    if (this.releasedModulationByNote.size > 0) {
      for (const [id, entry] of this.releasedModulationByNote.entries()) {
        if (time > entry.expiresAt) this.releasedModulationByNote.delete(id);
      }
    }
    if (this.lastActiveModulationByNote.size > 0) {
      for (const [id, entry] of this.lastActiveModulationByNote.entries()) {
        if (time > entry.expiresAt) this.lastActiveModulationByNote.delete(id);
      }
    }
    const rippleIdKeepWindowSec = 2;
    if (this.triggeredRippleIds.size > 0) {
      const expireBefore = time - rippleIdKeepWindowSec;
      for (const [id, noteTime] of this.triggeredRippleIds.entries()) {
        if (noteTime < expireBefore) this.triggeredRippleIds.delete(id);
      }
    }
    if (prevTime !== null && time < prevTime - 0.001) {
      this.triggeredRippleIds.clear();
      this.rippleEffects = [];
      this.releasedModulationByNote.clear();
      this.lastActiveModulationByNote.clear();
      this.cameraState.x = 0;
      this.cameraState.y = 0;
      this.cameraState.vx = 0;
      this.cameraState.vy = 0;
      this.cameraState.punch = 0;
      this.cameraState.punchV = 0;
      this.cameraState.lastTime = time;
    }
    const allowTriggerByTime = prevTime === null || (time - prevTime) <= 0.18;
    const rippleStyle = this.options.noteRippleStyle ?? 'ring';
    const noteAnimationStyle = this.options.noteAnimationStyle ?? 'sink';
    const animationAmount = Math.max(0, Math.min(2, this.options.noteAnimationAmount ?? 1));
    const vibratoDepth = Math.max(0, Math.min(2, this.options.vibratoDepth ?? 1));
    const pitchBendDepth = Math.max(0, Math.min(2, this.options.pitchBendDepth ?? 1));
    if (this.noteWindowSource !== midiData || !this.noteWindowIndex) {
      this.noteWindowSource = midiData;
      this.noteWindowIndex = buildNoteIndex(midiData.notes);
    }
    const noteWindowSec = width / Math.max(0.01, scrollStep * 0.1) + 2;
    const visibleRange = getVisibleRange(this.noteWindowIndex, time, noteWindowSec, this.options.scrollSpeed, width, 0.8);
    for (let noteIdx = visibleRange.start; noteIdx < visibleRange.end; noteIdx++) {
      const note = midiData.notes[noteIdx];
      const track = note.track ?? 0;
      if (mutedTracks?.[track]) continue;
      const orderIdx = trackOrderMap?.[track] ?? track;
      const baseTrackColor = this.options.trackColors?.[track] ?? DEFAULT_TRACK_COLORS[track % DEFAULT_TRACK_COLORS.length];
      const triggerColor = mixColor(lightenColor(baseTrackColor, 152), 0xffffff, 0.52);

      const trackScroll = scrollStep * scrollScaleFor(orderIdx);
      const baseNoteX = reactionX + (note.time - time) * trackScroll;
      const baseNoteW = Math.max(4, note.duration * trackScroll);

      if (baseNoteX + baseNoteW <= 0 || baseNoteX >= width) continue;

      const sizeScale = sizeScaleFor(orderIdx);
      const noteH = NOTE_H * sizeScale;
      const baseY_center = (pMax - note.pitch) * SEMITONE;
      const dt = time - note.time;
      const isActive = dt >= 0 && dt < note.duration;
      const isJustReleased = !isActive && dt >= note.duration && (dt - note.duration) < RELEASE_TIME;
      const noteEndTime = note.time + note.duration;
      const modulationKey = buildNoteTriggerKey({ noteIdx, track, time: note.time, pitch: note.pitch });
      const brushSeed = hashSeed(track, noteIdx, note.time, note.pitch);
      const automationTime = Math.max(note.time, Math.min(noteEndTime - 0.0001, time));
      const rawVibratoNow = getInterpolated(getTrackAutomation(midiData.cc1, track), automationTime);
      const vibratoNow = Math.max(0, Math.min(1, rawVibratoNow > 1 ? rawVibratoNow / 127 : rawVibratoNow));
      const waveBaseNow = wavePhase * vibratoNow * vibratoDepth * (1.5 + SEMITONE * 0.12);
      const pitchBendNow = getInterpolated(getTrackAutomation(midiData.pitchBend, track), automationTime);
      const pbBaseNow = -pitchBendNow * 2 * SEMITONE * pitchBendDepth;

      let sinkOffset = 0;
      let stretchHeightScale = 1;
      if (isActive || isJustReleased) {
        if (isActive) {
          if (noteAnimationStyle === 'stretch') {
            stretchHeightScale = computeStretchScale(dt, animationAmount);
          } else {
            sinkOffset = SINK_AMOUNT * animationAmount * computeSinkAmount(dt, note.duration);
          }
        } else {
          if (noteAnimationStyle === 'stretch') {
            stretchHeightScale = computeStretchScale(dt, animationAmount);
          } else if (noteAnimationStyle === 'sink') {
            sinkOffset = SINK_AMOUNT * animationAmount * computeSinkAmount(dt, note.duration);
          }
        }
      }

      let modulationOffset = 0;
      if (isActive) {
        this.releasedModulationByNote.delete(modulationKey);
        modulationOffset = (waveBaseNow + pbBaseNow);
        this.lastActiveModulationByNote.set(modulationKey, {
          value: modulationOffset,
          expiresAt: noteEndTime + RELEASE_TIME + 0.5,
        });
      } else if (isJustReleased) {
        if (!this.releasedModulationByNote.has(modulationKey)) {
          const seedValue = this.lastActiveModulationByNote.get(modulationKey)?.value ?? 0;
          this.releasedModulationByNote.set(modulationKey, {
            value: seedValue,
            expiresAt: noteEndTime + RELEASE_TIME + 0.5,
          });
        }
        const releaseProgress = Math.max(0, Math.min(1, (dt - note.duration) / RELEASE_TIME));
        const releaseFade = 1 - Math.pow(releaseProgress, 1.5);
        const released = this.releasedModulationByNote.get(modulationKey);
        modulationOffset = (released?.value ?? 0) * releaseFade;
      } else {
        this.releasedModulationByNote.delete(modulationKey);
        this.lastActiveModulationByNote.delete(modulationKey);
      }
      const rawY_center = baseY_center + modulationOffset + sinkOffset;
      const stretchedNoteH = noteH * stretchHeightScale;
      // Perspective Y compression toward vertical vanishing point (screen center)
      const compressedMid = centerY + (rawY_center - centerY) * sizeScale;
      const noteX = baseNoteX;
      const noteY = compressedMid - stretchedNoteH / 2;

      if (allowTriggerByTime) {
        const crossed = didCrossNoteTime(prevTime, time, note.time);
        if (crossed) {
          const triggerId = buildNoteTriggerKey({ noteIdx, track, time: note.time, pitch: note.pitch });
          if (!this.triggeredRippleIds.has(triggerId)) {
            this.triggeredRippleIds.set(triggerId, note.time);
            const noteSeed = brushSeed;
            this.triggerCameraReaction(track, noteSeed);
            if (rippleStyle !== 'none') {
              if (rippleStyle === 'spark') {
                const sparkCount = 6 + Math.floor(hash01(track, noteIdx, note.time, note.pitch) * 3);
                const sparks = Array.from({ length: sparkCount }, (_, i) => ({
                  angle: (Math.PI * 2 * i) / sparkCount + (hash01(track, noteIdx, i, 1) - 0.5) * 0.34,
                  length: 20 + hash01(track, noteIdx, i, 2) * 22,
                  speed: 24 + hash01(track, noteIdx, i, 3) * 38,
                  phase: hash01(track, noteIdx, i, 4) * Math.PI * 2,
                }));
                this.rippleEffects.push({
                  kind: 'spark',
                  x: reactionX,
                  y: compressedMid,
                  color: triggerColor,
                  scale: Math.max(0.55, Math.min(1, sizeScale)),
                  createdAt: time,
                  duration: 0.34,
                  sparks,
                });
              } else if (rippleStyle === 'flare') {
                this.rippleEffects.push({
                  kind: 'flare',
                  x: reactionX,
                  y: compressedMid,
                  color: triggerColor,
                  scale: Math.max(0.55, Math.min(1, sizeScale)),
                  createdAt: time,
                  duration: 0.42,
                  radius: 10 + Math.min(24, noteH * 1.5),
                });
              } else {
                this.rippleEffects.push({
                  kind: 'ring',
                  x: reactionX,
                  y: compressedMid,
                  color: triggerColor,
                  scale: Math.max(0.55, Math.min(1, sizeScale)),
                  createdAt: time,
                  duration: 0.3,
                  radius: 22 + Math.min(20, noteH * 1.8),
                });
              }
            }
          }
        }
      }

      const alpha = 1;
      const glowAlpha = computeGlowAlpha(dt, note.duration);

      if (isActive) {
        this.bucket(this.activeByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha: glowAlpha, brushSeed });
        this.bucket(this.markersByTrack, track).push({ cy: compressedMid, dt, duration: note.duration });
        this.trackPresence.add(track);
      } else if (isJustReleased) {
        // Also add markers for just-released notes (for fade-out animation)
        this.bucket(this.markersByTrack, track).push({ cy: compressedMid, dt, duration: note.duration });
        this.bucket(this.inactiveByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha, brushSeed });
        this.trackPresence.add(track);
        if (glowAlpha > 0.01) {
          this.bucket(this.activeByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha: glowAlpha, brushSeed });
        }
      } else {
        this.bucket(this.inactiveByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha, brushSeed });
        this.trackPresence.add(track);
      }
    }

    // Draw farthest (highest visual order) first → closest (order 0) last
    const orderOf = (t: number) => trackOrderMap?.[t] ?? t;
    this.trackPresence.forEach((t) => this.sortedTracksScratch.push(t));
    this.sortedTracksScratch.sort((a, b) => orderOf(b) - orderOf(a));
    const allTracks = this.sortedTracksScratch;

    for (const track of allTracks) {
      const g = this.getTrackGraphics(track);
      g.visible = true;
      g.filters = null;
      const baseColor = this.options.trackColors?.[track] ?? DEFAULT_TRACK_COLORS[track % DEFAULT_TRACK_COLORS.length];
      const brightColor = lightenColor(baseColor);
      const lineStyle = resolveTrackLineStyle(this.options, track);
      const roundnessFactor = lineStyle === 'brush' ? 0 : Math.max(0, Math.min(1, this.options.noteRoundness ?? 0));
      const outlineWidth = 2;
      const gradientStart = mixColor(baseColor, 0xffffff, 0.3);
      const gradientEnd = mixColor(baseColor, 0x000000, 0.24);
      const brightGradientStart = mixColor(brightColor, 0xffffff, 0.24);
      const brightGradientEnd = mixColor(brightColor, 0x000000, 0.2);
      const drawNote = (note: NoteRect, color: number, alphaMul = 1) => {
        const finalAlpha = Math.max(0, Math.min(1, note.alpha * alphaMul));
        if (finalAlpha <= 0) return;
        const drawSegment = (x: number, w: number, segmentColor: number, round = true) => {
          if (w <= 0) return;
          g.beginPath();
          if (round && roundnessFactor > 0) {
            const r = Math.min(note.noteH / 2, w / 2) * roundnessFactor;
            g.roundRect(x, note.noteY, w, note.noteH, r);
          } else {
            g.rect(x, note.noteY, w, note.noteH);
          }
          if (lineStyle === 'outline') {
            g.stroke({ color: segmentColor, alpha: finalAlpha, width: outlineWidth });
          } else {
            g.fill({ color: segmentColor, alpha: finalAlpha });
          }
        };
        if (lineStyle === 'brush') {
          const geometry = this.getBrushGeometry(note, brushVariant);
          g.beginPath();
          g.moveTo(note.noteX + geometry.points[0].x, note.noteY + geometry.points[0].y);
          for (let i = 1; i < geometry.points.length; i++) {
            g.lineTo(note.noteX + geometry.points[i].x, note.noteY + geometry.points[i].y);
          }
          g.closePath();
          g.fill({ color, alpha: finalAlpha });
          g.stroke({ color, alpha: finalAlpha * 0.18, width: Math.max(0.7, Math.min(2.2, note.noteH * 0.24)) });
          for (const segment of geometry.segments) {
            g.beginPath();
            g.moveTo(note.noteX + segment.x1, note.noteY + segment.y1);
            g.lineTo(note.noteX + segment.x2, note.noteY + segment.y2);
            g.stroke({ color, alpha: finalAlpha * segment.alpha, width: segment.width });
          }
        } else if (lineStyle === 'gradient' && note.noteW > 4) {
          // Pixi.Graphics has no native linear-gradient fill; we approximate with dense strips.
          // To avoid visible seams between strips, draw a slight overlap.
          const baseStart = color === brightColor ? brightGradientStart : gradientStart;
          const baseEnd = color === brightColor ? brightGradientEnd : gradientEnd;
          // Tiny notes tend to lose rounded corners with strip-based fills.
          // Use a single rounded segment so Rounded is still visible.
          // Keep this threshold a bit generous to avoid edge-cases around tiny notes.
          const tinyGradientRoundedCutoff = Math.max(14, note.noteH * 2.4);
          if (roundnessFactor > 0 && note.noteW <= tinyGradientRoundedCutoff) {
            const t = 0.5;
            drawSegment(note.noteX, note.noteW, mixColor(baseStart, baseEnd, t), true);
            return;
          }
          const maxR = Math.min(note.noteH / 2, note.noteW / 2) * roundnessFactor;
          if (maxR <= 0.001 || note.noteW <= maxR * 2 + 2) {
            const segments = Math.max(10, Math.min(140, Math.round(note.noteW / 5.5)));
            const segmentW = note.noteW / segments;
            const overlap = Math.max(0.35, Math.min(0.8, segmentW * 0.22));
            for (let i = 0; i < segments; i++) {
              const segStart = note.noteX + i * segmentW;
              const segEnd = i === segments - 1 ? (note.noteX + note.noteW) : (segStart + segmentW);
              const center = (segStart + segEnd) * 0.5;
              const t = Math.max(0, Math.min(1, (center - note.noteX) / note.noteW));
              const x = i === 0 ? segStart : (segStart - overlap * 0.5);
              const w = i === segments - 1
                ? (segEnd - x)
                : (segEnd - x + overlap);
              drawSegment(x, w, mixColor(baseStart, baseEnd, t), maxR > 0.001);
            }
          } else {
            const leftCapW = maxR * 2;
            const rightCapW = maxR * 2;
            drawSegment(note.noteX, leftCapW, baseStart, true);
            drawSegment(note.noteX + note.noteW - rightCapW, rightCapW, baseEnd, true);
            const midStart = note.noteX + maxR;
            const midEnd = note.noteX + note.noteW - maxR;
            const midW = Math.max(0, midEnd - midStart);
            if (midW > 0.001) {
              const segments = Math.max(8, Math.min(128, Math.round(midW / 5.5)));
              const segmentW = midW / segments;
              const overlap = Math.max(0.3, Math.min(0.7, segmentW * 0.2));
              for (let i = 0; i < segments; i++) {
                const segStart = midStart + i * segmentW;
                const segEnd = i === segments - 1 ? midEnd : (segStart + segmentW);
                const center = (segStart + segEnd) * 0.5;
                const t = Math.max(0, Math.min(1, (center - note.noteX) / note.noteW));
                const x = i === 0 ? segStart : (segStart - overlap * 0.5);
                const w = i === segments - 1
                  ? (segEnd - x)
                  : (segEnd - x + overlap);
                drawSegment(x, w, mixColor(baseStart, baseEnd, t), false);
              }
            }
          }
        } else {
          drawSegment(note.noteX, note.noteW, color);
        }
      };
      // Inactive notes
      const inactive = this.inactiveByTrack.get(track);
      if (inactive?.length) {
        for (const note of inactive) {
          drawNote(note, baseColor);
        }
      }

      // Active notes (bright)
      const active = this.activeByTrack.get(track);
      if (active?.length) {
        for (const note of active) {
          drawNote(note, brightColor);
        }
      }

      // Markers (with scale animation + shape)
      const markers = this.markersByTrack.get(track);
      if (markers?.length) {
        const markerColor = mixColor(baseColor, brightColor, 0.35);
        const shape = resolveTrackMarkerShape(this.options, track);
        if (shape === 'none') continue;
        const markerEmoji = (this.options.markerEmoji ?? '⭐').trim() || '⭐';
        for (const { cy, dt: mDt, duration: mDur } of markers) {
          const markerState = computeMarkerState(mDt, mDur);
          if (!markerState.visible) continue;
          const scale = markerState.scale;
          const alpha = markerState.alpha;
          const trackSize = sizeScaleFor(orderOf(track));
          const markerBaseSize = markerBaseNoteH + MARKER_PAD * 2;
          const sz = markerBaseSize * trackSize * scale * MARKER_SIZE_MULTIPLIER * horizontalMarkerScale * verticalMarkerScale;
          if (shape === 'emoji') {
            const emojiSprite = this.getMarkerEmojiSprite(markerEmojiIndex++);
            if (emojiSprite.text !== markerEmoji) emojiSprite.text = markerEmoji;
            // Keep fontSize fixed (64) and resize via scale to avoid re-rasterizing text textures every frame
            const emojiSize = Math.max(10, sz * 1.37);
            emojiSprite.alpha = alpha;
            emojiSprite.position.set(reactionX, cy);
            emojiSprite.scale.set(emojiSize / 64);
            emojiSprite.visible = true;
            continue;
          }
          g.beginPath();
          if (shape === 'diamond') {
            const diamondSize = sz * 1.2;
            g.moveTo(reactionX, cy - diamondSize / 2);
            g.lineTo(reactionX + diamondSize / 2, cy);
            g.lineTo(reactionX, cy + diamondSize / 2);
            g.lineTo(reactionX - diamondSize / 2, cy);
            g.closePath();
          } else if (shape === 'heart') {
            drawHeartPath(g, reactionX, cy, sz * 1.4);
          } else {
            g.rect(reactionX - sz / 2, cy - sz / 2, sz, sz);
          }
          g.fill({ color: markerColor, alpha });
        }
      }
    }
    this.hideUnusedMarkerEmojis(markerEmojiIndex);

    // Ensure layer order follows depth: far -> near.
    allTracks.forEach((track, idx) => {
      const g = this.trackGraphics.get(track);
      if (!g || !this.notesLayer) return;
      if (this.notesLayer.getChildIndex(g) !== idx) {
        this.notesLayer.setChildIndex(g, idx);
      }
    });

    this.rippleEffects = this.rippleEffects.filter((ripple) => (time - ripple.createdAt) <= ripple.duration);
    for (const ripple of this.rippleEffects) {
      const t = Math.max(0, Math.min(1, (time - ripple.createdAt) / ripple.duration));
      const eased = easeOutExpo(t);
      const scale = Math.max(0.55, Math.min(1.1, ripple.scale ?? 1));
      if (ripple.kind === 'ring') {
        const maxRadius = (ripple.radius ?? 28) * scale;
        const growth = 1 - Math.pow(1 - t, 2.35);
        const radius = Math.max(1, maxRadius * growth);
        const alpha = Math.min(1, 1.34 * Math.pow(1 - t, 0.98));
        if (alpha <= 0.001) continue;
        const flash = Math.max(0, 1 - t * 6);
        if (flash > 0.001) {
          this.rippleGraphics.beginPath();
          this.rippleGraphics.arc(ripple.x, ripple.y, (1.8 + flash * 3.2) * scale, 0, Math.PI * 2);
          this.rippleGraphics.fill({ color: 0xffffff, alpha: flash * 0.58 });
        }
        this.rippleGraphics.beginPath();
        this.rippleGraphics.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2);
        this.rippleGraphics.stroke({ color: ripple.color, alpha, width: (1.2 + (1 - t) * 0.9) * scale });
      } else if (ripple.kind === 'spark') {
        const sparks = ripple.sparks ?? [];
        const sparkAlpha = Math.pow(1 - t, 1.75);
        if (sparkAlpha <= 0.002) continue;
        const launchFast = easeOutExpo(Math.min(1, t * 2.6));
        const launchSoft = 1 - Math.pow(1 - t, 1.4);
        const launch = Math.min(1, launchFast * 0.72 + launchSoft * 0.28);
        const flashAlpha = Math.max(0, 1 - t * 4.6);
        if (flashAlpha > 0.001) {
          this.rippleGraphics.beginPath();
          this.rippleGraphics.arc(ripple.x, ripple.y, (3.2 + (1 - t) * 5.4) * scale, 0, Math.PI * 2);
          this.rippleGraphics.fill({ color: 0xffffff, alpha: flashAlpha * 0.95 });
          this.rippleGraphics.beginPath();
          this.rippleGraphics.arc(ripple.x, ripple.y, (5.8 + (1 - t) * 9.6) * scale, 0, Math.PI * 2);
          this.rippleGraphics.fill({ color: ripple.color, alpha: flashAlpha * 0.46 });
        }
        for (const spark of sparks) {
          const endR = (spark.length * launch + spark.speed * t * 0.32) * scale;
          const startR = Math.max(0, endR - (7 + 10 * (1 - t)) * scale);
          const cos = Math.cos(spark.angle);
          const sin = Math.sin(spark.angle);
          const wobble = Math.sin(spark.phase + t * 14) * (1 - t) * 2.2;
          const startX = ripple.x + cos * startR - sin * wobble;
          const startY = ripple.y + sin * startR + cos * wobble;
          const endX = ripple.x + cos * endR - sin * wobble;
          const endY = ripple.y + sin * endR + cos * wobble;
          const midX = startX + (endX - startX) * 0.45;
          const midY = startY + (endY - startY) * 0.45;
          this.rippleGraphics.beginPath();
          this.rippleGraphics.moveTo(startX, startY);
          this.rippleGraphics.lineTo(midX, midY);
          this.rippleGraphics.stroke({ color: ripple.color, alpha: Math.min(1, sparkAlpha * 1.45), width: 1.8 * scale });
          this.rippleGraphics.beginPath();
          this.rippleGraphics.moveTo(midX, midY);
          this.rippleGraphics.lineTo(endX, endY);
          this.rippleGraphics.stroke({ color: ripple.color, alpha: sparkAlpha * 0.62, width: 1.05 * scale });
          this.rippleGraphics.beginPath();
          this.rippleGraphics.arc(endX, endY, (0.8 + (1 - t) * 0.8) * scale, 0, Math.PI * 2);
          this.rippleGraphics.fill({ color: ripple.color, alpha: sparkAlpha * 0.48 });
        }
      } else {
        const flareRadius = (ripple.radius ?? 18) * (0.35 + eased * 1.2) * scale;
        const coreAlpha = Math.pow(1 - t, 2.2);
        if (coreAlpha > 0.001) {
          this.rippleGraphics.beginPath();
          this.rippleGraphics.arc(ripple.x, ripple.y, flareRadius * 0.22, 0, Math.PI * 2);
          this.rippleGraphics.fill({ color: 0xffffff, alpha: coreAlpha * 0.35 });
        }
        const shells = [
          { r: flareRadius * 1.28, a: coreAlpha * 0.18 },
          { r: flareRadius * 0.9, a: coreAlpha * 0.3 },
          { r: flareRadius * 0.56, a: coreAlpha * 0.46 },
        ];
        for (const shell of shells) {
          if (shell.a <= 0.001) continue;
          this.rippleGraphics.beginPath();
          this.rippleGraphics.arc(ripple.x, ripple.y, shell.r, 0, Math.PI * 2);
          this.rippleGraphics.fill({ color: ripple.color, alpha: shell.a });
        }
      }
    }
    this.lastRippleTime = time;
  }

  public destroy() {
    this.destroyed = true;
    if (this.bgSprite) {
      this.contentLayer?.removeChild(this.bgSprite);
      this.bgSprite.destroy(true);
      this.bgSprite = null;
    }
    if (this.bloomTexture) {
      this.bloomTexture.destroy(true);
      this.bloomTexture = null;
    }
    this.colorGradeFilter?.destroy();
    this.colorGradeFilter = null;
    this.fisheyeFilter?.destroy();
    this.fisheyeFilter = null;
    this.bloomFilter?.destroy();
    this.bloomFilter = null;
    this.bloomFisheyeFilter?.destroy();
    this.bloomFisheyeFilter = null;
    if (this.stage) {
      this.stage.destroy({ children: true });
      this.stage = null;
    }
    if (this.renderer) {
      this.renderer.destroy(true);
      this.renderer = null;
    }
    this.contentLayer = null;
    this.postLayer = null;
    this.container = null;
    this.backgroundGraphics = null;
    this.notesLayer = null;
    this.markerEmojiLayer = null;
    this.elementTextLayer = null;
    this.overlayLayer = null;
    this.overlayGraphics = null;
    this.screenFadeGraphics = null;
    this.rippleGraphics = null;
    this.trackGraphics.clear();
    this.brushGeometryCache.clear();
    this.markerEmojiPool = [];
    this.elementTextPool.clear();
    this.bloomSprite = null;
    this.bloomSpriteSecondary = null;
    this.bgBitmap = null;
    this.rippleEffects = [];
    this.triggeredRippleIds.clear();
    this.releasedModulationByNote.clear();
    this.lastActiveModulationByNote.clear();
    this.noteWindowIndex = null;
    this.noteWindowSource = null;
    this.inactiveByTrack.clear();
    this.activeByTrack.clear();
    this.markersByTrack.clear();
    this.trackPresence.clear();
    this.sortedTracksScratch.length = 0;
    this.fontLoadPromises.clear();
    this.lastPostFilterKey = '';
    this.lastBloomFisheyeEnabled = null;
    this.lastRippleTime = null;
    this.lastChordName = null;
    this.lastChordDetectedTime = null;
    this.lastChordSource = null;
    this.lastChordTrackKey = '';
    this.titleDisplayText = '';
    this.lastAmbientTime = null;
    this.ambientParticles = [];
    this.ambientGraphics = null;
    this.cameraState = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      punch: 0,
      punchV: 0,
      lastTime: null,
    };
  }

  private getTrackGraphics(track: number): PIXI.Graphics {
    let g = this.trackGraphics.get(track);
    if (!g) {
      g = new PIXI.Graphics();
      this.trackGraphics.set(track, g);
      this.notesLayer?.addChild(g);
    }
    return g;
  }

  private resetBuckets() {
    this.inactiveByTrack.forEach((v) => { v.length = 0; });
    this.activeByTrack.forEach((v) => { v.length = 0; });
    this.markersByTrack.forEach((v) => { v.length = 0; });
    this.trackPresence.clear();
    this.sortedTracksScratch.length = 0;
  }

  private bucket<T>(map: Map<number, T[]>, track: number): T[] {
    const existing = map.get(track);
    if (existing) return existing;
    const next: T[] = [];
    map.set(track, next);
    return next;
  }
}
