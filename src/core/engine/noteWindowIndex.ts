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

export const buildNoteIndex = <T extends TimedNote>(notes: T[]): NoteWindowIndex<T> => {
  const startTimes = new Array<number>(notes.length);
  const prefixMaxEnd = new Array<number>(notes.length);
  let maxEnd = -Infinity;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    startTimes[i] = n.time;
    const end = n.time + n.duration;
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
  if (notes.length === 0) return { start: 0, end: 0 };
  const start = lowerBound(prefixMaxEnd, time);
  const end = upperBound(startTimes, time);
  return { start, end: Math.max(start, end) };
};

export const getVisibleRange = <T extends TimedNote>(
  index: NoteWindowIndex<T>,
  time: number,
  windowSec: number,
  scrollSpeed: number,
  width: number,
  paddingSec = 0.4
) => {
  const safeScroll = Math.max(0.001, scrollSpeed);
  const conservativeWindow = Math.max(windowSec, (width / Math.max(0.1, 270 * safeScroll * 0.08)) + 4);
  const half = conservativeWindow / 2;
  const minTime = time - half - paddingSec;
  const maxTime = time + half + paddingSec;
  const { notes, startTimes, prefixMaxEnd } = index;
  if (notes.length === 0) return { start: 0, end: 0 };

  // Because prefixMaxEnd is monotonically non-decreasing, the earliest long note extending past minTime can be found in O(log N)
  const start = lowerBound(prefixMaxEnd, minTime);
  const end = upperBound(startTimes, maxTime);
  return { start, end: Math.max(start, end) };
};

