type TimedNote = {
  time: number;
  duration: number;
};

export type NoteWindowIndex<T extends TimedNote> = {
  notes: T[];
  startTimes: number[];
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

export const buildNoteIndex = <T extends TimedNote>(notes: T[]): NoteWindowIndex<T> => ({
  notes,
  startTimes: notes.map((n) => n.time),
});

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
  const { notes, startTimes } = index;
  if (notes.length === 0) return { start: 0, end: 0 };

  let start = lowerBound(startTimes, minTime);
  while (start > 0) {
    const prev = notes[start - 1];
    if ((prev.time + prev.duration) < minTime) break;
    start -= 1;
  }

  let end = lowerBound(startTimes, maxTime);
  while (end < notes.length && notes[end].time <= maxTime) end += 1;
  return { start, end };
};

