import { computeBackgroundPlacement } from './backgroundPlacement';
import { DEFAULT_TRACK_COLORS } from './colorConstants';
import { createDeterministicRng, hashSeed, sampleRange } from './deterministicRng';
import { computeCameraReactionStep, computeScreenEntrance, getIrisRadius, getWipePolygon, resolveScreenEntrance, resolveTrackLineStyle, resolveTrackMarkerShape, SCROLL_PIXELS_PER_SECOND } from './renderMath';
import { buildNoteTriggerKey, didCrossNoteTime } from './noteEventKeys';
import { computeGlowAlpha, computeMarkerHorizontalScale, computeMarkerState, computeMarkerVerticalScale, computeSinkAmount, computeStretchScale, getBrushStrokePath, getBrushStrokeSegments, getBrushStrokeVariant } from './noteRenderMath';
import { buildNoteIndex, getVisibleRange, type NoteWindowIndex } from './noteWindowIndex';
import { easeOutExpo, hash01 } from './mathUtils';
import { detectChordAtTime, NO_CHORD_LABEL } from './chordDetection';
import { getTitlePlacement } from './elementLayout';
import { getElementFontFamily } from './elementFonts';
import { ELEMENT_EXIT_START_SECONDS, getElementAnimation, type ElementAnimationState } from './elementAnimation';
import { getInterpolated, getTrackAutomation, type AutomationEvent } from './shared-logic';
import { isAmbientEnabled, resolveAmbientMode, type AmbientDirection, type ExportRenderOptions } from './renderOptions';
import { lightenColor, mixColor, drawHeartPath } from './shared-logic';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../config/defaults';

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
    brushSeed: number;
};
type BrushGeometry = {
    points: ReturnType<typeof getBrushStrokePath>;
    segments: ReturnType<typeof getBrushStrokeSegments>;
};
type MarkerInfo = { cy: number; dt: number; duration: number };
const CHORD_HOLD_SECONDS = 0.75;

export interface MidiRenderData {
    notes: NoteRenderData[];
    duration?: number;
    cc1?: Map<number, AutomationEvent[]> | Record<number, AutomationEvent[]>;
    pitchBend?: Map<number, AutomationEvent[]> | Record<number, AutomationEvent[]>;
    bpm?: number;
    pitchMin?: number;
    pitchMax?: number;
}

export class VidiRenderer2D {
    private options: ExportRenderOptions;
    private colorCache = new Map<number, string>();
    private brushGeometryCache = new Map<string, BrushGeometry>();
    private toHex(color: number): string {
        let hex = this.colorCache.get(color);
        if (!hex) {
            hex = '#' + color.toString(16).padStart(6, '0');
            this.colorCache.set(color, hex);
        }
        return hex;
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
    private sceneCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
    private sceneCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;
    private sceneW = 0;
    private sceneH = 0;
    private bloomCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
    private bloomCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;
    private bloomW = 0;
    private bloomH = 0;
    private postCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
    private postCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;
    private postW = 0;
    private postH = 0;
    private postOutput: ImageData | null = null;
    private fisheyeCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
    private fisheyeCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;
    private fisheyeW = 0;
    private fisheyeH = 0;
    private fisheyeOutput: ImageData | null = null;
    private rippleEffects: Array<{
        kind: 'ring' | 'spark' | 'flare';
        x: number;
        y: number;
        color: string;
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
    private lastChordName: string | null = null;
    private lastChordDetectedTime: number | null = null;
    private lastChordSource: MidiRenderData | null = null;
    private lastChordTrackKey = '';
    private titleAnimationState: ElementAnimationState = { key: '', changedAt: 0, visible: false };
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

    private trackStats: Map<number, {
        baseColor: number;
        colorHex: string;
        triggerColorHex: string;
        sizeScale: number;
        scrollScale: number;
    }> = new Map();

    private drawElements(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        time: number,
        midiData: MidiRenderData,
        width: number,
        height: number,
        audioDuration?: number,
    ) {
        const draw = (text: string, position: Parameters<typeof getTitlePlacement>[0], font: string, color: string, animation: { opacity: number; offsetY: number; scale: number }) => {
            if (animation.opacity <= 0.001 || text.trim().length === 0) return;
            const placement = getTitlePlacement(position, width, height);
            ctx.save();
            ctx.textAlign = placement.anchorX === 0 ? 'left' : placement.anchorX === 1 ? 'right' : 'center';
            ctx.textBaseline = placement.anchorY === 1 ? 'bottom' : 'top';
            ctx.globalAlpha = animation.opacity;
            ctx.translate(placement.x, placement.y + animation.offsetY);
            ctx.scale(animation.scale, animation.scale);
            ctx.font = font;
            ctx.shadowColor = 'rgba(0,0,0,0.52)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 2;
            ctx.fillStyle = color;
            const lines = text.split(/\r?\n/).slice(0, 2);
            const fontSize = Number.parseFloat(font.match(/(\d+(?:\.\d+)?)px/)?.[1] ?? '50');
            const lineHeight = fontSize * 1.15;
            const firstLineY = placement.anchorY === 1 ? -(lines.length - 1) * lineHeight : 0;
            lines.forEach((line, index) => ctx.fillText(line, 0, firstLineY + index * lineHeight));
            ctx.restore();
        };
        const titleText = (this.options.titleText ?? '').split(/\r?\n/).slice(0, 2).join('\n');
        const titleEndTime = audioDuration ?? midiData.duration;
        const titleVisible = titleText.trim().length > 0
            && (typeof titleEndTime !== 'number' || time < titleEndTime - ELEMENT_EXIT_START_SECONDS);
        const titleAnimation = getElementAnimation(this.titleAnimationState, titleText, titleVisible, time, this.options.titleEntrance);
        if (titleVisible) this.titleDisplayText = titleText;
        if (titleAnimation.opacity <= 0.001) this.titleDisplayText = titleVisible ? titleText : '';
        draw(this.titleDisplayText, this.options.titlePosition ?? 'top-center', `600 ${this.options.titleSize ?? 50}px ${getElementFontFamily(this.options.titleFontFamily)}`, this.toHex(this.options.titleColor ?? 0xffffff), titleAnimation);
        const chordTrackIds = new Set(this.options.chordTrackIds ?? []);
        const chordTrackKey = [...chordTrackIds].sort((a, b) => a - b).join(',');
        if (this.lastChordSource !== midiData || this.lastChordTrackKey !== chordTrackKey) {
            this.lastChordName = null;
            this.lastChordDetectedTime = null;
        }
        this.lastChordSource = midiData;
        this.lastChordTrackKey = chordTrackKey;
        const detectedChord = chordTrackIds.size > 0
            ? detectChordAtTime(
                midiData.notes,
                time,
                track => chordTrackIds.has(track),
            )
            : null;
        if (this.lastChordDetectedTime !== null && time < this.lastChordDetectedTime) {
            this.lastChordName = null;
            this.lastChordDetectedTime = null;
        }
        if (detectedChord) {
            this.lastChordName = detectedChord.name;
            this.lastChordDetectedTime = time;
        } else if (chordTrackIds.size === 0) {
            this.lastChordName = null;
            this.lastChordDetectedTime = null;
        }
        const heldChord = this.lastChordName !== null
            && this.lastChordDetectedTime !== null
            && time - this.lastChordDetectedTime <= CHORD_HOLD_SECONDS
            ? this.lastChordName
            : null;
        const chord = detectedChord?.name ?? heldChord ?? (chordTrackIds.size > 0 ? NO_CHORD_LABEL : null);
        const chordComponents = detectedChord?.components ?? '';
        const titlePosition = this.options.titlePosition ?? 'top-center';
        const chordPosition = this.options.chordPosition ?? 'bottom-center';
        const chordOffsetY = titleText.trim().length > 0 && titlePosition === chordPosition
            ? titlePosition.startsWith('bottom') ? -(this.options.titleSize ?? 50) - 12 : (this.options.titleSize ?? 50) + 12
            : 0;
        const componentSize = Math.max(14, (this.options.chordSize ?? 50) * 0.34);
        const componentOffsetY = chordPosition.startsWith('bottom') ? 0 : (this.options.chordSize ?? 50) + 8;
        const chordCodeOffsetY = chordPosition.startsWith('bottom') ? chordOffsetY - componentSize - 8 : chordOffsetY;
        draw(chord ?? '', chordPosition, `600 ${this.options.chordSize ?? 50}px ${getElementFontFamily(this.options.chordFontFamily)}`, this.toHex(this.options.chordColor ?? 0x67e8f9), { opacity: chord === null ? 0 : 1, offsetY: chordCodeOffsetY, scale: 1 });
        draw(chordComponents, chordPosition, `500 ${componentSize}px ${getElementFontFamily(this.options.chordFontFamily)}`, this.toHex(this.options.chordColor ?? 0x67e8f9), { opacity: chordComponents ? 0.78 : 0, offsetY: chordPosition.startsWith('bottom') ? chordOffsetY : chordOffsetY + componentOffsetY, scale: 1 });
    }

    constructor(options: ExportRenderOptions) {
        this.options = options;
    }

    private getAmbientParticleSeed(index: number, resetCount: number, direction: AmbientDirection) {
        return hashSeed(
            this.options.width | 0,
            this.options.height | 0,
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
            p.x = initial ? sampleRange(rng, 0, width) : sampleRange(rng, width + 100, width + 250);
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
        p.life = sampleRange(rng, 45, 85);
        p.age = initial ? sampleRange(rng, 0, p.life) : 0;
    }

    private renderAmbientSparkles(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        time: number,
        width: number,
        height: number,
    ) {
        if (!isAmbientEnabled(this.options) || resolveAmbientMode(this.options) !== 'sparkles') return;
        const sizeScale = Math.max(0.5, Math.min(3, this.options.ambientParticleSize ?? 1.5));
        const opacity = Math.max(0, Math.min(1, this.options.ambientOpacity ?? this.options.ambientSparkleOpacity ?? 0.5));
        const twinkleAmount = Math.max(0, Math.min(1, this.options.ambientSparkleTwinkle ?? 1));
        const amount = Math.max(0, Math.min(500, Math.round(this.options.ambientParticleAmount ?? this.options.ambientSparkleAmount ?? 36)));
        const driftSpeed = Math.max(0, Math.min(2, this.options.ambientDriftSpeed ?? 0.6));
        const color = this.toHex(this.options.ambientParticleColor ?? 0xffffff);
        ctx.save();
        for (let index = 0; index < amount; index++) {
            const phase = hash01(index, width, height, 127) * Math.PI * 2;
            const speed = (0.08 + hash01(index, 131) * 0.14) * (0.4 + driftSpeed);
            const x = (hash01(width, height, index, 137) * width + Math.sin(time * speed + phase) * 42 + width) % width;
            const y = (hash01(width, height, index, 139) * height + Math.cos(time * speed * 0.8 + phase) * 30 + height) % height;
            const flicker = Math.pow((Math.sin(time * (1.1 + hash01(index, 149) * 1.6) + phase) + 1) * 0.5, 3);
            const alpha = opacity * (0.12 + flicker * 0.88 * twinkleAmount);
            const size = (0.8 + hash01(index, 151) * 1.4) * sizeScale;
            const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 4.5);
            glow.addColorStop(0, `rgba(255,209,102,${(alpha * 0.22).toFixed(3)})`);
            glow.addColorStop(1, 'rgba(255,209,102,0)');
            ctx.globalAlpha = 1;
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(x, y, size * 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = color;
            ctx.globalAlpha = alpha * 0.95;
            ctx.beginPath();
            ctx.arc(x, y, size * 0.6, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    private renderAmbientComets(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        time: number,
        width: number,
        height: number,
    ) {
        if (!isAmbientEnabled(this.options) || resolveAmbientMode(this.options) !== 'comets') return;
        const sizeScale = Math.max(0.5, Math.min(3, this.options.ambientParticleSize ?? 1.5));
        const speed = Math.max(0, Math.min(2, this.options.ambientDriftSpeed ?? 0.6));
        const opacity = Math.max(0, Math.min(1, this.options.ambientOpacity ?? 0.5));
        const amount = Math.max(0, Math.min(100, Math.round(this.options.ambientParticleAmount ?? 120)));
        const color = this.toHex(this.options.ambientParticleColor ?? 0xffffff);
        const rightLeft = this.options.ambientDirection === 'right_left';
        ctx.save();
        ctx.lineCap = 'round';
        for (let index = 0; index < amount; index++) {
            const seed = hash01(index, width, height, 163);
            const progress = (time * (0.07 + hash01(index, 167) * 0.08) * (0.4 + speed) + seed) % 1;
            const x = rightLeft ? width + 36 - progress * (width + 90) : hash01(index, 169) * width + Math.sin(time * 0.3 + seed) * 18;
            const y = rightLeft ? hash01(index, 173) * height + Math.sin(time * 0.3 + seed) * 18 : -36 + progress * (height + 90);
            const tailLength = (12 + hash01(index, 179) * 30) * sizeScale;
            const tailX = rightLeft ? x + tailLength : x;
            const tailY = rightLeft ? y : y - tailLength;
            const alpha = opacity * (0.35 + hash01(index, 181) * 0.45);
            ctx.globalAlpha = alpha * 0.38;
            ctx.strokeStyle = color;
            ctx.lineWidth = Math.max(0.7, sizeScale);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();
            ctx.globalAlpha = alpha * 0.9;
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(x, y, (0.9 + hash01(index, 191) * 1.3) * sizeScale, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    private renderAmbientParticles(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        time: number,
        width: number,
        height: number,
        isPlaying = true,
    ) {
        if (this.lastAmbientTime === null) this.lastAmbientTime = time;
        if (!isAmbientEnabled(this.options)) {
            if (isPlaying) this.lastAmbientTime = time;
            return;
        }
        const mode = resolveAmbientMode(this.options);
        if (mode === 'sparkles' || mode === 'comets') {
            if (mode === 'sparkles') this.renderAmbientSparkles(ctx, time, width, height);
            else this.renderAmbientComets(ctx, time, width, height);
            if (isPlaying) this.lastAmbientTime = time;
            return;
        }
        const direction = this.options.ambientDirection === 'right_left' ? 'right_left' : 'top_down';
        const amount = Math.max(0, Math.min(500, Math.round(this.options.ambientParticleAmount ?? 120)));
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
            this.resetAmbientParticle(p, this.ambientParticles.length, width, height, true, direction);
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

        ctx.save();
        ctx.fillStyle = this.toHex(this.options.ambientParticleColor ?? 0xffffff);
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

            let t = 0;
            if (direction === 'right_left') {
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
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
        this.renderAmbientSparkles(ctx, time, width, height);
        this.renderAmbientComets(ctx, time, width, height);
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

    private drawNote(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        note: NoteRect,
        colorHex: string,
        lineStyle: string,
        roundnessFactor: number,
        outlineWidth: number,
        isBright: boolean,
        grads: {
            gradientStart: number;
            gradientEnd: number;
            brightGradientStart: number;
            brightGradientEnd: number;
        },
        alphaMul = 1,
        brushVariant = 0
    ) {
        const finalAlpha = Math.max(0, Math.min(1, note.alpha * alphaMul));
        if (finalAlpha <= 0) return;

        ctx.globalAlpha = finalAlpha;
        const radius = Math.min(note.noteH / 2, note.noteW / 2) * roundnessFactor;

        // Use raw floating point coordinates for fractional precision (avoids gaps)
        const x = note.noteX;
        const y = note.noteY;
        const w = note.noteW;
        const h = note.noteH;

        if (lineStyle === 'brush') {
            const geometry = this.getBrushGeometry(note, brushVariant);
            ctx.beginPath();
            ctx.moveTo(x + geometry.points[0].x, y + geometry.points[0].y);
            for (let i = 1; i < geometry.points.length; i++) {
                ctx.lineTo(x + geometry.points[i].x, y + geometry.points[i].y);
            }
            ctx.closePath();
            ctx.fillStyle = colorHex;
            ctx.globalAlpha = finalAlpha;
            ctx.fill();
            ctx.strokeStyle = colorHex;
            ctx.lineCap = 'butt';
            ctx.globalAlpha = finalAlpha * 0.18;
            ctx.lineWidth = Math.max(0.7, Math.min(2.2, h * 0.24));
            ctx.stroke();
            for (const segment of geometry.segments) {
                ctx.globalAlpha = finalAlpha * segment.alpha;
                ctx.lineWidth = segment.width;
                ctx.beginPath();
                ctx.moveTo(x + segment.x1, y + segment.y1);
                ctx.lineTo(x + segment.x2, y + segment.y2);
                ctx.stroke();
            }
        } else if (lineStyle === 'outline') {
            ctx.strokeStyle = colorHex;
            ctx.lineWidth = outlineWidth;
            if (radius > 0) {
                ctx.beginPath();
                ctx.roundRect(x, y, w, h, radius);
                ctx.stroke();
            } else {
                ctx.strokeRect(x + outlineWidth / 2, y + outlineWidth / 2, Math.max(0, w - outlineWidth), Math.max(0, h - outlineWidth));
            }
        } else {
            if (lineStyle === 'gradient') {
                const grad = ctx.createLinearGradient(x, y, x + w, y);
                const start = isBright ? grads.brightGradientStart : grads.gradientStart;
                const end = isBright ? grads.brightGradientEnd : grads.gradientEnd;
                grad.addColorStop(0, this.toHex(start));
                grad.addColorStop(1, this.toHex(end));
                ctx.fillStyle = grad;
            } else {
                ctx.fillStyle = colorHex;
            }

            if (radius > 0) {
                ctx.beginPath();
                ctx.roundRect(x, y, w, h, radius);
                ctx.fill();
            } else {
                ctx.fillRect(x, y, w, h);
            }
        }
    }

    private drawBatch(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        notes: NoteRect[],
        colorHex: string,
        lineStyle: string,
        roundnessFactor: number,
        outlineWidth: number,
        isBright: boolean,
        grads: {
            gradientStart: number;
            gradientEnd: number;
            brightGradientStart: number;
            brightGradientEnd: number;
        },
        alpha = 1,
        brushVariant = 0
    ) {
        const len = notes.length;
        if (!len) return;
        if (lineStyle === 'solid') {
            ctx.fillStyle = colorHex;
        } else if (lineStyle === 'outline') {
            ctx.strokeStyle = colorHex;
        }

        for (let i = 0; i < len; i++) {
            const note = notes[i];
            this.drawNote(ctx, note, colorHex, lineStyle, roundnessFactor, outlineWidth, isBright, grads, alpha, brushVariant);
        }
    }

    private applyPostEffects(source: CanvasImageSource, width: number, height: number): CanvasImageSource {
        let processed = source;
        if (this.options.colorGradeEnabled || this.options.rgbSplitEnabled) {
        if (!this.postCanvas || !this.postCtx || this.postW !== width || this.postH !== height) {
            this.postW = width;
            this.postH = height;
            this.postOutput = null;
            if (typeof OffscreenCanvas !== 'undefined') {
                this.postCanvas = new OffscreenCanvas(width, height);
            } else {
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                this.postCanvas = canvas;
            }
            this.postCtx = this.postCanvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
        }
        const pctx = this.postCtx;
        if (!pctx || !this.postCanvas) return source;

        pctx.save();
        pctx.setTransform(1, 0, 0, 1, 0, 0);
        pctx.globalAlpha = 1;
        pctx.globalCompositeOperation = 'source-over';
        pctx.clearRect(0, 0, width, height);
        const brightness = Math.max(0, Math.min(2, this.options.colorGradeBrightness ?? 1));
        const saturation = Math.max(0, Math.min(2, this.options.colorGradeSaturation ?? 1));
        pctx.filter = this.options.colorGradeEnabled
            ? `brightness(${brightness}) saturate(${saturation})`
            : 'none';
        pctx.drawImage(processed, 0, 0, width, height);
        pctx.filter = 'none';
        if (this.options.rgbSplitEnabled) {
            const xAmount = Math.max(0, Math.min(1, this.options.rgbSplitX ?? 0.35));
            const yAmount = Math.max(-1, Math.min(1, this.options.rgbSplitY ?? 0));
            const maxOffset = Math.max(1, Math.round(Math.min(width, height) * 0.012));
            const xOffset = Math.round(maxOffset * xAmount);
            const yOffset = Math.round(maxOffset * yAmount);
            const input = pctx.getImageData(0, 0, width, height);
            const output = this.postOutput ?? pctx.createImageData(width, height);
            this.postOutput = output;
            for (let y = 0; y < height; y++) {
                for (let x = 0; x < width; x++) {
                    const index = (y * width + x) * 4;
                    const redX = Math.max(0, Math.min(width - 1, x + xOffset));
                    const redY = Math.max(0, Math.min(height - 1, y + yOffset));
                    const blueX = Math.max(0, Math.min(width - 1, x - xOffset));
                    const blueY = Math.max(0, Math.min(height - 1, y - yOffset));
                    const redIndex = (redY * width + redX) * 4;
                    const blueIndex = (blueY * width + blueX) * 4;
                    output.data[index] = input.data[redIndex];
                    output.data[index + 1] = input.data[index + 1];
                    output.data[index + 2] = input.data[blueIndex + 2];
                    output.data[index + 3] = input.data[index + 3];
                }
            }
            pctx.putImageData(output, 0, 0);
        }
        pctx.restore();
        processed = this.postCanvas as CanvasImageSource;
        }

        return processed;
    }

    private applyFisheyeToCanvas(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        width: number,
        height: number,
    ) {
        const fisheyeStrength = Math.max(0, Math.min(1, this.options.cameraFisheyeStrength ?? 0.35));
        if (!this.options.cameraFisheyeEnabled || fisheyeStrength <= 0.001) return;
        const scale = 1;
        const fisheyeW = Math.max(1, Math.round(width * scale));
        const fisheyeH = Math.max(1, Math.round(height * scale));
        if (!this.fisheyeCanvas || !this.fisheyeCtx || this.fisheyeW !== fisheyeW || this.fisheyeH !== fisheyeH) {
            this.fisheyeW = fisheyeW;
            this.fisheyeH = fisheyeH;
            this.fisheyeOutput = null;
            if (typeof OffscreenCanvas !== 'undefined') {
                this.fisheyeCanvas = new OffscreenCanvas(fisheyeW, fisheyeH);
            } else {
                const canvas = document.createElement('canvas');
                canvas.width = fisheyeW;
                canvas.height = fisheyeH;
                this.fisheyeCanvas = canvas;
            }
            this.fisheyeCtx = this.fisheyeCanvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
        }
        const fctx = this.fisheyeCtx;
        if (!fctx || !this.fisheyeCanvas) return;
        fctx.save();
        fctx.globalAlpha = 1;
        fctx.globalCompositeOperation = 'source-over';
        fctx.imageSmoothingEnabled = true;
        fctx.clearRect(0, 0, fisheyeW, fisheyeH);
        fctx.drawImage(ctx.canvas as CanvasImageSource, 0, 0, fisheyeW, fisheyeH);
        const input = fctx.getImageData(0, 0, fisheyeW, fisheyeH);
        const output = this.fisheyeOutput ?? fctx.createImageData(fisheyeW, fisheyeH);
        this.fisheyeOutput = output;
        const aspect = fisheyeW / Math.max(1, fisheyeH);
        const radiusScale = aspect * aspect + 1;
        const direction = this.options.cameraFisheyeMode === 'barrel' ? 1 : -1;
        for (let y = 0; y < fisheyeH; y++) {
            for (let x = 0; x < fisheyeW; x++) {
                const nx = (x / Math.max(1, fisheyeW - 1)) * 2 - 1;
                const ny = (y / Math.max(1, fisheyeH - 1)) * 2 - 1;
                const centeredX = nx * aspect;
                const radius2 = Math.min(1, (centeredX * centeredX + ny * ny) / radiusScale);
                const profile = direction > 0 ? 0.75 : 0.45;
                const curvature = fisheyeStrength * radius2 * profile;
                const distortion = direction > 0
                    ? (1 + curvature) / (1 + fisheyeStrength * profile)
                    : 1 - curvature;
                const sourceU = centeredX * distortion / aspect * 0.5 + 0.5;
                const sourceV = ny * distortion * 0.5 + 0.5;
                const outputIndex = (y * fisheyeW + x) * 4;
                const sourceX = Math.max(0, Math.min(1, sourceU)) * (fisheyeW - 1);
                const sourceY = Math.max(0, Math.min(1, sourceV)) * (fisheyeH - 1);
                const x0 = Math.floor(sourceX);
                const y0 = Math.floor(sourceY);
                const x1 = Math.min(fisheyeW - 1, x0 + 1);
                const y1 = Math.min(fisheyeH - 1, y0 + 1);
                const tx = sourceX - x0;
                const ty = sourceY - y0;
                const topLeft = (y0 * fisheyeW + x0) * 4;
                const topRight = (y0 * fisheyeW + x1) * 4;
                const bottomLeft = (y1 * fisheyeW + x0) * 4;
                const bottomRight = (y1 * fisheyeW + x1) * 4;
                const topWeight = 1 - ty;
                const bottomWeight = ty;
                const leftWeight = 1 - tx;
                const rightWeight = tx;
                for (let channel = 0; channel < 4; channel++) {
                    output.data[outputIndex + channel] =
                        input.data[topLeft + channel] * topWeight * leftWeight
                        + input.data[topRight + channel] * topWeight * rightWeight
                        + input.data[bottomLeft + channel] * bottomWeight * leftWeight
                        + input.data[bottomRight + channel] * bottomWeight * rightWeight;
                }
            }
        }
        fctx.putImageData(output, 0, 0);
        fctx.restore();
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'copy';
        ctx.drawImage(this.fisheyeCanvas as CanvasImageSource, 0, 0, width, height);
        ctx.restore();
    }

    public renderFrame(
        ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D,
        time: number,
        midiData: MidiRenderData,
        audioDuration?: number,
        isPlaying = true,
    ) {
        const physWidth = this.options.width ?? 1280;
        const physHeight = this.options.height ?? 720;
        const width = WORLD_WIDTH;
        const height = WORLD_HEIGHT;
        const scaleX = physWidth / width;
        const scaleY = physHeight / height;
        const frameScale = Math.max(scaleX, scaleY);
        const frameOffsetX = (physWidth - width * frameScale) * 0.5;
        const frameOffsetY = (physHeight - height * frameScale) * 0.5;
        const { backgroundColor, scrollSpeed } = this.options;
        const adjustedTime = time;
        const camera = this.updateCameraReaction(adjustedTime);
        const screenEntrance = computeScreenEntrance(
            time,
            audioDuration,
            this.options.introDelay,
            this.options.offsetTime,
            resolveScreenEntrance(this.options),
        );

        // Reset state before clearing to ensure absolute overwrite
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        // 1. Background
        ctx.fillStyle = this.options.backgroundImageBitmap ? '#000000' : this.toHex(backgroundColor);
        ctx.fillRect(0, 0, physWidth, physHeight);
        ctx.restore();

        ctx.save();
        // 2. Background image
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
            ctx.translate(frameOffsetX, frameOffsetY);
            ctx.scale(frameScale, frameScale);
            ctx.drawImage(src, placement.drawX, placement.drawY, placement.drawWidth, placement.drawHeight);
            ctx.restore();
        }

        if (!this.sceneCanvas || !this.sceneCtx || this.sceneW !== physWidth || this.sceneH !== physHeight) {
            this.sceneW = physWidth;
            this.sceneH = physHeight;
            if (typeof OffscreenCanvas !== 'undefined') {
                this.sceneCanvas = new OffscreenCanvas(physWidth, physHeight);
            } else {
                const canvas = document.createElement('canvas');
                canvas.width = physWidth;
                canvas.height = physHeight;
                this.sceneCanvas = canvas;
            }
            this.sceneCtx = this.sceneCanvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
        }
        const sceneCtx = this.sceneCtx;
        if (!sceneCtx || !this.sceneCanvas) {
            ctx.restore();
            return;
        }
        sceneCtx.save();
        sceneCtx.setTransform(1, 0, 0, 1, 0, 0);
        sceneCtx.clearRect(0, 0, physWidth, physHeight);
        sceneCtx.restore();

        {
            const ctx = sceneCtx;
            ctx.save();
            ctx.translate(frameOffsetX, frameOffsetY);
            ctx.scale(frameScale, frameScale);
            ctx.translate((width / 2 + camera.offsetX) | 0, (height / 2 + camera.offsetY) | 0);
            ctx.scale(camera.scale, camera.scale);
            ctx.translate((-width / 2) | 0, (-height / 2) | 0);

            this.renderAmbientParticles(ctx, adjustedTime, width, height, isPlaying);

            // 3. Piano Roll
            if (midiData && midiData.notes) {
                const advancedEnabled = this.options.noteAdvancedEnabled === true;
                const reactionX = width * Math.max(0, Math.min(1, advancedEnabled ? (this.options.noteReactionPosition ?? 0.5) : 0.5));
                const pMin = this.options.pitchMin ?? midiData.pitchMin ?? 0;
                const pMax = this.options.pitchMax ?? midiData.pitchMax ?? 127;
                const pitchRange = Math.max(1, pMax - pMin + 1);
                const verticalMarkerScale = computeMarkerVerticalScale(pitchRange);
                const SEMITONE = height / pitchRange;
                const noteScale = 24 / pitchRange;
                const noteThickness = advancedEnabled ? Math.max(0.25, Math.min(3, this.options.noteThickness ?? 1)) : 1;
                const baseNoteH = (this.options.noteHeight ?? 10) * noteScale * noteThickness;
                const markerBaseNoteH = (this.options.noteHeight ?? 10) * (24 / 83) * noteThickness;
                const MARKER_PAD = 8;
                const MARKER_SIZE_MULTIPLIER = 1.3;
                const SINK_AMOUNT = 12;
                const RELEASE_TIME = 0.34;
                const DEPTH_FALLOFF = 0.25;

                const scrollStep = SCROLL_PIXELS_PER_SECOND * scrollSpeed;
                const horizontalMarkerScale = computeMarkerHorizontalScale(scrollSpeed);
                const perspective = (this.options.perspectiveAmount ?? 0.5) * 2;
                const wavePhase = Math.sin(adjustedTime * 12 * Math.PI);
                const brushVariant = getBrushStrokeVariant(adjustedTime);
                const centerY = height / 2;

                this.resetBuckets();

                const mutedTracks = this.options.mutedTracks;
                const trackOrderMap = this.options.trackOrder;

                if (this.options.showPlayheadLine) {
                    ctx.save();
                    ctx.strokeStyle = this.toHex(this.options.playheadColor ?? 0xffffff);
                    ctx.globalAlpha = 0.32;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(reactionX | 0, 0);
                    ctx.lineTo(reactionX | 0, height);
                    ctx.stroke();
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
                const animationAmount = advancedEnabled ? Math.max(0, Math.min(2, this.options.noteAnimationAmount ?? 1)) : 1;
                const vibratoDepth = advancedEnabled ? Math.max(0, Math.min(2, this.options.vibratoDepth ?? 1)) : 1;
                const pitchBendDepth = advancedEnabled ? Math.max(0, Math.min(2, this.options.pitchBendDepth ?? 1)) : 1;
                if (this.noteWindowSource !== midiData || !this.noteWindowIndex) {
                    this.noteWindowSource = midiData;
                    this.noteWindowIndex = buildNoteIndex(midiData.notes);
                }
                const noteWindowSec = width / Math.max(0.01, scrollStep * 0.1) + 2;
                const visibleRange = getVisibleRange(this.noteWindowIndex, adjustedTime, noteWindowSec, this.options.scrollSpeed, width, 0.8);

                for (let noteIdx = visibleRange.start; noteIdx < visibleRange.end; noteIdx++) {
                    const note = midiData.notes[noteIdx];
                    const track = note.track ?? 0;
                    if (mutedTracks?.[track]) continue;

                    // Optimized Track Stats Caching (Handles variable track counts)
                    const baseTrackColor = this.options.trackColors?.[track] ?? DEFAULT_TRACK_COLORS[track % DEFAULT_TRACK_COLORS.length];
                    let stats = this.trackStats.get(track);
                    if (!stats || stats.baseColor !== baseTrackColor) {
                        const orderIdx = trackOrderMap?.[track] ?? track;
                        const decay = 1 - Math.exp(-orderIdx * DEPTH_FALLOFF);
                        stats = {
                            baseColor: baseTrackColor,
                            colorHex: this.toHex(baseTrackColor),
                            triggerColorHex: this.toHex(mixColor(lightenColor(baseTrackColor, 152), 0xffffff, 0.52)),
                            sizeScale: 1 - perspective * decay * 0.28,
                            scrollScale: 1 - perspective * decay * 0.45
                        };
                        this.trackStats.set(track, stats);
                    }

                    const trackScroll = scrollStep * stats.scrollScale;
                    const baseNoteX = reactionX + (note.time - adjustedTime) * trackScroll;
                    const baseNoteW = Math.max(4, note.duration * trackScroll);

                    if (baseNoteX + baseNoteW <= 0 || baseNoteX >= width) continue;

                    const noteH = baseNoteH * stats.sizeScale;
                    const baseY_center = (pMax - note.pitch) * SEMITONE;
                    const dt = adjustedTime - note.time;
                    const isActive = dt >= 0 && dt < note.duration;
                    const isJustReleased = !isActive && dt >= note.duration && (dt - note.duration) < RELEASE_TIME;
                    const noteEndTime = note.time + note.duration;
                    const modulationKey = buildNoteTriggerKey({ noteIdx, track, time: note.time, pitch: note.pitch });
                    const brushSeed = hashSeed(track, noteIdx, note.time, note.pitch);
                    const automationTime = Math.max(note.time, Math.min(noteEndTime - 0.0001, adjustedTime));

                    const pitchBendEvents = getTrackAutomation(midiData.pitchBend, track);
                    const cc1Events = getTrackAutomation(midiData.cc1, track);
                    const rawVibratoNow = getInterpolated(cc1Events, automationTime);
                    const vibratoNow = Math.max(0, Math.min(1, rawVibratoNow > 1 ? rawVibratoNow / 127 : rawVibratoNow));
                    const waveBaseNow = wavePhase * vibratoNow * vibratoDepth * (1.5 + SEMITONE * 0.12);
                    const pitchBendNow = getInterpolated(pitchBendEvents, automationTime);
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
                    const compressedMid = centerY + (rawY_center - centerY) * stats.sizeScale;
                    const noteX = baseNoteX;
                    const noteY = compressedMid - stretchedNoteH / 2;

                    if (allowTriggerByTime) {
                        const crossed = didCrossNoteTime(prevTime, adjustedTime, note.time);
                        if (crossed) {
                            const triggerId = buildNoteTriggerKey({ noteIdx, track, time: note.time, pitch: note.pitch });
                            if (!this.triggeredRippleIds.has(triggerId)) {
                                this.triggeredRippleIds.set(triggerId, note.time);
                                const noteSeed = brushSeed;
                                this.triggerCameraReaction(track, noteSeed);
                                if (rippleStyle === 'none') continue;

                                const triggerColorHex = stats.triggerColorHex;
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
                                        color: triggerColorHex,
                                        scale: Math.max(0.55, Math.min(1, stats.sizeScale)),
                                        createdAt: adjustedTime,
                                        duration: 0.34,
                                        sparks,
                                    });
                                } else if (rippleStyle === 'flare') {
                                    this.rippleEffects.push({
                                        kind: 'flare',
                                        x: reactionX,
                                        y: compressedMid,
                                        color: triggerColorHex,
                                        scale: Math.max(0.55, Math.min(1, stats.sizeScale)),
                                        createdAt: adjustedTime,
                                        duration: 0.42,
                                        radius: 10 + Math.min(24, noteH * 1.5),
                                    });
                                } else {
                                    this.rippleEffects.push({
                                        kind: 'ring',
                                        x: reactionX,
                                        y: compressedMid,
                                        color: triggerColorHex,
                                        scale: Math.max(0.55, Math.min(1, stats.sizeScale)),
                                        createdAt: adjustedTime,
                                        duration: 0.3,
                                        radius: 22 + Math.min(20, noteH * 1.8),
                                    });
                                }
                            }
                        }
                    }

                    const glowAlpha = computeGlowAlpha(dt, note.duration);

                    if (isActive) {
                        this.bucket(this.activeByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha: glowAlpha, brushSeed });
                        this.bucket(this.markersByTrack, track).push({ cy: compressedMid, dt: dt, duration: note.duration });
                        this.trackPresence.add(track);
                    } else if (isJustReleased) {
                        this.bucket(this.markersByTrack, track).push({ cy: compressedMid, dt: dt, duration: note.duration });
                        this.bucket(this.inactiveByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha: 1, brushSeed });
                        this.trackPresence.add(track);
                        if (glowAlpha > 0.01) {
                            this.bucket(this.activeByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha: glowAlpha, brushSeed });
                        }
                    } else {
                        this.bucket(this.inactiveByTrack, track).push({ noteX, noteY, noteW: baseNoteW, noteH: stretchedNoteH, alpha: 1, brushSeed });
                        this.trackPresence.add(track);
                    }
                }

                const orderOf = (t: number) => trackOrderMap?.[t] ?? t;
                this.sortedTracksScratch.length = 0;
                this.trackPresence.forEach((t) => this.sortedTracksScratch.push(t));
                this.sortedTracksScratch.sort((a, b) => orderOf(b) - orderOf(a));
                const allTracks = this.sortedTracksScratch;

                for (const track of allTracks) {
                    ctx.save();
                    ctx.filter = 'none';
                    const stats = this.trackStats.get(track) || { baseColor: 0xffffff, colorHex: '#ffffff', triggerColorHex: '#ffffff', sizeScale: 1 };
                    const baseColor = stats.baseColor;
                    const brightColor = lightenColor(baseColor);
                    const lineStyle = resolveTrackLineStyle(this.options, track);
                    const roundnessFactor = lineStyle === 'brush' ? 0 : Math.max(0, Math.min(1, this.options.noteRoundness ?? 0));
                    const outlineWidth = 2;
                    const grads = {
                        gradientStart: mixColor(baseColor, 0xffffff, 0.3),
                        gradientEnd: mixColor(baseColor, 0x000000, 0.24),
                        brightGradientStart: mixColor(brightColor, 0xffffff, 0.24),
                        brightGradientEnd: mixColor(brightColor, 0x000000, 0.2),
                    };

                    const baseColorHex = stats.colorHex;
                    const brightColorHex = this.toHex(brightColor);

                    const inactive = this.inactiveByTrack.get(track);
                    if (inactive?.length) {
                        this.drawBatch(ctx, inactive, baseColorHex, lineStyle, roundnessFactor, outlineWidth, false, grads, 1, brushVariant);
                    }

                    const active = this.activeByTrack.get(track);
                    if (active?.length) {
                        this.drawBatch(ctx, active, brightColorHex, lineStyle, roundnessFactor, outlineWidth, true, grads, 1, brushVariant);
                    }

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
                                const markerBaseSize = markerBaseNoteH + MARKER_PAD * 2;
                                const sz = markerBaseSize * stats.sizeScale * scale * MARKER_SIZE_MULTIPLIER * horizontalMarkerScale * verticalMarkerScale;
                                ctx.save();
                                ctx.globalAlpha = alpha;
                                if (shape === 'emoji') {
                                    ctx.font = `${Math.max(10, Math.round(sz * 0.95))}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
                                    ctx.textAlign = 'center';
                                    ctx.textBaseline = 'middle';
                                    ctx.fillText(markerEmoji, reactionX | 0, cy | 0);
                                } else {
                                    ctx.fillStyle = this.toHex(markerColor);
                                    ctx.beginPath();
                                    if (shape === 'diamond') {
                                        const diamondSize = sz * 1.2;
                                        ctx.moveTo(reactionX, cy - diamondSize / 2);
                                        ctx.lineTo(reactionX + diamondSize / 2, cy);
                                        ctx.lineTo(reactionX, cy + diamondSize / 2);
                                        ctx.lineTo(reactionX - diamondSize / 2, cy);
                                        ctx.closePath();
                                    } else if (shape === 'heart') {
                                        drawHeartPath(ctx, reactionX, cy, sz * 1.4);
                                    } else {
                                        ctx.fillRect((reactionX - sz / 2) | 0, (cy - sz / 2) | 0, sz | 0, sz | 0);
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
                            const radius = Math.max(1, maxRadius * (1 - Math.pow(1 - t, 2.35)));
                            const alpha = Math.min(1, 1.34 * Math.pow(1 - t, 0.98));
                            if (alpha <= 0.001) continue;
                            const flash = Math.max(0, 1 - t * 6);
                            if (flash > 0.001) {
                                ctx.fillStyle = '#ffffff';
                                ctx.globalAlpha = flash * 0.58;
                                ctx.beginPath();
                                ctx.arc(ripple.x | 0, ripple.y | 0, (1.8 + flash * 3.2) * scale, 0, Math.PI * 2);
                                ctx.fill();
                            }
                            ctx.strokeStyle = ripple.color;
                            ctx.globalAlpha = alpha;
                            ctx.lineWidth = (1.2 + (1 - t) * 0.9) * scale;
                            ctx.beginPath();
                            ctx.arc(ripple.x | 0, ripple.y | 0, radius, 0, Math.PI * 2);
                            ctx.stroke();
                        } else if (ripple.kind === 'spark') {
                            const sparks = ripple.sparks ?? [];
                            const sparkAlpha = Math.pow(1 - t, 1.75);
                            if (sparkAlpha <= 0.002) continue;
                            const launchFast = easeOutExpo(Math.min(1, t * 2.6));
                            const launchSoft = 1 - Math.pow(1 - t, 1.4);
                            const launch = Math.min(1, launchFast * 0.72 + launchSoft * 0.28);
                            const flashAlpha = Math.max(0, 1 - t * 4.6);
                            ctx.strokeStyle = ripple.color;
                            ctx.fillStyle = ripple.color;
                            ctx.lineWidth = 1.2;
                            if (flashAlpha > 0.001) {
                                ctx.globalAlpha = flashAlpha * 0.95;
                                ctx.fillStyle = '#ffffff';
                                ctx.beginPath();
                                ctx.arc(ripple.x, ripple.y, (3.2 + (1 - t) * 5.4) * scale, 0, Math.PI * 2);
                                ctx.fill();
                                ctx.globalAlpha = flashAlpha * 0.46;
                                ctx.fillStyle = ripple.color;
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
                                ctx.beginPath();
                                ctx.moveTo(startX, startY);
                                ctx.lineTo(startX + (endX - startX) * 0.45, startY + (endY - startY) * 0.45);
                                ctx.globalAlpha = sparkAlpha * 1.45;
                                ctx.lineWidth = 1.8 * scale;
                                ctx.stroke();
                                ctx.beginPath();
                                ctx.moveTo(startX + (endX - startX) * 0.45, startY + (endY - startY) * 0.45);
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
                                const rx = ripple.x;
                                const ry = ripple.y;
                                const gradient = ctx.createRadialGradient(rx, ry, shell.r * 0.08, rx, ry, shell.r);
                                gradient.addColorStop(0, 'rgba(255,255,255,0.98)');
                                gradient.addColorStop(0.22, `${ripple.color}ee`);
                                gradient.addColorStop(0.7, `${ripple.color}66`);
                                gradient.addColorStop(1, `${ripple.color}00`);
                                ctx.globalAlpha = shell.a;
                                ctx.fillStyle = gradient;
                                ctx.beginPath();
                                ctx.arc(rx, ry, shell.r, 0, Math.PI * 2);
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

        const sceneSource = this.applyPostEffects(this.sceneCanvas as CanvasImageSource, physWidth, physHeight);
        ctx.drawImage(sceneSource, 0, 0, physWidth, physHeight);

        const bloomEnabled = !!this.options.bloomEnabled;
        const bloomIntensity = Math.max(0, Math.min(2, (this.options.bloomIntensity ?? 0) * 2));
        const bloomRadius = Math.max(0, Math.min(50, this.options.bloomRadius ?? 0));

        if (bloomEnabled && bloomIntensity > 0.001 && bloomRadius > 0.1) {
            const scale = 0.5;
            const bw = Math.max(1, Math.round(physWidth * scale));
            const bh = Math.max(1, Math.round(physHeight * scale));
            if (!this.bloomCanvas || !this.bloomCtx || this.bloomW !== bw || this.bloomH !== bh) {
                this.bloomW = bw;
                this.bloomH = bh;
                if (typeof OffscreenCanvas !== 'undefined') {
                    this.bloomCanvas = new OffscreenCanvas(bw, bh);
                } else {
                    const canvas = document.createElement('canvas');
                    canvas.width = bw; canvas.height = bh;
                    this.bloomCanvas = canvas;
                }
                this.bloomCtx = this.bloomCanvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;
            }
            const bctx = this.bloomCtx;
            if (bctx && this.bloomCanvas) {
                bctx.save();
                bctx.globalCompositeOperation = 'source-over';
                bctx.globalAlpha = 1;
                bctx.clearRect(0, 0, bw, bh);
                bctx.imageSmoothingEnabled = true;
                bctx.filter = `blur(${Math.max(0.5, bloomRadius * frameScale * scale).toFixed(2)}px)`;
                bctx.drawImage(sceneSource, 0, 0, bw, bh);
                bctx.filter = 'none';
                bctx.restore();

                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = Math.min(1, bloomIntensity) * 0.85;
                ctx.drawImage(this.bloomCanvas as CanvasImageSource, 0, 0, physWidth, physHeight);
                const secondAlpha = Math.max(0, bloomIntensity - 1) * 0.85;
                if (secondAlpha > 0.001) {
                    ctx.globalAlpha = secondAlpha;
                    ctx.drawImage(this.bloomCanvas as CanvasImageSource, 0, 0, physWidth, physHeight);
                }
                ctx.restore();
            }
        }

        // Keep titles and chord names outside the post-processing pass.
        this.applyFisheyeToCanvas(ctx, physWidth, physHeight);
        ctx.save();
        ctx.translate(frameOffsetX, frameOffsetY);
        ctx.scale(frameScale, frameScale);
        ctx.translate((width / 2 + camera.offsetX) | 0, (height / 2 + camera.offsetY) | 0);
        ctx.scale(camera.scale, camera.scale);
        ctx.translate((-width / 2) | 0, (-height / 2) | 0);
        this.drawElements(ctx, adjustedTime, midiData, width, height, audioDuration);
        ctx.restore();

        ctx.restore();

        if (screenEntrance.irisProgress !== null || screenEntrance.wipeProgress !== null || screenEntrance.alpha > 0.001) {
            ctx.save();
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = screenEntrance.wipeProgress !== null || screenEntrance.irisProgress !== null ? 1 : screenEntrance.alpha;
            ctx.fillStyle = this.toHex(screenEntrance.color);
            if (screenEntrance.irisProgress !== null) {
                const radius = getIrisRadius(physWidth, physHeight, screenEntrance.irisProgress);
                ctx.beginPath();
                ctx.rect(0, 0, physWidth, physHeight);
                ctx.arc(physWidth / 2, physHeight / 2, radius, 0, Math.PI * 2);
                ctx.clip('evenodd');
                ctx.fillRect(0, 0, physWidth, physHeight);
            } else if (screenEntrance.wipeProgress !== null) {
                const points = getWipePolygon(physWidth, physHeight, screenEntrance.wipeProgress);
                ctx.beginPath();
                ctx.moveTo(points[0], points[1]);
                for (let index = 2; index < points.length; index += 2) {
                    ctx.lineTo(points[index], points[index + 1]);
                }
                ctx.closePath();
                ctx.fill();
            } else {
                ctx.fillRect(0, 0, physWidth, physHeight);
            }
            ctx.restore();
        }

        // 8. Cleanup stale modulation data (Prune maps to prevent leaks and artifacts)
        if (this.releasedModulationByNote.size > 200) {
            for (const [key, val] of this.releasedModulationByNote.entries()) {
                if (adjustedTime - val.expiresAt > 0.5) {
                    this.releasedModulationByNote.delete(key);
                }
            }
        }
        if (this.lastActiveModulationByNote.size > 200) {
            // Pruning these is harder as we don't know the exact time, 
            // but we can assume notes that aren't visible are candidates.
            // For now, simpler: if the map is too big, clear it or just ignore. 
            // In Canvas 2D, these entries are small, so let's just keep it safe but limited.
        }
    }
}
