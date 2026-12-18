import * as PIXI from 'pixi.js';
import { easeOutExpo, hash01 } from './mathUtils';
import { didCrossNoteTime } from './noteEventKeys';
import type { NoteRippleStyle } from './renderOptions';

type SparkRay = {
  angle: number;
  length: number;
  speed: number;
  phase: number;
};

type RippleEffect = {
  kind: 'ring' | 'spark' | 'flare';
  x: number;
  y: number;
  color: number;
  scale: number;
  createdAt: number;
  duration: number;
  radius?: number;
  sparks?: SparkRay[];
};

const RIPPLE_ID_KEEP_WINDOW_SEC = 2;

export class RippleEffectRenderer {
  public readonly graphics = new PIXI.Graphics();
  private effects: RippleEffect[] = [];
  private triggeredIds = new Map<string, number>();
  private lastTime: number | null = null;

  public constructor() {
    this.graphics.blendMode = 'add';
  }

  public beginFrame(time: number): { prevTime: number | null; allowTrigger: boolean; rewound: boolean } {
    this.graphics.clear();
    const prevTime = this.lastTime;
    let rewound = false;

    if (this.triggeredIds.size > 0) {
      const expireBefore = time - RIPPLE_ID_KEEP_WINDOW_SEC;
      for (const [id, noteTime] of this.triggeredIds.entries()) {
        if (noteTime < expireBefore) this.triggeredIds.delete(id);
      }
    }

    if (prevTime !== null && time < prevTime - 0.001) {
      rewound = true;
      this.triggeredIds.clear();
      this.effects = [];
    }

    const allowTrigger = prevTime === null || time - prevTime <= 0.18;
    return { prevTime, allowTrigger, rewound };
  }

  public tryTriggerNote(
    prevTime: number | null,
    time: number,
    noteTime: number,
    triggerId: string,
  ): boolean {
    if (!didCrossNoteTime(prevTime, time, noteTime)) return false;
    if (this.triggeredIds.has(triggerId)) return false;
    this.triggeredIds.set(triggerId, noteTime);
    return true;
  }

  public enqueue(params: {
    style: NoteRippleStyle;
    x: number;
    y: number;
    color: number;
    sizeScale: number;
    noteH: number;
    time: number;
    track: number;
    noteIdx: number;
    noteTime: number;
    pitch: number;
  }) {
    const { style, x, y, color, sizeScale, noteH, time, track, noteIdx, noteTime, pitch } = params;
    if (style === 'none') return;
    const clampedScale = Math.max(0.55, Math.min(1, sizeScale));

    if (style === 'spark') {
      const sparkCount = 6 + Math.floor(hash01(track, noteIdx, noteTime, pitch) * 3);
      const sparks: SparkRay[] = Array.from({ length: sparkCount }, (_, i) => ({
        angle: (Math.PI * 2 * i) / sparkCount + (hash01(track, noteIdx, i, 1) - 0.5) * 0.34,
        length: 20 + hash01(track, noteIdx, i, 2) * 22,
        speed: 24 + hash01(track, noteIdx, i, 3) * 38,
        phase: hash01(track, noteIdx, i, 4) * Math.PI * 2,
      }));
      this.effects.push({
        kind: 'spark',
        x,
        y,
        color,
        scale: clampedScale,
        createdAt: time,
        duration: 0.34,
        sparks,
      });
    } else if (style === 'flare') {
      this.effects.push({
        kind: 'flare',
        x,
        y,
        color,
        scale: clampedScale,
        createdAt: time,
        duration: 0.42,
        radius: 10 + Math.min(24, noteH * 1.5),
      });
    } else {
      this.effects.push({
        kind: 'ring',
        x,
        y,
        color,
        scale: clampedScale,
        createdAt: time,
        duration: 0.3,
        radius: 22 + Math.min(20, noteH * 1.8),
      });
    }
  }

  public render(time: number) {
    this.effects = this.effects.filter(ripple => (
      time >= ripple.createdAt && time - ripple.createdAt <= ripple.duration
    ));

    for (const ripple of this.effects) {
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
          this.graphics.beginPath();
          this.graphics.arc(ripple.x, ripple.y, (1.8 + flash * 3.2) * scale, 0, Math.PI * 2);
          this.graphics.fill({ color: 0xffffff, alpha: flash * 0.58 });
        }
        this.graphics.beginPath();
        this.graphics.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2);
        this.graphics.stroke({ color: ripple.color, alpha, width: (1.2 + (1 - t) * 0.9) * scale });
      } else if (ripple.kind === 'spark') {
        const sparks = ripple.sparks ?? [];
        const sparkAlpha = Math.pow(1 - t, 1.75);
        if (sparkAlpha <= 0.002) continue;
        const launchFast = easeOutExpo(Math.min(1, t * 2.6));
        const launchSoft = 1 - Math.pow(1 - t, 1.4);
        const launch = Math.min(1, launchFast * 0.72 + launchSoft * 0.28);
        const flashAlpha = Math.max(0, 1 - t * 4.6);
        if (flashAlpha > 0.001) {
          this.graphics.beginPath();
          this.graphics.arc(ripple.x, ripple.y, (3.2 + (1 - t) * 5.4) * scale, 0, Math.PI * 2);
          this.graphics.fill({ color: 0xffffff, alpha: flashAlpha * 0.95 });
          this.graphics.beginPath();
          this.graphics.arc(ripple.x, ripple.y, (5.8 + (1 - t) * 9.6) * scale, 0, Math.PI * 2);
          this.graphics.fill({ color: ripple.color, alpha: flashAlpha * 0.46 });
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
          this.graphics.beginPath();
          this.graphics.moveTo(startX, startY);
          this.graphics.lineTo(midX, midY);
          this.graphics.stroke({ color: ripple.color, alpha: Math.min(1, sparkAlpha * 1.45), width: 1.8 * scale });
          this.graphics.beginPath();
          this.graphics.moveTo(midX, midY);
          this.graphics.lineTo(endX, endY);
          this.graphics.stroke({ color: ripple.color, alpha: sparkAlpha * 0.62, width: 1.05 * scale });
          this.graphics.beginPath();
          this.graphics.arc(endX, endY, (0.8 + (1 - t) * 0.8) * scale, 0, Math.PI * 2);
          this.graphics.fill({ color: ripple.color, alpha: sparkAlpha * 0.48 });
        }
      } else {
        const flareRadius = (ripple.radius ?? 18) * (0.35 + eased * 1.2) * scale;
        const coreAlpha = Math.pow(1 - t, 2.2);
        if (coreAlpha > 0.001) {
          this.graphics.beginPath();
          this.graphics.arc(ripple.x, ripple.y, flareRadius * 0.22, 0, Math.PI * 2);
          this.graphics.fill({ color: 0xffffff, alpha: coreAlpha * 0.35 });
        }
        const shells = [
          { r: flareRadius * 1.28, a: coreAlpha * 0.18 },
          { r: flareRadius * 0.9, a: coreAlpha * 0.3 },
          { r: flareRadius * 0.56, a: coreAlpha * 0.46 },
        ];
        for (const shell of shells) {
          if (shell.a <= 0.001) continue;
          this.graphics.beginPath();
          this.graphics.arc(ripple.x, ripple.y, shell.r, 0, Math.PI * 2);
          this.graphics.fill({ color: ripple.color, alpha: shell.a });
        }
      }
    }

    this.lastTime = time;
  }

  public destroy() {
    this.effects = [];
    this.triggeredIds.clear();
    this.lastTime = null;
  }
}
