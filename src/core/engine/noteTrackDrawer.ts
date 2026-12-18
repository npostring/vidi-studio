import * as PIXI from 'pixi.js';
import { DEFAULT_MARKER_EMOJI } from '../config/defaults';
import {
  computeMarkerState,
  getBrushStrokePath,
  getBrushStrokeSegments,
  getBrushStrokeVariant,
} from './noteRenderMath';
import { resolveDefaultTrackColor, type NoteRect, type PianoRollProjection } from './pianoRollProjector';
import { resolveTrackLineStyle, resolveTrackMarkerShape } from './renderMath';
import type { MidiRenderData, PreviewRenderOptions } from './renderOptions';
import { drawHeartPath, lightenColor, mixColor } from './shared-logic';

type BrushGeometry = {
  points: ReturnType<typeof getBrushStrokePath>;
  segments: ReturnType<typeof getBrushStrokeSegments>;
};

const MARKER_PAD = 8;
const MARKER_SIZE_MULTIPLIER = 1.3;
const MAX_IDLE_EMOJI_SPRITES = 32;

export class NoteTrackDrawer {
  public readonly notesLayer = new PIXI.Container();
  public readonly markerEmojiLayer = new PIXI.Container();
  private trackGraphics = new Map<number, PIXI.Graphics>();
  private markerEmojiPool: PIXI.Text[] = [];
  private brushGeometryCache = new Map<string, BrushGeometry>();
  private lastMidiSource: MidiRenderData | null = null;

  public clearFrame(midiSource?: MidiRenderData | null) {
    if (midiSource !== undefined && midiSource !== this.lastMidiSource) {
      this.lastMidiSource = midiSource ?? null;
      this.prunePoolsForNewMidi(midiSource);
    }
    this.trackGraphics.forEach(g => {
      g.clear();
      g.visible = false;
    });
    this.hideUnusedMarkerEmojis(0);
  }

  private prunePoolsForNewMidi(midiSource: MidiRenderData | null | undefined) {
    const activeTrackIds = new Set<number>();
    if (midiSource) {
      for (const note of midiSource.notes) {
        if (Number.isFinite(note.track)) activeTrackIds.add(Math.trunc(note.track));
      }
    }
    for (const [trackId, graphics] of this.trackGraphics.entries()) {
      if (!activeTrackIds.has(trackId)) {
        this.notesLayer.removeChild(graphics);
        graphics.destroy({ context: true });
        this.trackGraphics.delete(trackId);
      }
    }
    while (this.markerEmojiPool.length > MAX_IDLE_EMOJI_SPRITES) {
      const sprite = this.markerEmojiPool.pop();
      if (sprite) {
        this.markerEmojiLayer.removeChild(sprite);
        sprite.destroy({ style: true });
      }
    }
    this.brushGeometryCache.clear();
  }

  private getTrackGraphics(track: number): PIXI.Graphics {
    let g = this.trackGraphics.get(track);
    if (!g) {
      g = new PIXI.Graphics();
      this.trackGraphics.set(track, g);
      this.notesLayer.addChild(g);
    }
    return g;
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
    this.markerEmojiLayer.addChild(sprite);
    return sprite;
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

  public draw(options: PreviewRenderOptions, time: number, projection: PianoRollProjection) {
    const brushVariant = getBrushStrokeVariant(time);
    let markerEmojiIndex = 0;
    const {
      sortedTracks,
      inactiveByTrack,
      activeByTrack,
      markersByTrack,
      reactionX,
      markerBaseNoteH,
      horizontalMarkerScale,
      verticalMarkerScale,
      sizeScaleForTrack,
    } = projection;

    for (const track of sortedTracks) {
      const g = this.getTrackGraphics(track);
      g.visible = true;
      g.filters = null;
      const baseColor = options.trackColors?.[track] ?? resolveDefaultTrackColor(track);
      const brightColor = lightenColor(baseColor);
      const lineStyle = resolveTrackLineStyle(options, track);
      const roundnessFactor = lineStyle === 'brush' ? 0 : Math.max(0, Math.min(1, options.noteRoundness ?? 0));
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
          const baseStart = color === brightColor ? brightGradientStart : gradientStart;
          const baseEnd = color === brightColor ? brightGradientEnd : gradientEnd;
          const tinyGradientRoundedCutoff = Math.max(14, note.noteH * 2.4);
          if (roundnessFactor > 0 && note.noteW <= tinyGradientRoundedCutoff) {
            drawSegment(note.noteX, note.noteW, mixColor(baseStart, baseEnd, 0.5), true);
            return;
          }
          const maxR = Math.min(note.noteH / 2, note.noteW / 2) * roundnessFactor;
          if (maxR <= 0.001 || note.noteW <= maxR * 2 + 2) {
            const segments = Math.max(10, Math.min(140, Math.round(note.noteW / 5.5)));
            const segmentW = note.noteW / segments;
            const overlap = Math.max(0.35, Math.min(0.8, segmentW * 0.22));
            for (let i = 0; i < segments; i++) {
              const segStart = note.noteX + i * segmentW;
              const segEnd = i === segments - 1 ? note.noteX + note.noteW : segStart + segmentW;
              const center = (segStart + segEnd) * 0.5;
              const t = Math.max(0, Math.min(1, (center - note.noteX) / note.noteW));
              const x = i === 0 ? segStart : segStart - overlap * 0.5;
              const w = i === segments - 1 ? segEnd - x : segEnd - x + overlap;
              drawSegment(x, w, mixColor(baseStart, baseEnd, t), maxR > 0.001);
            }
          } else {
            const capW = maxR * 2;
            drawSegment(note.noteX, capW, baseStart, true);
            drawSegment(note.noteX + note.noteW - capW, capW, baseEnd, true);
            const midStart = note.noteX + maxR;
            const midEnd = note.noteX + note.noteW - maxR;
            const midW = Math.max(0, midEnd - midStart);
            if (midW > 0.001) {
              const segments = Math.max(8, Math.min(128, Math.round(midW / 5.5)));
              const segmentW = midW / segments;
              const overlap = Math.max(0.3, Math.min(0.7, segmentW * 0.2));
              for (let i = 0; i < segments; i++) {
                const segStart = midStart + i * segmentW;
                const segEnd = i === segments - 1 ? midEnd : segStart + segmentW;
                const center = (segStart + segEnd) * 0.5;
                const t = Math.max(0, Math.min(1, (center - note.noteX) / note.noteW));
                const x = i === 0 ? segStart : segStart - overlap * 0.5;
                const w = i === segments - 1 ? segEnd - x : segEnd - x + overlap;
                drawSegment(x, w, mixColor(baseStart, baseEnd, t), false);
              }
            }
          }
        } else {
          drawSegment(note.noteX, note.noteW, color);
        }
      };

      const inactive = inactiveByTrack.get(track);
      if (inactive?.length) {
        for (const note of inactive) drawNote(note, baseColor);
      }

      const active = activeByTrack.get(track);
      if (active?.length) {
        for (const note of active) drawNote(note, brightColor);
      }

      const markers = markersByTrack.get(track);
      if (markers?.length) {
        const markerColor = mixColor(baseColor, brightColor, 0.35);
        const shape = resolveTrackMarkerShape(options, track);
        if (shape === 'none') continue;
        const markerEmoji = (options.markerEmoji ?? DEFAULT_MARKER_EMOJI).trim() || DEFAULT_MARKER_EMOJI;
        const trackSize = sizeScaleForTrack(track);
        const markerBaseSize = markerBaseNoteH + MARKER_PAD * 2;
        for (const { cy, dt: mDt, duration: mDur } of markers) {
          const markerState = computeMarkerState(mDt, mDur);
          if (!markerState.visible) continue;
          const sz = markerBaseSize * trackSize * markerState.scale * MARKER_SIZE_MULTIPLIER * horizontalMarkerScale * verticalMarkerScale;
          if (shape === 'emoji') {
            const emojiSprite = this.getMarkerEmojiSprite(markerEmojiIndex++);
            if (emojiSprite.text !== markerEmoji) emojiSprite.text = markerEmoji;
            // Keep fontSize fixed (64) and resize via scale to avoid re-rasterizing text textures every frame
            const emojiSize = Math.max(10, sz * 1.37);
            emojiSprite.alpha = markerState.alpha;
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
          g.fill({ color: markerColor, alpha: markerState.alpha });
        }
      }
    }

    this.hideUnusedMarkerEmojis(markerEmojiIndex);

    sortedTracks.forEach((track, idx) => {
      const g = this.trackGraphics.get(track);
      if (!g) return;
      if (this.notesLayer.getChildIndex(g) !== idx) {
        this.notesLayer.setChildIndex(g, idx);
      }
    });
  }

  public destroy() {
    this.trackGraphics.clear();
    this.markerEmojiPool = [];
    this.brushGeometryCache.clear();
    this.lastMidiSource = null;
  }
}
