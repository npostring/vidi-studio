import { computeBackgroundPlacement } from './backgroundPlacement';
import { DEFAULT_TRACK_COLORS } from './colorConstants';
import { createDeterministicRng, hashSeed, sampleRange } from './deterministicRng';
import { computeCameraReactionStep, resolveTrackLineStyle, resolveTrackMarkerShape } from './renderMath';
import { buildNoteTriggerKey, didCrossNoteTime } from './noteEventKeys';
import { computeGlowAlpha, computeMarkerState, computeSinkAmount, computeStretchScale, getDashedPattern } from './noteRenderMath';
import { buildNoteIndex, getVisibleRange, type NoteWindowIndex } from './noteWindowIndex';
import { easeOutExpo, hash01 } from './mathUtils';
import type { AmbientDirection, ExportRenderOptions } from './renderOptions';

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

function toHex(color: number): string {
    return '#' + color.toString(16).padStart(6, '0');
}

function drawHeartPath(ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, cx: number, cy: number, size: number) {
    const x = cx - size / 2;
    const y = cy - size / 2;
    ctx.moveTo(cx, y + size * 0.86);
    ctx.bezierCurveTo(
        x + size * 0.08, y + size * 0.58,
        x + size * 0.02, y + size * 0.33,
        x + size * 0.22, y + size * 0.22
    );
    ctx.bezierCurveTo(
        x + size * 0.38, y + size * 0.12,
        x + size * 0.5, y + size * 0.24,
        cx, y + size * 0.36
    );
    ctx.bezierCurveTo(
        x + size * 0.5, y + size * 0.24,
        x + size * 0.62, y + size * 0.12,
        x + size * 0.78, y + size * 0.22
    );
    ctx.bezierCurveTo(
        x + size * 0.98, y + size * 0.33,
        x + size * 0.92, y + size * 0.58,
        cx, y + size * 0.86
    );
    ctx.closePath();
}
interface AutomationEvent {
    time: number;
    value: number;
}
interface NoteRenderData {
    time: number;
    duration: number;
    pitch: number;
    track: number;
}
type NoteRect = {
    noteX: number;
    noteY: number;
    noteW: number;
    noteH: number;
    alpha: number;
};
type MarkerInfo = { cy: number; dt: number; duration: number };

export interface MidiRenderData {
    notes: NoteRenderData[];
    cc1?: Map<number, AutomationEvent[]> | Record<number, AutomationEvent[]>;
    pitchBend?: Map<number, AutomationEvent[]> | Record<number, AutomationEvent[]>;
    bpm?: number;
    pitchMin?: number;
    pitchMax?: number;
}

export class VidiRenderer2D {
    private options: ExportRenderOptions;
    private sceneCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
    private sceneCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;
    private sceneW = 0;
    private sceneH = 0;
    private bloomCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
    private bloomCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;
    private bloomW = 0;
    private bloomH = 0;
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
    private triggeredRippleIds = new Map<string, number>();
    private releasedModulationByNote = new Map<string, { value: number; expiresAt: number }>();
    private lastActiveModulationByNote = new Map<string, number>();
    private noteWindowIndex: NoteWindowIndex<NoteRenderData> | null = null;
    private noteWindowSource: MidiRenderData | null = null;
    private inactiveByTrack = new Map<number, NoteRect[]>();
    private activeByTrack = new Map<number, NoteRect[]>();
    private markersByTrack = new Map<number, MarkerInfo[]>();
    private trackPresence = new Set<number>();
    private sortedTracksScratch: number[] = [];
    private lastRippleTime: number | null = null;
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

    constructor(options: ExportRenderOptions) {
        this.options = options;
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

    private updateCameraReaction(time: number) {
        return computeCameraReactionStep(this.options, this.cameraState, time);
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
        width: number,
        height: number,
        initial: boolean,
        direction: AmbientDirection
    ) {
        if (!initial) p.resetCount += 1;
        const rng = createDeterministicRng(this.getAmbientParticleSeed(index, p.resetCount, direction));
        if (direction === 'right_left') {
            p.x = initial ? sampleRange(rng, 0, width) : sampleRange(rng, width + 8, width + 32);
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
        p.life = sampleRange(rng, 6, 16);
        p.age = initial ? sampleRange(rng, 0, p.life) : 0;
    }

    private renderAmbientParticles(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        time: number,
        width: number,
        height: number
    ) {
        if (!this.options.ambientEnabled) {
            this.lastAmbientTime = time;
            return;
        }
        const direction = this.options.ambientDirection === 'right_left' ? 'right_left' : 'top_down';
        const amount = Math.max(0, Math.min(500, Math.round(this.options.ambientParticleAmount ?? 120)));
        if (amount <= 0) {
            this.lastAmbientTime = time;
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
            this.resetAmbientParticle(p, this.ambientParticles.length, width, height, true, direction);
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

        ctx.save();
        ctx.fillStyle = toHex(this.options.ambientParticleColor ?? 0xffffff);
        for (let index = 0; index < this.ambientParticles.length; index++) {
            const p = this.ambientParticles[index];
            p.age += dt;
            if (direction === 'right_left') {
                p.x -= (12 + 42 * p.speedMul) * driftSpeed * dt;
                p.y += Math.sin(time * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
                if (p.y < -8) p.y = height + 8;
                if (p.y > height + 8) p.y = -8;
                if (p.x < -8 || p.age >= p.life) {
                    this.resetAmbientParticle(p, index, width, height, false, direction);
                }
            } else {
                p.y += (12 + 42 * p.speedMul) * driftSpeed * dt;
                p.x += Math.sin(time * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
                if (p.x < -8) p.x = width + 8;
                if (p.x > width + 8) p.x = -8;
                if (p.y > height + 8 || p.age >= p.life) {
                    this.resetAmbientParticle(p, index, width, height, false, direction);
                }
            }

            const t = Math.max(0, Math.min(1, p.age / p.life));
            const envelope = Math.pow(Math.sin(Math.PI * t), 1.2);
            const alpha = maxOpacity * envelope;
            if (alpha <= 0.002) continue;
            const r = Math.max(0.5, Math.min(4, baseSize * p.sizeMul));
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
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

    public renderFrame(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        time: number,
        midiData: MidiRenderData
    ) {
        const { width, height, backgroundColor, scrollSpeed } = this.options;
        const adjustedTime = time;
        const camera = this.updateCameraReaction(adjustedTime);

        // 1. Background
        ctx.fillStyle = this.options.backgroundImageBitmap ? '#000000' : toHex(backgroundColor);
        ctx.fillRect(0, 0, width, height);

        // 2. Background image (kept static; not affected by camera shake/zoom).
        if (this.options.backgroundImageBitmap) {
            const src = this.options.backgroundImageBitmap;
            const placement = computeBackgroundPlacement({
                worldWidth: width,
                worldHeight: height,
                frameAspect: this.options.backgroundFrameAspect,
                sourceWidth: src.width,
                sourceHeight: src.height,
            });
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, this.options.backgroundImageOpacity ?? 1));
            ctx.drawImage(src, placement.drawX, placement.drawY, placement.drawWidth, placement.drawHeight);
            ctx.restore();
        }

        if (!this.sceneCanvas || !this.sceneCtx || this.sceneW !== width || this.sceneH !== height) {
            this.sceneW = width;
            this.sceneH = height;
            if (typeof OffscreenCanvas !== 'undefined') {
                this.sceneCanvas = new OffscreenCanvas(width, height);
            } else {
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                this.sceneCanvas = canvas;
            }
            this.sceneCtx = this.sceneCanvas.getContext('2d');
        }
        const sceneCtx = this.sceneCtx;
        if (!sceneCtx || !this.sceneCanvas) return;
        sceneCtx.save();
        sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
        sceneCtx.clearRect(0, 0, width, height);
        sceneCtx.restore();

        {
            const ctx = sceneCtx;
            ctx.save();
            ctx.translate(width / 2 + camera.offsetX, height / 2 + camera.offsetY);
            ctx.scale(camera.scale, camera.scale);
            ctx.translate(-width / 2, -height / 2);

            this.renderAmbientParticles(ctx, adjustedTime, width, height);

            // 3. Piano Roll
            if (midiData && midiData.notes) {
                const centerX = width / 2;
                const scrollStep = 270 * scrollSpeed;
                const pMin = this.options.pitchMin ?? midiData.pitchMin ?? 0;
                const pMax = this.options.pitchMax ?? midiData.pitchMax ?? 127;
                const pitchRange = Math.max(1, pMax - pMin + 1);
                const SEMITONE = height / pitchRange;
                // Note height scales inversely with pitch range (wider range → thinner notes)
                const noteScale = 36 / pitchRange;
                const NOTE_H = (this.options.noteHeight ?? 10) * noteScale;
                const MARKER_PAD = 8;
                const MARKER_SIZE_MULTIPLIER = 1.3;
                const SINK_AMOUNT = 12;
                const RELEASE_TIME = 0.34;
                const DEPTH_FALLOFF = 0.25;


                const getInterpolated = (events: { time: number; value: number }[] | undefined, t: number): number => {
                    if (!events || events.length === 0) return 0;
                    if (t < events[0].time) return 0;
                    if (t >= events[events.length - 1].time) return events[events.length - 1].value;

                    let low = 0;
                    let high = events.length - 2;
                    let index = 0;
                    while (low <= high) {
                        const mid = (low + high) >> 1;
                        if (events[mid].time <= t) {
                            index = mid;
                            low = mid + 1;
                        } else {
                            high = mid - 1;
                        }
                    }
                    const e0 = events[index];
                    const e1 = events[index + 1];
                    const dt = e1.time - e0.time;
                    if (dt < 0.000001) return e1.value;
                    const ratio = (t - e0.time) / dt;
                    return e0.value + (e1.value - e0.value) * ratio;
                };
                const getTrackAutomation = (
                    source: Map<number, AutomationEvent[]> | Record<number, AutomationEvent[]> | undefined,
                    trackId: number,
                ): AutomationEvent[] | undefined => {
                    if (!source) return undefined;
                    if (source instanceof Map) return source.get(trackId);
                    return source[trackId];
                };
                const wavePhase = Math.sin(adjustedTime * 12 * Math.PI);

                this.resetBuckets();

                const mutedTracks = this.options.mutedTracks;
                const trackOrderMap = this.options.trackOrder;
                // Slider value (0..1) maps to internal strength 0..2, so default 0.5 = previous 1.0 look
                const perspective = (this.options.perspectiveAmount ?? 0.5) * 2;

                // Unified perspective decay (orderIdx = visual position, 0 = closest)
                const decay = (orderIdx: number) => 1 - Math.exp(-orderIdx * DEPTH_FALLOFF);
                const depthScaleFor = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.65;
                const sizeScaleFor = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.28;
                const scrollScaleFor = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.45;
                const centerY = height / 2;

                if (this.options.showPlayheadLine) {
                    ctx.save();
                    ctx.strokeStyle = toHex(this.options.playheadColor ?? 0xffffff);
                    ctx.globalAlpha = 0.32;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(centerX, 0);
                    ctx.lineTo(centerX, height);
                    ctx.stroke();
                    ctx.globalAlpha = 1;
                    ctx.restore();
                }

                const prevTime = this.lastRippleTime;
                if (this.releasedModulationByNote.size > 0) {
                    for (const [id, entry] of this.releasedModulationByNote.entries()) {
                        if (adjustedTime > entry.expiresAt) this.releasedModulationByNote.delete(id);
                    }
                }
                const rippleIdKeepWindowSec = 2;
                if (this.triggeredRippleIds.size > 0) {
                    const expireBefore = adjustedTime - rippleIdKeepWindowSec;
                    for (const [id, noteTime] of this.triggeredRippleIds.entries()) {
                        if (noteTime < expireBefore) this.triggeredRippleIds.delete(id);
                    }
                }
                if (prevTime !== null && adjustedTime < prevTime - 0.001) {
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
                    this.cameraState.lastTime = adjustedTime;
                }
                const allowTriggerByTime = prevTime === null || (adjustedTime - prevTime) <= 0.18;
                const rippleStyle = this.options.noteRippleStyle ?? 'ring';
                const noteAnimationStyle = this.options.noteAnimationStyle ?? 'sink';

                if (this.noteWindowSource !== midiData || !this.noteWindowIndex) {
                    this.noteWindowSource = midiData;
                    this.noteWindowIndex = buildNoteIndex(midiData.notes);
                }
                const noteWindowSec = width / Math.max(1, scrollStep) + 2;
                const visibleRange = getVisibleRange(this.noteWindowIndex, adjustedTime, noteWindowSec, this.options.scrollSpeed, width, 0.8);
                for (let noteIdx = visibleRange.start; noteIdx < visibleRange.end; noteIdx++) {
                    const note = midiData.notes[noteIdx];
                    const track = note.track ?? 0;
                    if (mutedTracks?.[track]) continue;
                    const orderIdx = trackOrderMap?.[track] ?? track;
                    const baseTrackColor = this.options.trackColors?.[track] ?? DEFAULT_TRACK_COLORS[track % DEFAULT_TRACK_COLORS.length];
                    const triggerColor = mixColor(lightenColor(baseTrackColor, 152), 0xffffff, 0.52);

                    const trackScroll = scrollStep * scrollScaleFor(orderIdx);
                    const baseNoteX = centerX + (note.time - adjustedTime) * trackScroll;
                    const baseNoteW = Math.max(4, note.duration * trackScroll);

                    if (baseNoteX + baseNoteW <= 0 || baseNoteX >= width) continue;

                    const depthScale = depthScaleFor(orderIdx);
                    const sizeScale = sizeScaleFor(orderIdx);
                    const noteH = NOTE_H * sizeScale;
                    const baseY_center = (pMax - note.pitch) * SEMITONE;
                    const dt = adjustedTime - note.time;
                    const isActive = dt >= 0 && dt < note.duration;
                    const isJustReleased = !isActive && dt >= note.duration && (dt - note.duration) < RELEASE_TIME;
                    const noteEndTime = note.time + note.duration;
                    const modulationKey = buildNoteTriggerKey({ noteIdx, track, time: note.time, pitch: note.pitch });
                    const automationTime = Math.max(note.time, Math.min(noteEndTime - 0.0001, adjustedTime));
                    const rawVibratoNow = getInterpolated(getTrackAutomation(midiData.cc1, track), automationTime);
                    const vibratoNow = Math.max(0, Math.min(1, rawVibratoNow > 1 ? rawVibratoNow / 127 : rawVibratoNow));
                    const waveBaseNow = wavePhase * vibratoNow * 2;
                    const pitchBendNow = getInterpolated(getTrackAutomation(midiData.pitchBend, track), automationTime);
                    const pbBaseNow = -pitchBendNow * 2 * SEMITONE;

                    let sinkOffset = 0;
                    let stretchHeightScale = 1;
                    if (isActive || isJustReleased) {
                        if (isActive) {
                            if (noteAnimationStyle === 'stretch') {
                                stretchHeightScale = computeStretchScale(dt);
                            } else {
                                sinkOffset = SINK_AMOUNT * computeSinkAmount(dt, note.duration) * depthScale;
                            }
                        } else {
                            if (noteAnimationStyle === 'stretch') {
                                stretchHeightScale = computeStretchScale(dt);
                            } else if (noteAnimationStyle === 'sink') {
                                sinkOffset = SINK_AMOUNT * computeSinkAmount(dt, note.duration) * depthScale;
                            }
                        }
                    }

                    let modulationOffset = 0;
                    if (isActive) {
                        this.releasedModulationByNote.delete(modulationKey);
                        modulationOffset = (waveBaseNow + pbBaseNow) * depthScale;
                        this.lastActiveModulationByNote.set(modulationKey, modulationOffset);
                    } else if (isJustReleased) {
                        if (!this.releasedModulationByNote.has(modulationKey)) {
                            const seedValue = this.lastActiveModulationByNote.get(modulationKey) ?? 0;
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
                        const crossed = didCrossNoteTime(prevTime, adjustedTime, note.time);
                        if (crossed) {
                            const triggerId = buildNoteTriggerKey({ noteIdx, track, time: note.time, pitch: note.pitch });
                            if (!this.triggeredRippleIds.has(triggerId)) {
                                this.triggeredRippleIds.set(triggerId, note.time);
                                const noteSeed = hashSeed(track, noteIdx, note.time, note.pitch);
                                this.triggerCameraReaction(track, noteSeed);
                                if (rippleStyle === 'none') continue;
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
                                        y: compressedMid,
                                        color: triggerColor,
                                        scale: Math.max(0.55, Math.min(1, sizeScale)),
                                        createdAt: adjustedTime,
                                        duration: 0.34,
                                        sparks,
                                    });
                                } else if (rippleStyle === 'flare') {
                                    this.rippleEffects.push({
                                        kind: 'flare',
                                        x: centerX,
                                        y: compressedMid,
                                        color: triggerColor,
                                        scale: Math.max(0.55, Math.min(1, sizeScale)),
                                        createdAt: adjustedTime,
                                        duration: 0.42,
                                        radius: 10 + Math.min(24, noteH * 1.5),
                                    });
                                } else {
                                    this.rippleEffects.push({
                                        kind: 'ring',
                                        x: centerX,
                                        y: compressedMid,
                                        color: triggerColor,
                                        scale: Math.max(0.55, Math.min(1, sizeScale)),
                                        createdAt: adjustedTime,
                                        duration: 0.3,
                                        radius: 22 + Math.min(20, noteH * 1.8),
                                    });
                                }
                            }
                        }
                    }

                    const alpha = 1;
                    const glowAlpha = computeGlowAlpha(dt, note.duration);

                    if (isActive) {
                        this.bucket(this.activeByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha: glowAlpha });
                        this.bucket(this.markersByTrack, track).push({ cy: compressedMid, dt: dt, duration: note.duration });
                        this.trackPresence.add(track);
                    } else if (isJustReleased) {
                        this.bucket(this.markersByTrack, track).push({ cy: compressedMid, dt: dt, duration: note.duration });
                        this.bucket(this.inactiveByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha });
                        this.trackPresence.add(track);
                        if (glowAlpha > 0.01) {
                            this.bucket(this.activeByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha: glowAlpha });
                        }
                    } else {
                        this.bucket(this.inactiveByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha });
                        this.trackPresence.add(track);
                    }
                }

                // Draw farthest (highest visual order) first → closest (order 0) last
                const orderOf = (t: number) => trackOrderMap?.[t] ?? t;
                this.trackPresence.forEach((t) => this.sortedTracksScratch.push(t));
                this.sortedTracksScratch.sort((a, b) => orderOf(b) - orderOf(a));
                const allTracks = this.sortedTracksScratch;

                for (const track of allTracks) {
                    ctx.save();
                    ctx.filter = 'none';
                    const baseColor = this.options.trackColors?.[track] ?? DEFAULT_TRACK_COLORS[track % DEFAULT_TRACK_COLORS.length];
                    const brightColor = lightenColor(baseColor);
                    const lineStyle = resolveTrackLineStyle(this.options, track);
                    const roundnessFactor = Math.max(0, Math.min(1, this.options.noteRoundness ?? 0));
                    const outlineWidth = 2;
                    const gradientStart = mixColor(baseColor, 0xffffff, 0.3);
                    const gradientEnd = mixColor(baseColor, 0x000000, 0.24);
                    const brightGradientStart = mixColor(brightColor, 0xffffff, 0.24);
                    const brightGradientEnd = mixColor(brightColor, 0x000000, 0.2);
                    const drawNote = (note: NoteRect, color: number, alphaMul = 1) => {
                        const finalAlpha = Math.max(0, Math.min(1, note.alpha * alphaMul));
                        if (finalAlpha <= 0) return;
                        const drawSegment = (x: number, w: number, segmentColor: number) => {
                            if (w <= 0) return;
                            ctx.save();
                            ctx.globalAlpha = finalAlpha;
                            const radius = Math.min(note.noteH / 2, w / 2) * roundnessFactor;
                            if (lineStyle === 'outline') {
                                ctx.strokeStyle = toHex(segmentColor);
                                ctx.lineWidth = outlineWidth;
                                if (radius > 0) {
                                    ctx.beginPath();
                                    ctx.roundRect(x, note.noteY, w, note.noteH, radius);
                                    ctx.stroke();
                                } else {
                                    ctx.strokeRect(x + outlineWidth / 2, note.noteY + outlineWidth / 2, Math.max(0, w - outlineWidth), Math.max(0, note.noteH - outlineWidth));
                                }
                            } else {
                                if (lineStyle === 'gradient') {
                                    const grad = ctx.createLinearGradient(x, note.noteY, x + w, note.noteY);
                                    const start = color === brightColor ? brightGradientStart : gradientStart;
                                    const end = color === brightColor ? brightGradientEnd : gradientEnd;
                                    grad.addColorStop(0, toHex(start));
                                    grad.addColorStop(1, toHex(end));
                                    ctx.fillStyle = grad;
                                } else {
                                    ctx.fillStyle = toHex(segmentColor);
                                }
                                if (radius > 0) {
                                    ctx.beginPath();
                                    ctx.roundRect(x, note.noteY, w, note.noteH, radius);
                                    ctx.fill();
                                } else {
                                    ctx.fillRect(x, note.noteY, w, note.noteH);
                                }
                            }
                            ctx.restore();
                        };
                        if (lineStyle === 'dashed' && note.noteW > 8) {
                            const { dash, gap } = getDashedPattern(note.noteH);
                            let x = note.noteX;
                            const end = note.noteX + note.noteW;
                            while (x < end) {
                                const segW = Math.min(dash, end - x);
                                drawSegment(x, segW, color);
                                x += dash + gap;
                            }
                        } else {
                            drawSegment(note.noteX, note.noteW, color);
                        }
                    };
                    // Inactive
                    const inactive = this.inactiveByTrack.get(track);
                    if (inactive?.length) {
                        for (const note of inactive) {
                            drawNote(note, baseColor);
                        }
                    }

                    // Active (bright)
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
                        if (shape !== 'none') {
                            const markerEmoji = (this.options.markerEmoji ?? '⭐').trim() || '⭐';
                            for (const { cy, dt: mDt, duration: mDur } of markers) {
                                const markerState = computeMarkerState(mDt, mDur);
                                if (!markerState.visible) continue;
                                const scale = markerState.scale;
                                const alpha = markerState.alpha;
                                const trackSize = sizeScaleFor(orderOf(track));
                                const sz = (NOTE_H + MARKER_PAD * 2) * trackSize * scale * MARKER_SIZE_MULTIPLIER;
                                ctx.save();
                                ctx.globalAlpha = alpha;
                                if (shape === 'emoji') {
                                    ctx.font = `${Math.max(10, Math.round(sz * 0.95))}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
                                    ctx.textAlign = 'center';
                                    ctx.textBaseline = 'middle';
                                    ctx.fillText(markerEmoji, centerX, cy);
                                } else {
                                    ctx.fillStyle = toHex(markerColor);
                                    ctx.beginPath();
                                    if (shape === 'diamond') {
                                        const diamondSize = sz * 1.2;
                                        ctx.moveTo(centerX, cy - diamondSize / 2);
                                        ctx.lineTo(centerX + diamondSize / 2, cy);
                                        ctx.lineTo(centerX, cy + diamondSize / 2);
                                        ctx.lineTo(centerX - diamondSize / 2, cy);
                                        ctx.closePath();
                                    } else if (shape === 'heart') {
                                        drawHeartPath(ctx, centerX, cy, sz * 1.4);
                                    } else {
                                        ctx.fillRect(centerX - sz / 2, cy - sz / 2, sz, sz);
                                        ctx.restore();
                                        continue;
                                    }
                                    ctx.fill();
                                }
                                ctx.restore();
                            }
                        }
                    }
                    ctx.restore();
                }

                this.rippleEffects = this.rippleEffects.filter((ripple) => (adjustedTime - ripple.createdAt) <= ripple.duration);
                if (this.rippleEffects.length > 0) {
                    ctx.save();
                    ctx.globalCompositeOperation = 'lighter';
                    for (const ripple of this.rippleEffects) {
                        const t = Math.max(0, Math.min(1, (adjustedTime - ripple.createdAt) / ripple.duration));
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
                                ctx.fillStyle = '#ffffff';
                                ctx.globalAlpha = flash * 0.58;
                                ctx.beginPath();
                                ctx.arc(ripple.x, ripple.y, (1.8 + flash * 3.2) * scale, 0, Math.PI * 2);
                                ctx.fill();
                            }
                            ctx.strokeStyle = toHex(ripple.color);
                            ctx.globalAlpha = alpha;
                            ctx.lineWidth = (1.2 + (1 - t) * 0.9) * scale;
                            ctx.beginPath();
                            ctx.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2);
                            ctx.stroke();
                        } else if (ripple.kind === 'spark') {
                            const sparks = ripple.sparks ?? [];
                            const sparkAlpha = Math.pow(1 - t, 1.75);
                            if (sparkAlpha <= 0.002) continue;
                            const launchFast = easeOutExpo(Math.min(1, t * 2.6));
                            const launchSoft = 1 - Math.pow(1 - t, 1.4);
                            const launch = Math.min(1, launchFast * 0.72 + launchSoft * 0.28);
                            const flashAlpha = Math.max(0, 1 - t * 4.6);
                            ctx.strokeStyle = toHex(ripple.color);
                            ctx.fillStyle = toHex(ripple.color);
                            ctx.lineWidth = 1.2;
                            if (flashAlpha > 0.001) {
                                ctx.globalAlpha = flashAlpha * 0.95;
                                ctx.fillStyle = '#ffffff';
                                ctx.beginPath();
                                ctx.arc(ripple.x, ripple.y, (3.2 + (1 - t) * 5.4) * scale, 0, Math.PI * 2);
                                ctx.fill();
                                ctx.globalAlpha = flashAlpha * 0.46;
                                ctx.fillStyle = toHex(ripple.color);
                                ctx.beginPath();
                                ctx.arc(ripple.x, ripple.y, (5.8 + (1 - t) * 9.6) * scale, 0, Math.PI * 2);
                                ctx.fill();
                            }
                            ctx.globalAlpha = sparkAlpha;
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
                                ctx.beginPath();
                                ctx.moveTo(startX, startY);
                                ctx.lineTo(midX, midY);
                                ctx.globalAlpha = sparkAlpha * 1.45;
                                ctx.lineWidth = 1.8 * scale;
                                ctx.stroke();
                                ctx.beginPath();
                                ctx.moveTo(midX, midY);
                                ctx.lineTo(endX, endY);
                                ctx.globalAlpha = sparkAlpha * 0.62;
                                ctx.lineWidth = 1.05 * scale;
                                ctx.stroke();
                                ctx.beginPath();
                                ctx.arc(endX, endY, (0.8 + (1 - t) * 0.8) * scale, 0, Math.PI * 2);
                                ctx.globalAlpha = sparkAlpha * 0.48;
                                ctx.fill();
                            }
                        } else {
                            const flareRadius = (ripple.radius ?? 18) * (0.35 + eased * 1.2) * scale;
                            const coreAlpha = Math.pow(1 - t, 2.2);
                            if (coreAlpha > 0.001) {
                                ctx.globalAlpha = coreAlpha * 0.38;
                                ctx.fillStyle = 'rgba(255,255,255,0.95)';
                                ctx.beginPath();
                                ctx.arc(ripple.x, ripple.y, flareRadius * 0.22, 0, Math.PI * 2);
                                ctx.fill();
                            }
                            const shells = [
                                { r: flareRadius * 1.28, a: coreAlpha * 0.18 },
                                { r: flareRadius * 0.9, a: coreAlpha * 0.3 },
                                { r: flareRadius * 0.56, a: coreAlpha * 0.46 },
                            ];
                            for (const shell of shells) {
                                if (shell.a <= 0.001) continue;
                                const gradient = ctx.createRadialGradient(
                                    ripple.x,
                                    ripple.y,
                                    shell.r * 0.08,
                                    ripple.x,
                                    ripple.y,
                                    shell.r
                                );
                                gradient.addColorStop(0, 'rgba(255,255,255,0.98)');
                                gradient.addColorStop(0.22, `${toHex(ripple.color)}ee`);
                                gradient.addColorStop(0.7, `${toHex(ripple.color)}66`);
                                gradient.addColorStop(1, `${toHex(ripple.color)}00`);
                                ctx.globalAlpha = shell.a;
                                ctx.fillStyle = gradient;
                                ctx.beginPath();
                                ctx.arc(ripple.x, ripple.y, shell.r, 0, Math.PI * 2);
                                ctx.fill();
                            }
                        }
                    }
                    ctx.restore();
                }
                this.lastRippleTime = adjustedTime;
            }
            ctx.restore();
        }

        // Composite camera-affected layer over background.
        ctx.drawImage(this.sceneCanvas as CanvasImageSource, 0, 0, width, height);

        // 4. Global bloom (downsampled blur + additive composite)
        const bloomEnabled = !!this.options.bloomEnabled;
        const bloomIntensity = Math.max(0, Math.min(2, (this.options.bloomIntensity ?? 0) * 2));
        const bloomRadius = Math.max(0, Math.min(50, this.options.bloomRadius ?? 0));
        if (bloomEnabled && bloomIntensity > 0.001 && bloomRadius > 0.1) {
            const scale = 0.25;
            const bw = Math.max(1, Math.round(width * scale));
            const bh = Math.max(1, Math.round(height * scale));
            if (!this.bloomCanvas || !this.bloomCtx || this.bloomW !== bw || this.bloomH !== bh) {
                this.bloomW = bw;
                this.bloomH = bh;
                if (typeof OffscreenCanvas !== 'undefined') {
                    this.bloomCanvas = new OffscreenCanvas(bw, bh);
                } else {
                    const canvas = document.createElement('canvas');
                    canvas.width = bw;
                    canvas.height = bh;
                    this.bloomCanvas = canvas;
                }
                this.bloomCtx = this.bloomCanvas.getContext('2d');
            }
            const bctx = this.bloomCtx;
            if (bctx && this.bloomCanvas) {
                bctx.save();
                bctx.globalCompositeOperation = 'source-over';
                bctx.globalAlpha = 1;
                bctx.filter = 'none';
                bctx.clearRect(0, 0, bw, bh);
                bctx.imageSmoothingEnabled = true;
                bctx.filter = `blur(${Math.max(0.5, bloomRadius * scale).toFixed(2)}px)`;
                bctx.drawImage(this.sceneCanvas as CanvasImageSource, 0, 0, bw, bh);
                bctx.filter = 'none';
                bctx.restore();

                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                const bloomAlphaA = Math.min(1, bloomIntensity) * 0.85;
                const bloomAlphaB = Math.max(0, bloomIntensity - 1) * 0.85;
                ctx.globalAlpha = bloomAlphaA;
                ctx.imageSmoothingEnabled = true;
                ctx.drawImage(this.bloomCanvas as CanvasImageSource, 0, 0, width, height);
                if (bloomAlphaB > 0.001) {
                    ctx.globalAlpha = bloomAlphaB;
                    ctx.drawImage(this.bloomCanvas as CanvasImageSource, 0, 0, width, height);
                }
                ctx.restore();
            }
        }
    }
}
