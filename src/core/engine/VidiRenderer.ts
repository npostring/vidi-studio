import * as PIXI from 'pixi.js';
import type { MidiData } from '../audio/MidiParser';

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

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

export interface RenderOptions {
  width: number;
  height: number;
  fps: number;
  backgroundColor: number;
  scrollSpeed: number;
  backgroundImageBitmap?: ImageBitmap | null;
  particleAmount: number;
  introDelay: number;
  trackColors?: Record<number, number>;
  noteHeight?: number;
  pitchMin?: number;
  pitchMax?: number;
  mutedTracks?: Record<number, boolean>;
  markerShape?: 'rect' | 'diamond' | 'heart' | 'none';
  perspectiveAmount?: number;
  trackOrder?: Record<number, number>;
}

export class VidiRenderer {
  public renderer: PIXI.Renderer | null = null;
  public stage: PIXI.Container | null = null;
  private options: RenderOptions;
  private container: PIXI.Container | null = null;
  private notesGraphics: PIXI.Graphics | null = null;
  private bgSprite: PIXI.Sprite | null = null;
  private bgBitmap: ImageBitmap | null = null;

  constructor(options: RenderOptions) {
    this.options = options;
  }

  async init(canvas?: HTMLCanvasElement | OffscreenCanvas) {
    this.renderer = await PIXI.autoDetectRenderer({
        view: canvas as PIXI.ICanvas,
        width: this.options.width,
        height: this.options.height,
        background: this.options.backgroundColor,
        resolution: 1,
        antialias: true,
        hello: false,
    }) as PIXI.Renderer;

    this.stage = new PIXI.Container();
    this.container = new PIXI.Container();
    this.notesGraphics = new PIXI.Graphics();

    this.stage.addChild(this.container);
    this.container.addChild(this.notesGraphics);
  }

  public updateOptions(newOptions: Partial<RenderOptions>) {
    this.options = { ...this.options, ...newOptions };
    if (this.renderer && newOptions.backgroundColor !== undefined) {
        this.renderer.background.color = newOptions.backgroundColor;
    }
  }

  public renderFrame(time: number, midiData?: MidiData | null) {
    if (!this.renderer || !this.stage || !this.notesGraphics) return;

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
            this.bgSprite.width = 1280;
            this.bgSprite.height = 720;
            this.bgSprite.alpha = 0.2;
            this.stage.addChildAt(this.bgSprite, 0);
        }
    }

    this.notesGraphics.clear();

    if (midiData && midiData.notes.length > 0) {
      this.renderPianoRoll(time, midiData);
    }

    this.renderer.render(this.stage);
  }

  private renderPianoRoll(time: number, midiData: MidiData) {
    if (!this.notesGraphics) return;
    const centerX = 640;
    const scrollStep = 270 * this.options.scrollSpeed;
    const pMin = this.options.pitchMin ?? 0;
    const pMax = this.options.pitchMax ?? 127;
    const pitchRange = Math.max(1, pMax - pMin);
    const SEMITONE = 720 / pitchRange;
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

    type NoteRect = { noteX: number; noteY: number; noteW: number; noteH: number };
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
    const centerY = 720 / 2;

    midiData.notes.forEach((note) => {
      const track = note.track ?? 0;
      if (mutedTracks?.[track]) return;
      const orderIdx = trackOrderMap?.[track] ?? track;

      const trackScroll = scrollStep * scrollScaleFor(orderIdx);
      const noteX = centerX + (note.time - time) * trackScroll;
      const noteW = Math.max(4, note.duration * trackScroll);

      if (noteX + noteW <= 0 || noteX >= 1280) return;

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

      if (isActive) {
        if (!activeByTrack.has(track)) activeByTrack.set(track, []);
        activeByTrack.get(track)!.push({ noteX, noteY, noteW, noteH });
        if (!markersByTrack.has(track)) markersByTrack.set(track, []);
        markersByTrack.get(track)!.push({ cy: noteY + noteH / 2, dt, duration: note.duration });
      } else if (isJustReleased) {
        // Also add markers for just-released notes (for fade-out animation)
        if (!markersByTrack.has(track)) markersByTrack.set(track, []);
        markersByTrack.get(track)!.push({ cy: noteY + noteH / 2, dt, duration: note.duration });
        if (!activeByTrack.has(track)) activeByTrack.set(track, []);
        activeByTrack.get(track)!.push({ noteX, noteY, noteW, noteH });
      } else {
        if (!inactiveByTrack.has(track)) inactiveByTrack.set(track, []);
        inactiveByTrack.get(track)!.push({ noteX, noteY, noteW, noteH });
      }
    });

    // Draw farthest (highest visual order) first → closest (order 0) last
    const orderOf = (t: number) => trackOrderMap?.[t] ?? t;
    const allTracks = Array.from(new Set([
      ...inactiveByTrack.keys(),
      ...activeByTrack.keys(),
    ])).sort((a, b) => orderOf(b) - orderOf(a));

    for (const track of allTracks) {
      const baseColor   = this.options.trackColors?.[track] ?? TRACK_COLORS[track % TRACK_COLORS.length];
      const brightColor = lightenColor(baseColor);
      // Inactive notes
      const inactive = inactiveByTrack.get(track);
      if (inactive?.length) {
        this.notesGraphics.beginPath();
        for (const { noteX, noteY, noteW, noteH } of inactive) {
          this.notesGraphics.rect(noteX, noteY, noteW, noteH);
        }
        this.notesGraphics.fill(baseColor);
      }

      // Active notes (bright)
      const active = activeByTrack.get(track);
      if (active?.length) {
        this.notesGraphics.beginPath();
        for (const { noteX, noteY, noteW, noteH } of active) {
          this.notesGraphics.rect(noteX, noteY, noteW, noteH);
        }
        this.notesGraphics.fill(brightColor);
      }

      // Markers (with scale animation + shape)
      const markers = markersByTrack.get(track);
      if (markers?.length) {
        const shape = this.options.markerShape ?? 'diamond';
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
          this.notesGraphics.beginPath();
          if (shape === 'diamond') {
            this.notesGraphics.moveTo(centerX, cy - sz / 2);
            this.notesGraphics.lineTo(centerX + sz / 2, cy);
            this.notesGraphics.lineTo(centerX, cy + sz / 2);
            this.notesGraphics.lineTo(centerX - sz / 2, cy);
            this.notesGraphics.closePath();
          } else if (shape === 'heart') {
            const r = sz / 4;
            this.notesGraphics.moveTo(centerX, cy + sz * 0.35);
            this.notesGraphics.arc(centerX - r, cy - r * 0.2, r, Math.PI * 0.75, 0);
            this.notesGraphics.arc(centerX + r, cy - r * 0.2, r, Math.PI, Math.PI * 0.25);
            this.notesGraphics.closePath();
          } else {
            const mW = MARKER_W * scale * noteScale * trackSize;
            this.notesGraphics.rect(centerX - mW / 2, cy - sz / 2, mW, sz);
          }
          this.notesGraphics.fill(baseColor);
        }
      }
    }
  }

  public destroy() {
    if (this.renderer) {
        this.renderer.destroy(true);
        this.renderer = null;
    }
    this.stage = null;
    this.container = null;
    this.notesGraphics = null;
    this.bgSprite = null;
    this.bgBitmap = null;
  }
}
