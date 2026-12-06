type ChordNote = {
  time: number;
  duration: number;
  pitch: number;
  track: number;
};

type ChordPattern = {
  suffix: string;
  intervals: number[];
};

type ChordMatch = {
  root: number;
  pattern: ChordPattern;
};

export type DetectedChord = {
  name: string;
  components: string;
  isChord: boolean;
};

export const NO_CHORD_LABEL = 'N.C.';

// MuseScore's standard spelling uses flats for the common flat pitch classes.
const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const CHORD_PATTERNS: ChordPattern[] = [
  { suffix: 'maj13', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { suffix: '13', intervals: [0, 2, 4, 5, 7, 9, 10] },
  { suffix: 'm13', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { suffix: 'maj11', intervals: [0, 2, 4, 5, 7, 11] },
  { suffix: '11', intervals: [0, 2, 4, 5, 7, 10] },
  { suffix: 'm11', intervals: [0, 2, 3, 5, 7, 10] },
  { suffix: '9(♯11)', intervals: [0, 2, 4, 6, 7, 10] },
  { suffix: 'maj9', intervals: [0, 2, 4, 7, 11] },
  { suffix: 'm9', intervals: [0, 2, 3, 7, 10] },
  { suffix: '9', intervals: [0, 2, 4, 7, 10] },
  { suffix: '7(♯9)', intervals: [0, 3, 4, 7, 10] },
  { suffix: '7(♭9)', intervals: [0, 1, 4, 7, 10] },
  { suffix: '7(♯11)', intervals: [0, 4, 6, 7, 10] },
  { suffix: '7♭5', intervals: [0, 4, 6, 10] },
  { suffix: '7(no3)', intervals: [0, 7, 10] },
  { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { suffix: 'm(maj7)', intervals: [0, 3, 7, 11] },
  { suffix: 'm7', intervals: [0, 3, 7, 10] },
  { suffix: 'm7♭5', intervals: [0, 3, 6, 10] },
  { suffix: '7sus4', intervals: [0, 5, 7, 10] },
  { suffix: '7', intervals: [0, 4, 7, 10] },
  { suffix: '6', intervals: [0, 4, 7, 9] },
  { suffix: 'm6', intervals: [0, 3, 7, 9] },
  { suffix: 'add9', intervals: [0, 2, 4, 7] },
  { suffix: 'm(add9)', intervals: [0, 2, 3, 7] },
  { suffix: 'aug', intervals: [0, 4, 8] },
  { suffix: 'dim7', intervals: [0, 3, 6, 9] },
  { suffix: 'sus2', intervals: [0, 2, 7] },
  { suffix: '', intervals: [0, 4, 7] },
  { suffix: 'm', intervals: [0, 3, 7] },
  { suffix: 'dim', intervals: [0, 3, 6] },
  { suffix: 'sus4', intervals: [0, 5, 7] },
];

const pitchClass = (pitch: number) => ((pitch % 12) + 12) % 12;
const NATURAL_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11];
const NOTE_LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const DEGREE_BY_INTERVAL: Record<number, number> = {
  0: 0,
  1: 1,
  2: 1,
  3: 2,
  4: 2,
  5: 3,
  6: 4,
  7: 4,
  8: 4,
  9: 5,
  10: 6,
  11: 6,
};

const sortedIntervals = (pitchClasses: number[], root: number) => (
  pitchClasses.map(pitch => (pitch - root + 12) % 12).sort((a, b) => a - b)
);

const matches = (actual: number[], expected: number[]) => (
  actual.length === expected.length && actual.every((interval, index) => interval === expected[index])
);

const findChordMatch = (pitchClasses: number[], roots: number[]): ChordMatch | undefined => {
  for (const root of roots) {
    for (const pattern of CHORD_PATTERNS) {
      if (matches(sortedIntervals(pitchClasses, root), pattern.intervals)) {
        return { root, pattern };
      }
    }
  }
  return undefined;
};

const getRootLetterIndex = (root: number) => NOTE_LETTERS.indexOf(NOTE_NAMES[root][0]);

const formatChordPitch = (root: number, target: number, diminishedSeventh = false) => {
  const interval = (target - root + 12) % 12;
  if (interval === 0) return NOTE_NAMES[root];

  const rootLetterIndex = getRootLetterIndex(root);
  const degree = diminishedSeventh && interval === 9 ? 6 : DEGREE_BY_INTERVAL[interval];
  const letterIndex = (rootLetterIndex + degree) % NOTE_LETTERS.length;
  const naturalPitch = NATURAL_PITCH_CLASSES[letterIndex];
  const delta = ((((target - naturalPitch + 6) % 12) + 12) % 12) - 6;
  const accidental = delta === 2 ? '𝄪'
    : delta === 1 ? '♯'
      : delta === -1 ? '♭'
        : delta === -2 ? '𝄫' : '';
  return `${NOTE_LETTERS[letterIndex]}${accidental}`;
};

// ponytail: N.C. has no root or key context; use the canonical pitch-class spelling until key metadata exists.
const formatComponents = (active: ChordNote[], root?: number, suffix?: string) => (
  [...new Set(active.map(note => pitchClass(note.pitch)))]
    .map(pitch => root === undefined
      ? NOTE_NAMES[pitch]
      : formatChordPitch(root, pitch, suffix === 'dim7'))
    .join(',')
);

const formatChordName = (root: number, suffix: string, bass: number) => (
  `${NOTE_NAMES[root]}${suffix}${bass === root ? '' : `/${formatChordPitch(root, bass, suffix === 'dim7')}`}`
);

export const detectChordAtTime = (
  notes: ChordNote[],
  time: number,
  includeTrack?: (track: number) => boolean,
  rangeStart = 0,
  rangeEnd = notes.length,
): DetectedChord | null => {
  const active: ChordNote[] = [];
  const start = Math.max(0, rangeStart);
  const end = Math.min(notes.length, rangeEnd);
  for (let i = start; i < end; i++) {
    const note = notes[i];
    if (
      note.time <= time
      && time < note.time + note.duration
      && (includeTrack?.(note.track) ?? true)
    ) {
      active.push(note);
    }
  }
  active.sort((a, b) => a.pitch - b.pitch);
  if (active.length === 0) return null;

  const pitchClasses = [...new Set(active.map(note => pitchClass(note.pitch)))];
  if (pitchClasses.length === 1) {
    return { name: NO_CHORD_LABEL, components: formatComponents(active), isChord: false };
  }

  const roots = [...new Set(active.map(note => pitchClass(note.pitch)))];
  if (pitchClasses.length === 2) {
    for (const root of roots) {
      if (matches(sortedIntervals(pitchClasses, root), [0, 7])) {
        return {
          name: formatChordName(root, '5', pitchClass(active[0].pitch)),
          components: formatComponents(active, root),
          isChord: true,
        };
      }
    }
  }

  const match = findChordMatch(pitchClasses, roots);
  if (match) {
    return {
      name: formatChordName(match.root, match.pattern.suffix, pitchClass(active[0].pitch)),
      components: formatComponents(active, match.root, match.pattern.suffix),
      isChord: true,
    };
  }

  // ponytail: treat the lowest note as a slash bass only when the remaining notes form a known chord.
  const bass = pitchClass(active[0].pitch);
  const upperPitchClasses = pitchClasses.filter(pitch => pitch !== bass);
  const slashMatch = findChordMatch(upperPitchClasses, roots.filter(root => root !== bass));
  if (slashMatch) {
    return {
      name: formatChordName(slashMatch.root, slashMatch.pattern.suffix, bass),
      components: formatComponents(active, slashMatch.root, slashMatch.pattern.suffix),
      isChord: true,
    };
  }

  return { name: NO_CHORD_LABEL, components: formatComponents(active), isChord: false };
};
