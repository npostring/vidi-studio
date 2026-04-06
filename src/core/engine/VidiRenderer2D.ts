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

function toHex(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

interface NoteRenderData {
  time: number;
  duration: number;
  pitch: number;
  track: number;
}

export interface MidiRenderData {
  notes: NoteRenderData[];
  cc1?: Map<number, number> | Record<number, number>;
  pitchBend?: Map<number, number> | Record<number, number>;
}

export interface RenderOptions2D {
  width: number;
  height: number;
  backgroundColor: number;
  scrollSpeed: number;
  backgroundImageBitmap?: ImageBitmap | null;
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

export class VidiRenderer2D {
  private options: RenderOptions2D;

  constructor(options: RenderOptions2D) {
    this.options = options;
  }

  public renderFrame(
    ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
    time: number,
    midiData: MidiRenderData
  ) {
    const { width, height, backgroundColor, scrollSpeed } = this.options;
    const adjustedTime = time;

    // 1. Background
    ctx.fillStyle = toHex(backgroundColor);
    ctx.fillRect(0, 0, width, height);

    // 2. Background image
    if (this.options.backgroundImageBitmap) {
        ctx.save();
        ctx.globalAlpha = 0.2;
        ctx.drawImage(this.options.backgroundImageBitmap, 0, 0, width, height);
        ctx.restore();
    }

    // 3. Piano Roll
    if (midiData && midiData.notes) {
        const centerX   = 640;
        const scrollStep = 270 * scrollSpeed;
        const pMin = this.options.pitchMin ?? 0;
        const pMax = this.options.pitchMax ?? 127;
        const pitchRange = Math.max(1, pMax - pMin);
        const SEMITONE   = height / pitchRange;
        // Note height scales inversely with pitch range (wider range → thinner notes)
        const noteScale = 36 / pitchRange;
        const NOTE_H     = (this.options.noteHeight ?? 10) * noteScale;
        const MARKER_PAD = 8;
        const MARKER_W   = 16;
        const SINK_AMOUNT = 12;
        const ATTACK_TIME = 0.05;
        const RELEASE_TIME = 0.18;
        const DEPTH_FALLOFF = 0.25;

        const getVal = (data: Map<number, number> | Record<number, number>, key: number): number =>
            data instanceof Map ? (data.get(key) ?? 0) : (data[key] ?? 0);

        const getInterpolated = (data: Map<number, number> | Record<number, number> | undefined, t: number): number => {
            if (!data) return 0;
            const k0 = Math.floor(t * 10) / 10;
            const k1 = Math.round((k0 + 0.1) * 10) / 10;
            const v0 = getVal(data, k0);
            if (k0 === k1) return v0;
            const v1 = getVal(data, k1);
            return v0 + (v1 - v0) * (t - k0) * 10;
        };

        const vibrato   = getInterpolated(midiData.cc1, adjustedTime);
        const waveBase  = Math.sin(adjustedTime * 12 * Math.PI) * (vibrato / 127) * 7;
        const pitchBend = getInterpolated(midiData.pitchBend, adjustedTime);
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
        const centerY = height / 2;

        midiData.notes.forEach((note) => {
            const track = note.track ?? 0;
            if (mutedTracks?.[track]) return;
            const orderIdx = trackOrderMap?.[track] ?? track;

            const trackScroll = scrollStep * scrollScaleFor(orderIdx);
            const noteX = centerX + (note.time - adjustedTime) * trackScroll;
            const noteW = Math.max(4, note.duration * trackScroll);

            if (noteX + noteW <= 0 || noteX >= width) return;

            const depthScale = depthScaleFor(orderIdx);
            const sizeScale  = sizeScaleFor(orderIdx);
            const noteH      = NOTE_H * sizeScale;
            const baseY      = (pMax - note.pitch) * SEMITONE - (noteH - NOTE_H) / 2;
            const dt             = adjustedTime - note.time;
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
                markersByTrack.get(track)!.push({ cy: noteY + noteH / 2, dt: dt, duration: note.duration });
            } else if (isJustReleased) {
                if (!markersByTrack.has(track)) markersByTrack.set(track, []);
                markersByTrack.get(track)!.push({ cy: noteY + noteH / 2, dt: dt, duration: note.duration });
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
            // Inactive
            const inactive = inactiveByTrack.get(track);
            if (inactive?.length) {
                ctx.fillStyle = toHex(baseColor);
                for (const { noteX, noteY, noteW, noteH } of inactive) {
                    ctx.fillRect(noteX, noteY, noteW, noteH);
                }
            }

            // Active (bright)
            const active = activeByTrack.get(track);
            if (active?.length) {
                ctx.fillStyle = toHex(brightColor);
                for (const { noteX, noteY, noteW, noteH } of active) {
                    ctx.fillRect(noteX, noteY, noteW, noteH);
                }
            }

            // Markers (with scale animation + shape)
            const markers = markersByTrack.get(track);
            if (markers?.length) {
                ctx.fillStyle = toHex(baseColor);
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
                    ctx.beginPath();
                    if (shape === 'diamond') {
                        ctx.moveTo(centerX, cy - sz / 2);
                        ctx.lineTo(centerX + sz / 2, cy);
                        ctx.lineTo(centerX, cy + sz / 2);
                        ctx.lineTo(centerX - sz / 2, cy);
                        ctx.closePath();
                    } else if (shape === 'heart') {
                        const r = sz / 4;
                        ctx.moveTo(centerX, cy + sz * 0.35);
                        ctx.arc(centerX - r, cy - r * 0.2, r, Math.PI * 0.75, 0);
                        ctx.arc(centerX + r, cy - r * 0.2, r, Math.PI, Math.PI * 0.25);
                        ctx.closePath();
                    } else {
                        const mW = MARKER_W * scale * noteScale * trackSize;
                        ctx.fillRect(centerX - mW / 2, cy - sz / 2, mW, sz);
                        continue;
                    }
                    ctx.fill();
                }
            }
        }
    }
  }
}
