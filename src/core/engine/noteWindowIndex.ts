import { SCROLL_PIXELS_PER_SECOND } from './renderMath';

type TimedNote = {
  time: number;
  duration: number;
};

export type NoteWindowIndex<T extends TimedNote> = {
  notes: T[];
  startTimes: number[];
  prefixMaxEnd: number[];
};

const lowerBound = (arr: number[], target: number) => {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};

const upperBound = (arr: number[], target: number) => {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};

const ensureSortedNotes = <T extends TimedNote>(notes: T[]): T[] => {
  for (let i = 1; i < notes.length; i++) {
    if (notes[i].time < notes[i - 1].time) {
      return [...notes].sort((a, b) => a.time - b.time);
    }
  }
  return notes;
};

export const buildNoteIndex = <T extends TimedNote>(rawNotes: T[]): NoteWindowIndex<T> => {
  const notes = ensureSortedNotes(rawNotes);
  const startTimes = new Array<number>(notes.length);
  const prefixMaxEnd = new Array<number>(notes.length);
  let maxEnd = -Infinity;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    const safeTime = Number.isFinite(n.time) ? n.time : 0;
    const safeDuration = Number.isFinite(n.duration) ? Math.max(0, n.duration) : 0;
    startTimes[i] = safeTime;
    const end = safeTime + safeDuration;
    if (end > maxEnd) maxEnd = end;
    prefixMaxEnd[i] = maxEnd;
  }
  return { notes, startTimes, prefixMaxEnd };
};

export const getActiveRange = <T extends TimedNote>(
  index: NoteWindowIndex<T>,
  time: number,
) => {
  const { notes, startTimes, prefixMaxEnd } = index;
  if (notes.length === 0 || !Number.isFinite(time)) return { start: 0, end: 0 };
  const start = lowerBound(prefixMaxEnd, time);
  const end = upperBound(startTimes, time);
  return { start, end: Math.max(start, end) };
};

// Even at max perspectiveAmount (1.0 => internal 2.0), scrollScale has a lower bound of 1 - 2 * 0.45 = 0.1
const MIN_PERSPECTIVE_SCROLL_SCALE = 0.1;

export const getVisibleRange = <T extends TimedNote>(
  index: NoteWindowIndex<T>,
  time: number,
  windowSec: number,
  scrollSpeed: number,
  width: number,
  paddingSec = 0.4,
  noteReactionPosition = 0.5,
) => {
  const { notes, startTimes, prefixMaxEnd } = index;
  if (notes.length === 0 || !Number.isFinite(time)) return { start: 0, end: 0 };

  const safeScroll = Number.isFinite(scrollSpeed) ? Math.max(0.001, scrollSpeed) : 1;
  const safeWidth = Number.isFinite(width) ? Math.max(1, width) : 1280;
  const safeReaction = Number.isFinite(noteReactionPosition)
    ? Math.max(0, Math.min(1, noteReactionPosition))
    : 0.5;
  const safePadding = Number.isFinite(paddingSec) ? Math.max(0, paddingSec) : 0.4;

  // Compute left/right edge lead/trail durations independently using the slowest far-depth track speed under perspective
  const minTrackPixelsPerSec = Math.max(0.1, SCROLL_PIXELS_PER_SECOND * safeScroll * MIN_PERSPECTIVE_SCROLL_SCALE);
  const halfFallback = Number.isFinite(windowSec) ? Math.max(0, windowSec) * 0.5 : 0;
  const leftSpanSec = Math.max(halfFallback, (safeWidth * safeReaction) / minTrackPixelsPerSec + 1);
  const rightSpanSec = Math.max(halfFallback, (safeWidth * (1 - safeReaction)) / minTrackPixelsPerSec + 1);

  const minTime = time - leftSpanSec - safePadding;
  const maxTime = time + rightSpanSec + safePadding;

  // Because prefixMaxEnd is monotonically non-decreasing, the earliest long note extending past minTime can be found in O(log N)
  const start = lowerBound(prefixMaxEnd, minTime);
  const end = upperBound(startTimes, maxTime);
  return { start, end: Math.max(start, end) };
};
