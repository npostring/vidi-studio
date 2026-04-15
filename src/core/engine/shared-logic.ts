export interface PathContext {
  moveTo(x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  closePath(): void;
}

export function lightenColor(color: number, amount = 110): number {
  const r = Math.min(255, ((color >> 16) & 0xff) + amount);
  const g = Math.min(255, ((color >> 8) & 0xff) + amount);
  const b = Math.min(255, (color & 0xff) + amount);
  return (r << 16) | (g << 8) | b;
}

export function mixColor(colorA: number, colorB: number, t: number): number {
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

export function drawHeartPath(ctx: PathContext, cx: number, cy: number, size: number) {
  const x = cx - size / 2;
  const y = cy - size / 2;
  ctx.moveTo(cx, y + size * 0.86);
  ctx.bezierCurveTo(
    x + size * 0.08, y + size * 0.58,
    x + size * 0.02, y + size * 0.33,
    x + size * 0.22, y + size * 0.22,
  );
  ctx.bezierCurveTo(
    x + size * 0.38, y + size * 0.12,
    x + size * 0.5, y + size * 0.24,
    cx, y + size * 0.36,
  );
  ctx.bezierCurveTo(
    x + size * 0.5, y + size * 0.24,
    x + size * 0.62, y + size * 0.12,
    x + size * 0.78, y + size * 0.22,
  );
  ctx.bezierCurveTo(
    x + size * 0.98, y + size * 0.33,
    x + size * 0.92, y + size * 0.58,
    cx, y + size * 0.86,
  );
  ctx.closePath();
}

export function getInterpolated(events: { time: number; value: number }[] | undefined, t: number): number {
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
}

export interface AutomationEvent {
  time: number;
  value: number;
}

export function getTrackAutomation(
  source: Map<number, AutomationEvent[]> | Record<number, AutomationEvent[]> | undefined,
  trackId: number,
): AutomationEvent[] | undefined {
  if (!source) return undefined;
  if (source instanceof Map) return source.get(trackId);
  return (source as Record<number, AutomationEvent[]>)[trackId];
}
