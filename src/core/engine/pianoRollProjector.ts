import { DEFAULT_TRACK_COLORS } from './colorConstants';
import { hashSeed } from './deterministicRng';
import { buildNoteTriggerKey } from './noteEventKeys';
import { NOTE_RELEASE_TIME, NoteModulationState } from './noteModulationState';
import {
  computeGlowAlpha,
  computeMarkerHorizontalScale,
  computeMarkerVerticalScale,
  computeSinkAmount,
  computeStretchScale,
} from './noteRenderMath';
import { buildNoteIndex, getVisibleRange, type NoteWindowIndex } from './noteWindowIndex';
import { SCROLL_PIXELS_PER_SECOND } from './renderMath';
import type { MidiRenderData, PreviewRenderOptions } from './renderOptions';
import type { RippleEffectRenderer } from './rippleEffectRenderer';
import { lightenColor, mixColor } from './shared-logic';

export type NoteRect = {
  noteX: number;
  noteY: number;
  noteW: number;
  noteH: number;
  alpha: number;
  brushSeed: number;
};

export type MarkerInfo = {
  cy: number;
  dt: number;
  duration: number;
};

export type PianoRollProjection = {
  sortedTracks: readonly number[];
  inactiveByTrack: ReadonlyMap<number, readonly NoteRect[]>;
  activeByTrack: ReadonlyMap<number, readonly NoteRect[]>;
  markersByTrack: ReadonlyMap<number, readonly MarkerInfo[]>;
  reactionX: number;
  markerBaseNoteH: number;
  horizontalMarkerScale: number;
  verticalMarkerScale: number;
  sizeScaleForTrack: (track: number) => number;
};

const SINK_AMOUNT = 12;
const DEPTH_FALLOFF = 0.25;
// Clip extremely long off-screen notes with corner-radius margin to prevent vertex explosion
const HORIZONTAL_CLIP_MARGIN = 64;

export const resolveDefaultTrackColor = (track: number): number => {
  const len = DEFAULT_TRACK_COLORS.length;
  const idx = ((Math.trunc(track) % len) + len) % len;
  return DEFAULT_TRACK_COLORS[idx] ?? 0xffffff;
};

export class PianoRollProjector {
  private noteWindowIndex: NoteWindowIndex<MidiRenderData['notes'][number]> | null = null;
  private noteWindowSource: MidiRenderData | null = null;
  private noteWindowLength = -1;
  private modulationState = new NoteModulationState();
  private inactiveByTrack = new Map<number, NoteRect[]>();
  private activeByTrack = new Map<number, NoteRect[]>();
  private markersByTrack = new Map<number, MarkerInfo[]>();
  private trackPresence = new Set<number>();
  private sortedTracksScratch: number[] = [];

  public ensureNoteIndex(midiData: MidiRenderData | null | undefined) {
    if (!midiData) return null;
    if (
      this.noteWindowSource !== midiData
      || !this.noteWindowIndex
      || this.noteWindowLength !== midiData.notes.length
    ) {
      this.noteWindowSource = midiData;
      this.noteWindowLength = midiData.notes.length;
      this.noteWindowIndex = buildNoteIndex(midiData.notes);
    }
    return this.noteWindowIndex;
  }

  public clearModulationState() {
    this.modulationState.clear();
  }

  private resetBuckets() {
    this.inactiveByTrack.forEach(v => { v.length = 0; });
    this.activeByTrack.forEach(v => { v.length = 0; });
    this.markersByTrack.forEach(v => { v.length = 0; });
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

  public project(
    options: PreviewRenderOptions,
    time: number,
    midiData: MidiRenderData,
    rippleRenderer: RippleEffectRenderer,
    prevTime: number | null,
    allowTriggerByTime: boolean,
    onCameraTrigger: (track: number, seed: number) => void,
  ): PianoRollProjection {
    const width = Math.max(1, options.width);
    const height = Math.max(1, options.height);
    const reactionRatio = Number.isFinite(options.noteReactionPosition)
      ? Math.max(0, Math.min(1, options.noteReactionPosition ?? 0.5))
      : 0.5;
    const reactionX = width * reactionRatio;
    const safeScrollSpeed = Number.isFinite(options.scrollSpeed) ? Math.max(0.001, options.scrollSpeed) : 1;
    const scrollStep = SCROLL_PIXELS_PER_SECOND * safeScrollSpeed;
    const horizontalMarkerScale = computeMarkerHorizontalScale(safeScrollSpeed);
    const pMin = options.pitchMin ?? midiData.pitchMin ?? 0;
    const pMax = options.pitchMax ?? midiData.pitchMax ?? 127;
    const pitchRange = Math.max(1, pMax - pMin + 1);
    const verticalMarkerScale = computeMarkerVerticalScale(pitchRange);
    const semitone = height / pitchRange;
    const noteThickness = Math.max(0.25, Math.min(3, options.noteThickness ?? 1));
    const baseNoteHeight = (options.noteHeight ?? 10) * (24 / pitchRange) * noteThickness;
    const markerBaseNoteH = (options.noteHeight ?? 10) * (24 / 83) * noteThickness;
    const wavePhase = Math.sin(time * 12 * Math.PI);

    this.resetBuckets();
    this.modulationState.pruneExpired(time);

    const mutedTracks = options.mutedTracks;
    const trackOrderMap = options.trackOrder;
    const perspective = Math.max(0, Math.min(1, options.perspectiveAmount ?? 0.5)) * 2;
    const orderOf = (track: number) => Math.max(0, trackOrderMap?.[track] ?? track);
    const decay = (orderIdx: number) => 1 - Math.exp(-Math.max(0, orderIdx) * DEPTH_FALLOFF);
    const sizeScaleFor = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.28;
    const scrollScaleFor = (orderIdx: number) => 1 - perspective * decay(orderIdx) * 0.45;
    const centerY = height / 2;

    const rippleStyle = options.noteRippleStyle ?? 'ring';
    const noteAnimationStyle = options.noteAnimationStyle ?? 'sink';
    const animationAmount = Math.max(0, Math.min(2, options.noteAnimationAmount ?? 1));
    const vibratoDepth = Math.max(0, Math.min(2, options.vibratoDepth ?? 1));
    const pitchBendDepth = Math.max(0, Math.min(2, options.pitchBendDepth ?? 1));

    const index = this.ensureNoteIndex(midiData)!;
    const indexedNotes = index.notes;
    const noteWindowSec = width / Math.max(0.01, scrollStep * 0.1) + 2;
    const visibleRange = getVisibleRange(index, time, noteWindowSec, safeScrollSpeed, width, 0.8, reactionRatio);
    const clipMinX = -HORIZONTAL_CLIP_MARGIN;
    const clipMaxX = width + HORIZONTAL_CLIP_MARGIN;

    for (let noteIdx = visibleRange.start; noteIdx < visibleRange.end; noteIdx++) {
      const note = indexedNotes[noteIdx];
      if (!Number.isFinite(note.time) || !Number.isFinite(note.duration) || !Number.isFinite(note.pitch)) continue;
      const track = Number.isFinite(note.track) ? Math.trunc(note.track) : 0;
      if (mutedTracks?.[track]) continue;

      const orderIdx = orderOf(track);
      const trackScroll = scrollStep * scrollScaleFor(orderIdx);
      const baseNoteX = reactionX + (note.time - time) * trackScroll;
      const baseNoteW = Math.max(4, note.duration * trackScroll);
      if (!Number.isFinite(baseNoteX) || !Number.isFinite(baseNoteW)) continue;
      if (baseNoteX + baseNoteW <= 0 || baseNoteX >= width) continue;

      const clippedX = Math.max(clipMinX, baseNoteX);
      const clippedW = Math.min(clipMaxX, baseNoteX + baseNoteW) - clippedX;
      if (clippedW <= 0) continue;

      const baseTrackColor = options.trackColors?.[track] ?? resolveDefaultTrackColor(track);
      const triggerColor = mixColor(lightenColor(baseTrackColor, 152), 0xffffff, 0.52);

      const sizeScale = sizeScaleFor(orderIdx);
      const noteH = baseNoteHeight * sizeScale;
      const baseYCenter = (pMax - note.pitch) * semitone;
      const dt = time - note.time;
      const isActive = dt >= 0 && dt < note.duration;
      const isJustReleased = !isActive && dt >= note.duration && dt - note.duration < NOTE_RELEASE_TIME;
      const noteEndTime = note.time + note.duration;
      const modulationKey = buildNoteTriggerKey({ noteIdx, track, time: note.time, pitch: note.pitch });
      const brushSeed = hashSeed(track, noteIdx, note.time, note.pitch);
      const automationTime = Math.max(note.time, Math.min(noteEndTime - 0.0001, time));

      let sinkOffset = 0;
      let stretchHeightScale = 1;
      if (isActive || isJustReleased) {
        if (noteAnimationStyle === 'stretch') {
          stretchHeightScale = computeStretchScale(dt, animationAmount);
        } else if (isActive || noteAnimationStyle === 'sink') {
          sinkOffset = SINK_AMOUNT * animationAmount * computeSinkAmount(dt, note.duration);
        }
      }

      const modulationOffset = this.modulationState.computeOffset({
        midiData,
        track,
        modulationKey,
        automationTime,
        noteEndTime,
        dt,
        noteDuration: note.duration,
        isActive,
        isJustReleased,
        wavePhase,
        vibratoDepth,
        pitchBendDepth,
        semitone,
      });

      const rawYCenter = baseYCenter + modulationOffset + sinkOffset;
      const stretchedNoteH = noteH * stretchHeightScale;
      const compressedMid = centerY + (rawYCenter - centerY) * sizeScale;
      const noteY = compressedMid - stretchedNoteH / 2;

      if (allowTriggerByTime && rippleRenderer.tryTriggerNote(prevTime, time, note.time, modulationKey)) {
        onCameraTrigger(track, brushSeed);
        rippleRenderer.enqueue({
          style: rippleStyle,
          x: reactionX,
          y: compressedMid,
          color: triggerColor,
          sizeScale,
          noteH,
          time,
          track,
          noteIdx,
          noteTime: note.time,
          pitch: note.pitch,
        });
      }

      const glowAlpha = computeGlowAlpha(dt, note.duration);
      if (isActive) {
        this.bucket(this.activeByTrack, track).push({ noteX: clippedX, noteY, noteW: clippedW, noteH: stretchedNoteH, alpha: glowAlpha, brushSeed });
        this.bucket(this.markersByTrack, track).push({ cy: compressedMid, dt, duration: note.duration });
        this.trackPresence.add(track);
      } else if (isJustReleased) {
        this.bucket(this.markersByTrack, track).push({ cy: compressedMid, dt, duration: note.duration });
        this.bucket(this.inactiveByTrack, track).push({ noteX: clippedX, noteY, noteW: clippedW, noteH: stretchedNoteH, alpha: 1, brushSeed });
        this.trackPresence.add(track);
        if (glowAlpha > 0.01) {
          this.bucket(this.activeByTrack, track).push({ noteX: clippedX, noteY, noteW: clippedW, noteH: stretchedNoteH, alpha: glowAlpha, brushSeed });
        }
      } else {
        this.bucket(this.inactiveByTrack, track).push({ noteX: clippedX, noteY, noteW: clippedW, noteH: stretchedNoteH, alpha: 1, brushSeed });
        this.trackPresence.add(track);
      }
    }

    this.trackPresence.forEach(t => this.sortedTracksScratch.push(t));
    this.sortedTracksScratch.sort((a, b) => orderOf(b) - orderOf(a));

    return {
      sortedTracks: this.sortedTracksScratch,
      inactiveByTrack: this.inactiveByTrack,
      activeByTrack: this.activeByTrack,
      markersByTrack: this.markersByTrack,
      reactionX,
      markerBaseNoteH,
      horizontalMarkerScale,
      verticalMarkerScale,
      sizeScaleForTrack: (track: number) => sizeScaleFor(orderOf(track)),
    };
  }

  public destroy() {
    this.modulationState.clear();
    this.noteWindowIndex = null;
    this.noteWindowSource = null;
    this.noteWindowLength = -1;
    this.inactiveByTrack.clear();
    this.activeByTrack.clear();
    this.markersByTrack.clear();
    this.trackPresence.clear();
    this.sortedTracksScratch.length = 0;
  }
}
