import * as PIXI from 'pixi.js';
import type { MidiData } from '../audio/MidiParser';
import { computeBackgroundPlacement } from './backgroundPlacement';

const TRACK_COLORS = [
  0x06b6d4, 0xf97316, 0x8b5cf6, 0x22c55e,
  0xec4899, 0x3b82f6, 0xeab308, 0xef4444,
  0x14b8a6, 0xd946ef, 0x84cc16, 0xf43f5e,
  0x0ea5e9, 0xa855f7, 0xfb923c, 0x64748b,
];

function lightenColor(color: number, amount = 110): number {
  const r = Math.min(255, ((color >> 16) & 0xff) + amount);
  const g = Math.min(255, ((color >> 8) & 0xff) + amount);
  const b = Math.min(255, (color & 0xff) + amount);
  return (r << 16) | (g << 8) | b;
}

function mixColor(colorA: number, colorB: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const ar = (colorA >> 16) & 0xff;
  const ag = (colorA >> 8) & 0xff;
  const ab = colorA & 0xff;
  const br = (colorB >> 16) & 0xff;
  const bg = (colorB >> 8) & 0xff;
  const bb = colorB & 0xff;
  const r = Math.round(ar + (br - ar) * clamped);
  const g = Math.round(ag + (bg - ag) * clamped);
  const b = Math.round(ab + (bb - ab) * clamped);
  return (r << 16) | (g << 8) | b;
}

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const fract = (x: number) => x - Math.floor(x);
const hash01 = (...vals: number[]) => {
  let h = 0;
  for (let i = 0; i < vals.length; i++) {
    h += Math.sin(vals[i] * 12.9898 + h * 78.233) * 43758.5453;
  }
  return fract(Math.sin(h) * 43758.5453);
};

export interface RenderOptions {
  width: number;
  height: number;
  fps: number;
  backgroundColor: number;
  backgroundImageOpacity?: number;
  backgroundFrameAspect?: number;
  scrollSpeed: number;
  backgroundImageBitmap?: ImageBitmap | null;
  introDelay: number;
  trackColors?: Record<number, number>;
  noteHeight?: number;
  pitchMin?: number;
  pitchMax?: number;
  mutedTracks?: Record<number, boolean>;
  markerShape?: 'rect' | 'diamond' | 'heart' | 'none';
  defaultMarkerShape?: 'rect' | 'diamond' | 'heart' | 'none';
  trackMarkerShapes?: Record<number, 'rect' | 'diamond' | 'heart' | 'none'>;
  trackLineStyles?: Record<number, 'solid' | 'outline' | 'gradient' | 'dashed'>;
  perspectiveAmount?: number;
  trackOrder?: Record<number, number>;
  showPlayheadLine?: boolean;
  noteLineStyle?: 'solid' | 'outline' | 'gradient' | 'dashed';
  noteRoundness?: number;
  noteRippleStyle?: 'none' | 'ring' | 'spark' | 'flare';
  ambientEnabled?: boolean;
  ambientParticleAmount?: number;
  ambientParticleSize?: number;
  ambientDriftSpeed?: number;
  ambientOpacity?: number;
  ambientDirection?: 'top_down' | 'right_left';
  bloomEnabled?: boolean;
  bloomIntensity?: number;
  bloomRadius?: number;
  offsetTime?: number;
  cameraReactionEnabled?: boolean;
  cameraReactionPunch?: number;
  cameraReactionShake?: number;
  cameraReactionDecay?: number;
  cameraReactionSourceTrack?: number | null;
  cameraReactionPeriodic?: 'off' | 'quarter' | 'bar';
}

export class VidiRenderer {
  public renderer: PIXI.Renderer | null = null;
  public stage: PIXI.Container | null = null;
  private options: RenderOptions;
  private container: PIXI.Container | null = null;
  private ambientGraphics: PIXI.Graphics | null = null;
  private notesLayer: PIXI.Container | null = null;
  private overlayGraphics: PIXI.Graphics | null = null;
  private rippleGraphics: PIXI.Graphics | null = null;
  private bloomSprite: PIXI.Sprite | null = null;
  private bloomSpriteSecondary: PIXI.Sprite | null = null;
  private bloomFilter: PIXI.BlurFilter | null = null;
  private bloomTexture: PIXI.Texture | null = null;
  private bgSprite: PIXI.Sprite | null = null;
  private bgBitmap: ImageBitmap | null = null;
  private viewportWidth: number;
  private viewportHeight: number;
  private trackGraphics = new Map<number, PIXI.Graphics>();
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
  private triggeredRippleIds = new Set<string>();
  private lastRippleTime: number | null = null;
  private lastCameraPeriodicStep: number | null = null;
  private ambientParticles: Array<{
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

  constructor(options: RenderOptions) {
    this.options = options;
    this.viewportWidth = options.width;
    this.viewportHeight = options.height;
  }

  private applyViewportTransform() {
    if (!this.renderer || !this.stage) return;
    const vw = Math.max(1, Math.round(this.viewportWidth));
    const vh = Math.max(1, Math.round(this.viewportHeight));
    this.renderer.resize(vw, vh);
    const logicalW = Math.max(1, this.options.width);
    const logicalH = Math.max(1, this.options.height);
    this.stage.scale.set(vw / logicalW, vh / logicalH);
  }

  private fitBackgroundImage() {
    if (!this.bgSprite || !this.bgBitmap) return;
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
    initial: boolean,
    direction: 'top_down' | 'right_left'
  ) {
    const width = this.options.width;
    const height = this.options.height;
    if (direction === 'right_left') {
      p.x = initial ? Math.random() * width : (width + 8 + Math.random() * 24);
      p.y = Math.random() * height;
    } else {
      p.x = Math.random() * width;
      p.y = initial ? Math.random() * height : (-8 - Math.random() * 24);
    }
    p.sizeMul = 0.7 + Math.random() * 0.9;
    p.speedMul = 0.6 + Math.random() * 1.1;
    p.swayAmp = 2 + Math.random() * 12;
    p.swayFreq = 0.12 + Math.random() * 0.55;
    p.swayPhase = Math.random() * Math.PI * 2;
    p.life = 6 + Math.random() * 10;
    p.age = initial ? Math.random() * p.life : 0;
  }

  private renderAmbientParticles(time: number) {
    if (!this.ambientGraphics) return;
    if (!this.options.ambientEnabled) {
      this.ambientGraphics.clear();
      this.lastAmbientTime = time;
      return;
    }
    const direction = this.options.ambientDirection === 'right_left' ? 'right_left' : 'top_down';
    const amount = Math.max(0, Math.min(500, Math.round(this.options.ambientParticleAmount ?? 120)));
    this.ambientGraphics.clear();
    if (amount <= 0) {
      this.lastAmbientTime = time;
      return;
    }

    while (this.ambientParticles.length < amount) {
      const p = {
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
      this.resetAmbientParticle(p, true, direction);
      this.ambientParticles.push(p);
    }
    if (this.ambientParticles.length > amount) {
      this.ambientParticles.length = amount;
    }

    const dtRaw = this.lastAmbientTime === null ? (1 / 60) : (time - this.lastAmbientTime);
    const dt = Math.max(1 / 240, Math.min(1 / 20, Number.isFinite(dtRaw) ? dtRaw : (1 / 60)));
    this.lastAmbientTime = time;

    const baseSize = Math.max(0.5, Math.min(3, this.options.ambientParticleSize ?? 1.5));
    const driftSpeed = Math.max(0, Math.min(2, this.options.ambientDriftSpeed ?? 0.6));
    const maxOpacity = Math.max(0, Math.min(1, this.options.ambientOpacity ?? 0.5));
    const width = this.options.width;
    const height = this.options.height;

    for (const p of this.ambientParticles) {
      p.age += dt;
      if (direction === 'right_left') {
        p.x -= (12 + 42 * p.speedMul) * driftSpeed * dt;
        p.y += Math.sin(time * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
        if (p.y < -8) p.y = height + 8;
        if (p.y > height + 8) p.y = -8;
        if (p.x < -8 || p.age >= p.life) {
          this.resetAmbientParticle(p, false, direction);
        }
      } else {
        p.y += (12 + 42 * p.speedMul) * driftSpeed * dt;
        p.x += Math.sin(time * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
        if (p.x < -8) p.x = width + 8;
        if (p.x > width + 8) p.x = -8;
        if (p.y > height + 8 || p.age >= p.life) {
          this.resetAmbientParticle(p, false, direction);
        }
      }

      const t = Math.max(0, Math.min(1, p.age / p.life));
      const envelope = Math.pow(Math.sin(Math.PI * t), 1.2);
      const alpha = maxOpacity * envelope;
      if (alpha <= 0.002) continue;
      const r = Math.max(0.5, Math.min(4, baseSize * p.sizeMul));
      this.ambientGraphics.beginPath();
      this.ambientGraphics.arc(p.x, p.y, r, 0, Math.PI * 2);
      this.ambientGraphics.fill({ color: 0xffffff, alpha });
    }
  }

  private updateCameraReaction(time: number) {
    const decay = Math.max(0, Math.min(1, this.options.cameraReactionDecay ?? 0.5));
    const dtRaw = this.cameraState.lastTime === null ? (1 / 60) : (time - this.cameraState.lastTime);
    const dt = Math.max(1 / 240, Math.min(1 / 20, Number.isFinite(dtRaw) ? dtRaw : (1 / 60)));
    const frameScale = dt * 60;
    this.cameraState.lastTime = time;

    const velDamping = Math.max(0.32, 0.76 - decay * 0.22);
    const posDamping = Math.max(0.5, 0.9 - decay * 0.2);
    this.cameraState.x += this.cameraState.vx * frameScale;
    this.cameraState.y += this.cameraState.vy * frameScale;
    this.cameraState.vx *= Math.pow(velDamping, frameScale);
    this.cameraState.vy *= Math.pow(velDamping, frameScale);
    this.cameraState.x *= Math.pow(posDamping, frameScale);
    this.cameraState.y *= Math.pow(posDamping, frameScale);

    const spring = 0.2 + decay * 0.24;
    const punchDamping = Math.max(0.28, 0.74 - decay * 0.2);
    this.cameraState.punch += this.cameraState.punchV * frameScale;
    this.cameraState.punchV -= this.cameraState.punch * spring * frameScale;
    this.cameraState.punchV *= Math.pow(punchDamping, frameScale);
    this.cameraState.punch *= Math.pow(0.88 - decay * 0.22, frameScale);
    if (Math.abs(this.cameraState.punch) < 0.00001) this.cameraState.punch = 0;

    const offsetX = Math.max(-32, Math.min(32, this.cameraState.x));
    const offsetY = Math.max(-32, Math.min(32, this.cameraState.y));
    const scale = 1 + Math.max(0, Math.min(0.12, this.cameraState.punch));
    return { offsetX, offsetY, scale };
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
    // Background is outside the camera-transformed containers, so leave its transform intact.
    applyToDisplay(this.container);
    applyToDisplay(this.bloomSprite);
    applyToDisplay(this.bloomSpriteSecondary);
  }

  private triggerCameraReaction(track: number, forced = false) {
    if (!this.options.cameraReactionEnabled) return;
    const sourceTrack = this.options.cameraReactionSourceTrack;
    if (!forced && (typeof sourceTrack !== 'number' || track !== sourceTrack)) return;
    const punchStrength = Math.max(0, Math.min(1, this.options.cameraReactionPunch ?? 0.5));
    const shakeStrength = Math.max(0, Math.min(1, this.options.cameraReactionShake ?? 0.5));
    if (punchStrength <= 0.0001 && shakeStrength <= 0.0001) return;

    const angle = Math.random() * Math.PI * 2;
    const shakeKick = (0.35 + Math.random() * 0.55) * shakeStrength * 3;
    this.cameraState.vx += Math.cos(angle) * shakeKick;
    this.cameraState.vy += Math.sin(angle) * shakeKick;
    this.cameraState.punchV += (0.02 + Math.random() * 0.03) * punchStrength;
  }

  private triggerPeriodicCameraReaction(time: number, bpm?: number) {
    if (!this.options.cameraReactionEnabled) {
      this.lastCameraPeriodicStep = null;
      return;
    }
    if (typeof this.options.cameraReactionSourceTrack === 'number') {
      this.lastCameraPeriodicStep = null;
      return;
    }
    const mode = this.options.cameraReactionPeriodic ?? 'off';
    if (mode === 'off') {
      this.lastCameraPeriodicStep = null;
      return;
    }
    const safeBpm = Math.max(1, bpm ?? 120);
    const beatSec = 60 / safeBpm;
    const periodSec = mode === 'bar' ? beatSec * 4 : beatSec;
    const step = Math.floor(time / periodSec);
    if (this.lastCameraPeriodicStep === null) {
      this.lastCameraPeriodicStep = step;
      return;
    }
    if (step > this.lastCameraPeriodicStep) {
      const triggerCount = Math.min(4, step - this.lastCameraPeriodicStep);
      for (let i = 0; i < triggerCount; i++) {
        this.triggerCameraReaction(-1, true);
      }
    }
    this.lastCameraPeriodicStep = step;
  }

  async init(canvas?: HTMLCanvasElement | OffscreenCanvas) {
    this.renderer = await PIXI.autoDetectRenderer({
        view: canvas as PIXI.ICanvas,
        width: this.viewportWidth,
        height: this.viewportHeight,
        background: this.options.backgroundColor,
        resolution: 1,
        antialias: true,
        hello: false,
    }) as PIXI.Renderer;
    this.renderer.background.color = this.options.backgroundImageBitmap ? 0x000000 : this.options.backgroundColor;

    this.stage = new PIXI.Container();
    this.container = new PIXI.Container();
    this.ambientGraphics = new PIXI.Graphics();
    this.notesLayer = new PIXI.Container();
    this.overlayGraphics = new PIXI.Graphics();
    this.rippleGraphics = new PIXI.Graphics();
    this.rippleGraphics.blendMode = 'add';
    this.bloomSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
    this.bloomSprite.visible = false;
    this.bloomSprite.blendMode = 'add';
    this.bloomSpriteSecondary = new PIXI.Sprite(PIXI.Texture.EMPTY);
    this.bloomSpriteSecondary.visible = false;
    this.bloomSpriteSecondary.blendMode = 'add';
    this.bloomFilter = new PIXI.BlurFilter({ strength: 4, quality: 2 });
    this.bloomSprite.filters = [this.bloomFilter];
    this.bloomSpriteSecondary.filters = [this.bloomFilter];

    this.stage.addChild(this.container);
    this.container.addChild(this.ambientGraphics);
    this.container.addChild(this.notesLayer);
    this.container.addChild(this.overlayGraphics);
    this.container.addChild(this.rippleGraphics);
    this.stage.addChild(this.bloomSprite);
    this.stage.addChild(this.bloomSpriteSecondary);
    this.applyViewportTransform();
  }

  public setViewportSize(width: number, height: number) {
    const nextWidth = Math.max(1, width);
    const nextHeight = Math.max(1, height);
    if (this.viewportWidth === nextWidth && this.viewportHeight === nextHeight) return;
    this.viewportWidth = nextWidth;
    this.viewportHeight = nextHeight;
    this.applyViewportTransform();
  }

  public updateOptions(newOptions: Partial<RenderOptions>) {
    this.options = { ...this.options, ...newOptions };
    if (this.renderer && (newOptions.backgroundColor !== undefined || newOptions.backgroundImageBitmap !== undefined)) {
        this.renderer.background.color = this.options.backgroundImageBitmap ? 0x000000 : this.options.backgroundColor;
    }
    if (this.renderer && (newOptions.width !== undefined || newOptions.height !== undefined)) {
        this.applyViewportTransform();
    }
  }

  public renderFrame(time: number, midiData?: MidiData | null) {
    if (!this.renderer || !this.stage || !this.overlayGraphics || !this.rippleGraphics) return;
    this.renderer.background.clearBeforeRender = true;

    // Swap background sprite when the ImageBitmap identity changes
    if (this.options.backgroundImageBitmap !== this.bgBitmap) {
        if (this.bgSprite) {
            this.stage.removeChild(this.bgSprite);
            this.bgSprite.destroy(true);
            this.bgSprite = null;
        }
        this.bgBitmap = this.options.backgroundImageBitmap ?? null;
        if (this.bgBitmap) {
            const texture = PIXI.Texture.from(this.bgBitmap);
            this.bgSprite = new PIXI.Sprite(texture);
            this.bgSprite.anchor.set(0, 0);
            this.bgSprite.alpha = Math.max(0, Math.min(1, this.options.backgroundImageOpacity ?? 1));
            this.stage.addChildAt(this.bgSprite, 0);
            this.fitBackgroundImage();
            this.renderer.background.color = 0x000000;
        } else {
            this.renderer.background.color = this.options.backgroundColor;
        }
    }
    if (this.bgSprite) {
      this.fitBackgroundImage();
      this.bgSprite.alpha = Math.max(0, Math.min(1, this.options.backgroundImageOpacity ?? 1));
    }
    const camera = this.updateCameraReaction(time);
    this.applyCameraReactionTransform(camera.offsetX, camera.offsetY, camera.scale);
    this.renderAmbientParticles(time);

    this.overlayGraphics.clear();
    this.rippleGraphics.clear();
    this.trackGraphics.forEach((g) => {
      g.clear();
      g.visible = false;
    });

    if (midiData && midiData.notes.length > 0) {
      this.renderPianoRoll(time, midiData);
    }

    const bloomEnabled = !!this.options.bloomEnabled;
    const bloomIntensity = Math.max(0, Math.min(2, (this.options.bloomIntensity ?? 0) * 2));
    const bloomRadius = Math.max(0, Math.min(50, this.options.bloomRadius ?? 0));
    if (this.bloomSprite && this.bloomSpriteSecondary && this.bloomFilter && bloomEnabled && bloomIntensity > 0.001 && bloomRadius > 0.1 && this.container) {
      if (this.bloomTexture) {
        this.bloomTexture.destroy(true);
        this.bloomTexture = null;
      }
      this.bloomTexture = this.renderer.generateTexture({
        target: this.container,
        frame: new PIXI.Rectangle(0, 0, this.options.width, this.options.height),
        resolution: 0.25,
        antialias: false,
      });
      this.bloomSprite.texture = this.bloomTexture;
      this.bloomSpriteSecondary.texture = this.bloomTexture;
      this.bloomSprite.visible = true;
      this.bloomSprite.alpha = Math.min(1, bloomIntensity) * 0.8;
      this.bloomSpriteSecondary.visible = bloomIntensity > 1.001;
      this.bloomSpriteSecondary.alpha = Math.max(0, bloomIntensity - 1) * 0.8;
      this.bloomSprite.width = this.options.width;
      this.bloomSprite.height = this.options.height;
      this.bloomSpriteSecondary.width = this.options.width;
      this.bloomSpriteSecondary.height = this.options.height;
      const blurStrength = Math.max(0.2, bloomRadius * 0.18);
      this.bloomFilter.strengthX = blurStrength;
      this.bloomFilter.strengthY = blurStrength;
    } else if (this.bloomSprite && this.bloomSpriteSecondary) {
      this.bloomSprite.visible = false;
      this.bloomSpriteSecondary.visible = false;
      if (this.bloomTexture) {
        this.bloomTexture.destroy(true);
        this.bloomTexture = null;
      }
      this.bloomSprite.texture = PIXI.Texture.EMPTY;
      this.bloomSpriteSecondary.texture = PIXI.Texture.EMPTY;
    }

    this.renderer.render(this.stage);
  }

  private renderPianoRoll(time: number, midiData: MidiData) {
    if (!this.rippleGraphics || !this.overlayGraphics || !this.notesLayer) return;
    const width = this.options.width;
    const height = this.options.height;
    const centerX = width / 2;
    const scrollStep = 270 * this.options.scrollSpeed;
    const pMin = this.options.pitchMin ?? 0;
    const pMax = this.options.pitchMax ?? 127;
    const pitchRange = Math.max(1, pMax - pMin);
    const SEMITONE = height / pitchRange;
    // Note height scales inversely with pitch range (wider range → thinner notes)
    const noteScale = 36 / pitchRange;
    const NOTE_H = (this.options.noteHeight ?? 10) * noteScale;
    const MARKER_PAD = 8;
    const MARKER_W = 16;
    const SINK_AMOUNT = 12;
    const ATTACK_TIME = 0.05;
    const RELEASE_TIME = 0.18;
    const DEPTH_FALLOFF = 0.25;

    // Smooth interpolation between 0.1s-resolution stored MIDI values
    const getInterpolated = (map: Map<number, number>, t: number): number => {
      const k0 = Math.floor(t * 10) / 10;
      const k1 = Math.round((k0 + 0.1) * 10) / 10;
      const v0 = map.get(k0) ?? 0;
      if (k0 === k1) return v0;
      const v1 = map.get(k1) ?? 0;
      return v0 + (v1 - v0) * (t - k0) * 10;
    };

    const vibrato   = getInterpolated(midiData.cc1, time);
    const waveBase  = Math.sin(time * 12 * Math.PI) * (vibrato / 127) * 7;
    const pitchBend = getInterpolated(midiData.pitchBend, time);
    const pbBase    = -pitchBend * 2 * SEMITONE;

    const MARKER_ATTACK = 0.02;
    const MARKER_RELEASE = 0.04;

    type NoteRect = { noteX: number; noteY: number; noteW: number; noteH: number; alpha: number };
    type MarkerInfo = { cy: number; dt: number; duration: number };
    const inactiveByTrack = new Map<number, NoteRect[]>();
    const activeByTrack   = new Map<number, NoteRect[]>();
    const markersByTrack  = new Map<number, MarkerInfo[]>();

    const mutedTracks = this.options.mutedTracks;
    const trackOrderMap = this.options.trackOrder;
    // Slider value (0..1) maps to internal strength 0..2, so default 0.5 = previous 1.0 look
    const perspective = (this.options.perspectiveAmount ?? 0.5) * 2;

    // Unified perspective decay (orderIdx = visual position, 0 = closest)
    const decay = (orderIdx: number) => 1 - Math.exp(-orderIdx * DEPTH_FALLOFF);
    const depthScaleFor  = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.65;
    const sizeScaleFor   = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.28;
    const scrollScaleFor = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.35;
    const centerY = height / 2;

    if (this.options.showPlayheadLine) {
      this.overlayGraphics.beginPath();
      this.overlayGraphics.rect(centerX - 1, 0, 2, height);
      this.overlayGraphics.fill({ color: 0xffffff, alpha: 0.32 });
    }

    const prevTime = this.lastRippleTime;
    if (prevTime !== null && time < prevTime - 0.001) {
      this.triggeredRippleIds.clear();
      this.rippleEffects = [];
      this.lastCameraPeriodicStep = null;
      this.cameraState.x = 0;
      this.cameraState.y = 0;
      this.cameraState.vx = 0;
      this.cameraState.vy = 0;
      this.cameraState.punch = 0;
      this.cameraState.punchV = 0;
      this.cameraState.lastTime = time;
    }
    const allowTriggerByTime = prevTime === null || (time - prevTime) <= 0.18;
    const rippleStyle = this.options.noteRippleStyle ?? 'none';
    this.triggerPeriodicCameraReaction(time, midiData.bpm);

    midiData.notes.forEach((note, noteIdx) => {
      const track = note.track ?? 0;
      if (mutedTracks?.[track]) return;
      const orderIdx = trackOrderMap?.[track] ?? track;
      const triggerColor = lightenColor(this.options.trackColors?.[track] ?? TRACK_COLORS[track % TRACK_COLORS.length]);

      const trackScroll = scrollStep * scrollScaleFor(orderIdx);
      const noteX = centerX + (note.time - time) * trackScroll;
      const noteW = Math.max(4, note.duration * trackScroll);

      if (noteX + noteW <= 0 || noteX >= width) return;

      const depthScale = depthScaleFor(orderIdx);
      const sizeScale  = sizeScaleFor(orderIdx);
      const noteH      = NOTE_H * sizeScale;
      const baseY      = (pMax - note.pitch) * SEMITONE - (noteH - NOTE_H) / 2;
      const dt             = time - note.time;
      const isActive       = dt >= 0 && dt < note.duration;
      const isJustReleased = !isActive && dt >= note.duration && (dt - note.duration) < RELEASE_TIME;

      let sinkOffset = 0;
      if (isActive || isJustReleased) {
        if (isActive) {
          // Attack: quick ease-in then hold at max while note ON (fixed amount, no perspective)
          const eased = easeInOutCubic(Math.min(1, dt / ATTACK_TIME));
          sinkOffset = SINK_AMOUNT * eased * depthScale;
        } else {
          // Release: smooth ease-out after note OFF
          const relProgress = (dt - note.duration) / RELEASE_TIME;
          const eased = easeOutQuart(1 - relProgress);
          sinkOffset = SINK_AMOUNT * eased * depthScale;
        }
      }

      const rawY = baseY + waveBase * depthScale + pbBase * depthScale + sinkOffset;
      // Perspective Y compression toward vertical vanishing point (screen center)
      const noteMid = rawY + noteH / 2;
      const compressedMid = centerY + (noteMid - centerY) * sizeScale;
      const noteY = compressedMid - noteH / 2;

      if (allowTriggerByTime) {
        const crossed = prevTime === null
          ? Math.abs(time - note.time) <= (1 / 120)
          : (prevTime < note.time && time >= note.time);
        if (crossed) {
          const triggerId = `${noteIdx}:${track}:${note.time.toFixed(4)}:${note.pitch}`;
          if (!this.triggeredRippleIds.has(triggerId)) {
            this.triggeredRippleIds.add(triggerId);
            this.triggerCameraReaction(track);
            if (rippleStyle === 'none') return;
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
                x: centerX,
                y: noteY + noteH / 2,
                color: triggerColor,
                scale: Math.max(0.55, Math.min(1, sizeScale)),
                createdAt: time,
                duration: 0.34,
                sparks,
              });
            } else if (rippleStyle === 'flare') {
              this.rippleEffects.push({
                kind: 'flare',
                x: centerX,
                y: noteY + noteH / 2,
                color: triggerColor,
                scale: Math.max(0.55, Math.min(1, sizeScale)),
                createdAt: time,
                duration: 0.42,
                radius: 10 + Math.min(24, noteH * 1.5),
              });
            } else {
              this.rippleEffects.push({
                kind: 'ring',
                x: centerX,
                y: noteY + noteH / 2,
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

      const alpha = 1;

      if (isActive) {
        if (!activeByTrack.has(track)) activeByTrack.set(track, []);
        activeByTrack.get(track)!.push({ noteX, noteY, noteW, noteH, alpha });
        if (!markersByTrack.has(track)) markersByTrack.set(track, []);
        markersByTrack.get(track)!.push({ cy: noteY + noteH / 2, dt, duration: note.duration });
      } else if (isJustReleased) {
        // Also add markers for just-released notes (for fade-out animation)
        if (!markersByTrack.has(track)) markersByTrack.set(track, []);
        markersByTrack.get(track)!.push({ cy: noteY + noteH / 2, dt, duration: note.duration });
        if (!activeByTrack.has(track)) activeByTrack.set(track, []);
        activeByTrack.get(track)!.push({ noteX, noteY, noteW, noteH, alpha });
      } else {
        if (!inactiveByTrack.has(track)) inactiveByTrack.set(track, []);
        inactiveByTrack.get(track)!.push({ noteX, noteY, noteW, noteH, alpha });
      }
    });

    // Draw farthest (highest visual order) first → closest (order 0) last
    const orderOf = (t: number) => trackOrderMap?.[t] ?? t;
    const allTracks = Array.from(new Set([
      ...inactiveByTrack.keys(),
      ...activeByTrack.keys(),
    ])).sort((a, b) => orderOf(b) - orderOf(a));

    for (const track of allTracks) {
      const g = this.getTrackGraphics(track);
      g.visible = true;
      g.filters = null;
      const baseColor   = this.options.trackColors?.[track] ?? TRACK_COLORS[track % TRACK_COLORS.length];
      const brightColor = lightenColor(baseColor);
      const lineStyle = this.options.trackLineStyles?.[track] ?? this.options.noteLineStyle ?? 'solid';
      const roundnessFactor = Math.max(0, Math.min(1, this.options.noteRoundness ?? 0));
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
        if (lineStyle === 'dashed' && note.noteW > 8) {
          const dash = 14;
          const gap = 8;
          let x = note.noteX;
          const end = note.noteX + note.noteW;
          while (x < end) {
            const segW = Math.min(dash, end - x);
            drawSegment(x, segW, color);
            x += dash + gap;
          }
        } else if (lineStyle === 'gradient' && note.noteW > 4) {
          const segments = Math.max(4, Math.min(24, Math.round(note.noteW / 14)));
          const segmentW = note.noteW / segments;
          const baseStart = color === brightColor ? brightGradientStart : gradientStart;
          const baseEnd = color === brightColor ? brightGradientEnd : gradientEnd;
          const maxR = Math.min(note.noteH / 2, note.noteW / 2) * roundnessFactor;
          if (maxR <= 0.001 || note.noteW <= maxR * 2 + 2) {
            for (let i = 0; i < segments; i++) {
              const x = note.noteX + segmentW * i;
              const w = (i === segments - 1) ? (note.noteX + note.noteW - x) : segmentW;
              const t = segments <= 1 ? 0 : i / (segments - 1);
              drawSegment(x, w, mixColor(baseStart, baseEnd, t), false);
            }
          } else {
            const leftColor = baseStart;
            const rightColor = baseEnd;
            const midStart = note.noteX + maxR;
            const midEnd = note.noteX + note.noteW - maxR;
            drawSegment(note.noteX, maxR * 2, leftColor, true);
            drawSegment(note.noteX + note.noteW - maxR * 2, maxR * 2, rightColor, true);
            const midW = Math.max(0, midEnd - midStart);
            if (midW > 0) {
              const midSegments = Math.max(4, Math.min(24, Math.round(midW / 12)));
              const midSegW = midW / midSegments;
              for (let i = 0; i < midSegments; i++) {
                const x = midStart + i * midSegW;
                const w = (i === midSegments - 1) ? (midStart + midW - x) : midSegW;
                const t = midSegments <= 1 ? 0 : i / (midSegments - 1);
                drawSegment(x, w, mixColor(leftColor, rightColor, t), false);
              }
            }
          }
        } else {
          drawSegment(note.noteX, note.noteW, color);
        }
      };
      // Inactive notes
      const inactive = inactiveByTrack.get(track);
      if (inactive?.length) {
        for (const note of inactive) {
          drawNote(note, baseColor);
        }
      }

      // Active notes (bright)
      const active = activeByTrack.get(track);
      if (active?.length) {
        for (const note of active) {
          drawNote(note, brightColor);
        }
      }

      // Markers (with scale animation + shape)
      const markers = markersByTrack.get(track);
      if (markers?.length) {
        const shape = this.options.trackMarkerShapes?.[track] ?? this.options.defaultMarkerShape ?? this.options.markerShape ?? 'diamond';
        if (shape === 'none') continue;
        for (const { cy, dt: mDt, duration: mDur } of markers) {
          let scale: number;
          if (mDt < mDur) {
            scale = easeOutQuart(Math.min(1, mDt / MARKER_ATTACK));
          } else {
            const relT = (mDt - mDur) / MARKER_RELEASE;
            scale = easeOutQuart(1 - Math.min(1, relT));
          }
          if (scale <= 0) continue;
          const trackSize = sizeScaleFor(orderOf(track));
          const sz = (NOTE_H + MARKER_PAD * 2) * trackSize * scale;
          g.beginPath();
          if (shape === 'diamond') {
            g.moveTo(centerX, cy - sz / 2);
            g.lineTo(centerX + sz / 2, cy);
            g.lineTo(centerX, cy + sz / 2);
            g.lineTo(centerX - sz / 2, cy);
            g.closePath();
          } else if (shape === 'heart') {
            const r = sz / 4;
            g.moveTo(centerX, cy + sz * 0.35);
            g.arc(centerX - r, cy - r * 0.2, r, Math.PI * 0.75, 0);
            g.arc(centerX + r, cy - r * 0.2, r, Math.PI, Math.PI * 0.25);
            g.closePath();
          } else {
            const mW = MARKER_W * scale * noteScale * trackSize;
            g.rect(centerX - mW / 2, cy - sz / 2, mW, sz);
          }
          g.fill(baseColor);
        }
      }
    }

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
        const alpha = Math.min(1, 1.2 * Math.pow(1 - t, 1.05));
        if (alpha <= 0.001) continue;
        const flash = Math.max(0, 1 - t * 6);
        if (flash > 0.001) {
          this.rippleGraphics.beginPath();
          this.rippleGraphics.arc(ripple.x, ripple.y, (1.8 + flash * 3.2) * scale, 0, Math.PI * 2);
          this.rippleGraphics.fill({ color: 0xffffff, alpha: flash * 0.45 });
        }
        this.rippleGraphics.beginPath();
        this.rippleGraphics.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2);
        this.rippleGraphics.stroke({ color: ripple.color, alpha, width: (1 + (1 - t) * 0.7) * scale });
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
          this.rippleGraphics.fill({ color: 0xffffff, alpha: flashAlpha * 0.8 });
          this.rippleGraphics.beginPath();
          this.rippleGraphics.arc(ripple.x, ripple.y, (5.8 + (1 - t) * 9.6) * scale, 0, Math.PI * 2);
          this.rippleGraphics.fill({ color: ripple.color, alpha: flashAlpha * 0.34 });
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
          this.rippleGraphics.stroke({ color: ripple.color, alpha: sparkAlpha * 1.28, width: 1.5 * scale });
          this.rippleGraphics.beginPath();
          this.rippleGraphics.moveTo(midX, midY);
          this.rippleGraphics.lineTo(endX, endY);
          this.rippleGraphics.stroke({ color: ripple.color, alpha: sparkAlpha * 0.45, width: 0.85 * scale });
          this.rippleGraphics.beginPath();
          this.rippleGraphics.arc(endX, endY, (0.8 + (1 - t) * 0.8) * scale, 0, Math.PI * 2);
          this.rippleGraphics.fill({ color: ripple.color, alpha: sparkAlpha * 0.35 });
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
    if (this.renderer) {
        this.renderer.destroy(true);
        this.renderer = null;
    }
    this.stage = null;
    this.container = null;
    this.notesLayer = null;
    this.overlayGraphics = null;
    this.rippleGraphics = null;
    this.trackGraphics.clear();
    if (this.bloomTexture) {
      this.bloomTexture.destroy(true);
      this.bloomTexture = null;
    }
    this.bloomFilter = null;
    this.bloomSprite = null;
    this.bloomSpriteSecondary = null;
    this.bgSprite = null;
    this.bgBitmap = null;
    this.rippleEffects = [];
    this.triggeredRippleIds.clear();
    this.lastRippleTime = null;
    this.lastCameraPeriodicStep = null;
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
}
