import * as PIXI from 'pixi.js';
import { createDeterministicRng, hashSeed, sampleRange } from './deterministicRng';
import { hash01 } from './mathUtils';
import { isAmbientEnabled, resolveAmbientMode, type AmbientDirection, type PreviewRenderOptions } from './renderOptions';

type AmbientParticle = {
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
};

export class AmbientParticleRenderer {
  public readonly graphics = new PIXI.Graphics();
  private particles: AmbientParticle[] = [];
  private lastAmbientTime: number | null = null;

  private getParticleSeed(
    options: PreviewRenderOptions,
    index: number,
    resetCount: number,
    direction: AmbientDirection,
  ) {
    return hashSeed(
      options.width,
      options.height,
      index,
      resetCount,
      direction === 'right_left' ? 1 : 0,
      options.ambientParticleAmount ?? 0,
    );
  }

  private resetParticle(
    options: PreviewRenderOptions,
    p: AmbientParticle,
    index: number,
    initial: boolean,
    direction: AmbientDirection,
  ) {
    const width = Math.max(1, options.width);
    const height = Math.max(1, options.height);
    if (!initial) p.resetCount += 1;
    const rng = createDeterministicRng(this.getParticleSeed(options, index, p.resetCount, direction));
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

  private renderSparkles(options: PreviewRenderOptions, time: number) {
    const width = Math.max(1, options.width);
    const height = Math.max(1, options.height);
    const sizeScale = Math.max(0.5, Math.min(3, options.ambientParticleSize ?? 1.5));
    const opacity = Math.max(0, Math.min(1, options.ambientOpacity ?? options.ambientSparkleOpacity ?? 0.5));
    const twinkleAmount = Math.max(0, Math.min(1, options.ambientSparkleTwinkle ?? 1));
    const amount = Math.max(0, Math.min(500, Math.round(options.ambientParticleAmount ?? options.ambientSparkleAmount ?? 36)));
    const driftSpeed = Math.max(0, Math.min(2, options.ambientDriftSpeed ?? 0.6));
    const color = options.ambientParticleColor ?? 0xffffff;
    for (let index = 0; index < amount; index++) {
      const phase = hash01(index, width, height, 127) * Math.PI * 2;
      const speed = (0.08 + hash01(index, 131) * 0.14) * (0.4 + driftSpeed);
      const x = (((hash01(width, height, index, 137) * width + Math.sin(time * speed + phase) * 42) % width) + width) % width;
      const y = (((hash01(width, height, index, 139) * height + Math.cos(time * speed * 0.8 + phase) * 30) % height) + height) % height;
      const flicker = Math.pow((Math.sin(time * (1.1 + hash01(index, 149) * 1.6) + phase) + 1) * 0.5, 3);
      const alpha = opacity * (0.12 + flicker * 0.88 * twinkleAmount);
      const size = (0.8 + hash01(index, 151) * 1.4) * sizeScale;
      this.graphics.beginPath();
      this.graphics.arc(x, y, size * 4.5, 0, Math.PI * 2);
      this.graphics.fill({ color: 0xffd166, alpha: alpha * 0.04 });
      this.graphics.beginPath();
      this.graphics.arc(x, y, size * 1.5, 0, Math.PI * 2);
      this.graphics.fill({ color: 0xffd166, alpha: alpha * 0.18 });
      this.graphics.beginPath();
      this.graphics.arc(x, y, size * 0.6, 0, Math.PI * 2);
      this.graphics.fill({ color, alpha: alpha * 0.95 });
    }
  }

  private renderComets(options: PreviewRenderOptions, time: number) {
    const width = Math.max(1, options.width);
    const height = Math.max(1, options.height);
    const sizeScale = Math.max(0.5, Math.min(3, options.ambientParticleSize ?? 1.5));
    const speed = Math.max(0, Math.min(2, options.ambientDriftSpeed ?? 0.6));
    const opacity = Math.max(0, Math.min(1, options.ambientOpacity ?? 0.5));
    const amount = Math.max(0, Math.min(100, Math.round(options.ambientParticleAmount ?? 120)));
    const color = options.ambientParticleColor ?? 0xffffff;
    const rightLeft = options.ambientDirection === 'right_left';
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
      this.graphics.beginPath();
      this.graphics.moveTo(x, y);
      this.graphics.lineTo(tailX, tailY);
      this.graphics.stroke({ color, alpha: alpha * 0.38, width: Math.max(0.7, sizeScale) });
      this.graphics.beginPath();
      this.graphics.arc(x, y, (0.9 + hash01(index, 191) * 1.3) * sizeScale, 0, Math.PI * 2);
      this.graphics.fill({ color: 0xffffff, alpha: alpha * 0.9 });
    }
  }

  public render(options: PreviewRenderOptions, time: number, isPlaying = true) {
    const safeTime = Number.isFinite(time) ? time : 0;
    if (this.lastAmbientTime === null) this.lastAmbientTime = safeTime;
    if (!isAmbientEnabled(options)) {
      this.graphics.clear();
      if (isPlaying) this.lastAmbientTime = safeTime;
      return;
    }

    const mode = resolveAmbientMode(options);
    if (mode === 'sparkles' || mode === 'comets') {
      this.graphics.clear();
      if (mode === 'sparkles') this.renderSparkles(options, safeTime);
      else this.renderComets(options, safeTime);
      if (isPlaying) this.lastAmbientTime = safeTime;
      return;
    }

    const direction: AmbientDirection = options.ambientDirection === 'right_left' ? 'right_left' : 'top_down';
    const amount = Math.max(0, Math.min(500, Math.round(options.ambientParticleAmount ?? 120)));
    this.graphics.clear();
    if (amount <= 0) {
      if (isPlaying) this.lastAmbientTime = safeTime;
      return;
    }

    while (this.particles.length < amount) {
      const p: AmbientParticle = {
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
      this.resetParticle(options, p, this.particles.length, true, direction);
      this.particles.push(p);
    }
    if (this.particles.length > amount) {
      this.particles.length = amount;
    }

    const dtRaw = safeTime - this.lastAmbientTime;
    const dt = isPlaying ? Math.max(1 / 240, Math.min(1 / 20, Number.isFinite(dtRaw) ? dtRaw : 1 / 60)) : 0;
    if (isPlaying) this.lastAmbientTime = safeTime;

    const baseSize = Math.max(0.5, Math.min(3, options.ambientParticleSize ?? 1.5));
    const driftSpeed = Math.max(0, Math.min(2, options.ambientDriftSpeed ?? 0.6));
    const maxOpacity = Math.max(0, Math.min(1, options.ambientOpacity ?? 0.5));
    const width = Math.max(1, options.width);
    const height = Math.max(1, options.height);

    for (let index = 0; index < this.particles.length; index++) {
      const p = this.particles[index];
      p.age += dt;
      if (direction === 'right_left') {
        p.x -= (12 + 42 * p.speedMul) * driftSpeed * dt;
        p.y += Math.sin(safeTime * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
        if (p.y < -8) p.y = height + 8;
        if (p.y > height + 8) p.y = -8;
        if (p.x < -8 || p.age >= p.life) {
          this.resetParticle(options, p, index, false, direction);
        }
      } else {
        p.y += (12 + 42 * p.speedMul) * driftSpeed * dt;
        p.x += Math.sin(safeTime * p.swayFreq + p.swayPhase) * p.swayAmp * dt;
        if (p.x < -8) p.x = width + 8;
        if (p.x > width + 8) p.x = -8;
        if (p.y > height + 8 || p.age >= p.life) {
          this.resetParticle(options, p, index, false, direction);
        }
      }

      const t = direction === 'right_left'
        ? Math.max(0, Math.min(1, (p.x - (-20)) / (width + 120)))
        : Math.max(0, Math.min(1, (p.y - (-20)) / (height + 120)));

      const envelope = Math.pow(Math.sin(Math.PI * (1 - t)), 1.2);
      const alpha = maxOpacity * envelope;
      if (alpha <= 0.002) continue;
      const r = Math.max(0.5, Math.min(4, baseSize * p.sizeMul));
      this.graphics.beginPath();
      this.graphics.arc(p.x, p.y, r, 0, Math.PI * 2);
      this.graphics.fill({ color: options.ambientParticleColor ?? 0xffffff, alpha });
    }
  }

  public destroy() {
    this.particles = [];
    this.lastAmbientTime = null;
  }
}
