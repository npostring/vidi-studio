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

// Standard pitch-class spelling following MuseScore conventions
const NOTE_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

const CHORD_PATTERNS: ChordPattern[] = [
  { suffix: 'maj13', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { suffix: 'maj13', intervals: [0, 2, 4, 7, 9, 11] },
  { suffix: 'maj13', intervals: [0, 2, 4, 9, 11] },
  { suffix: '13', intervals: [0, 2, 4, 5, 7, 9, 10] },
  { suffix: '13', intervals: [0, 2, 4, 7, 9, 10] },
  { suffix: '13', intervals: [0, 2, 4, 9, 10] },
  { suffix: 'm13', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { suffix: 'm13', intervals: [0, 2, 3, 7, 9, 10] },
  { suffix: 'm13', intervals: [0, 2, 3, 9, 10] },
  { suffix: 'maj11', intervals: [0, 2, 4, 5, 7, 11] },
  { suffix: 'maj11', intervals: [0, 2, 4, 5, 11] },
  { suffix: '11', intervals: [0, 2, 4, 5, 7, 10] },
  { suffix: '11', intervals: [0, 2, 4, 5, 10] },
  { suffix: 'm11', intervals: [0, 2, 3, 5, 7, 10] },
  { suffix: 'm11', intervals: [0, 2, 3, 5, 10] },
  { suffix: '9(♯11)', intervals: [0, 2, 4, 6, 7, 10] },
  { suffix: '9(♯11)', intervals: [0, 2, 4, 6, 10] },
  { suffix: 'maj9', intervals: [0, 2, 4, 7, 11] },
  { suffix: 'maj9', intervals: [0, 2, 4, 11] },
  { suffix: 'm9', intervals: [0, 2, 3, 7, 10] },
  { suffix: 'm9', intervals: [0, 2, 3, 10] },
  { suffix: '9', intervals: [0, 2, 4, 7, 10] },
  { suffix: '9', intervals: [0, 2, 4, 10] },
  { suffix: '6(9)', intervals: [0, 2, 4, 7, 9] },
  { suffix: 'm6(9)', intervals: [0, 2, 3, 7, 9] },
  { suffix: '7(♯9)', intervals: [0, 3, 4, 7, 10] },
  { suffix: '7(♯9)', intervals: [0, 3, 4, 10] },
  { suffix: '7(♭9)', intervals: [0, 1, 4, 7, 10] },
  { suffix: '7(♭9)', intervals: [0, 1, 4, 10] },
  { suffix: '7(♯11)', intervals: [0, 4, 6, 7, 10] },
  { suffix: '7♭5', intervals: [0, 4, 6, 10] },
  { suffix: '7(no3)', intervals: [0, 7, 10] },
  { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { suffix: 'maj7', intervals: [0, 4, 11] },
  { suffix: 'm(maj7)', intervals: [0, 3, 7, 11] },
  { suffix: 'm7', intervals: [0, 3, 7, 10] },
  { suffix: 'm7♭5', intervals: [0, 3, 6, 10] },
  { suffix: '7sus4', intervals: [0, 5, 7, 10] },
  { suffix: '7', intervals: [0, 4, 7, 10] },
  { suffix: '7', intervals: [0, 4, 10] },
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

const pitchClass = (pitch: number) => ((Math.round(pitch) % 12) + 12) % 12;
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
    const intervals = sortedIntervals(pitchClasses, root);
    for (const pattern of CHORD_PATTERNS) {
      if (matches(intervals, pattern.intervals)) {
        return { root, pattern };
      }
    }
  }
  return undefined;
};

const getRootLetterIndex = (root: number) => NOTE_LETTERS.indexOf(NOTE_NAMES[root][0]);

const hasDoubleAccidental = (spelled: string) => spelled.includes('𝄪') || spelled.includes('𝄫');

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

const formatComponents = (
  active: ChordNote[],
  root?: number,
  suffix?: string,
  chordToneSet?: ReadonlySet<number>,
) => (
  [...new Set(active.map(note => pitchClass(note.pitch)))]
    .map(pitch => {
      if (root === undefined) return NOTE_NAMES[pitch];
      if (chordToneSet && !chordToneSet.has(pitch)) return NOTE_NAMES[pitch];
      const spelled = formatChordPitch(root, pitch, suffix === 'dim7');
      return hasDoubleAccidental(spelled) ? NOTE_NAMES[pitch] : spelled;
    })
    .join(',')
);

const formatSlashBass = (root: number, suffix: string, bass: number, isInversion: boolean) => {
  if (isInversion) {
    const spelled = formatChordPitch(root, bass, suffix === 'dim7');
    if (!hasDoubleAccidental(spelled)) return spelled;
  }
  return NOTE_NAMES[bass];
};

const formatChordName = (root: number, suffix: string, bass: number, isInversion = true) => (
  `${NOTE_NAMES[root]}${suffix}${bass === root ? '' : `/${formatSlashBass(root, suffix, bass, isInversion)}`}`
);

const buildOrderedRoots = (pitchClasses: number[], bass: number): number[] => {
  const rest = pitchClasses
    .filter(p => p !== bass)
    .sort((a, b) => ((a - bass + 12) % 12) - ((b - bass + 12) % 12));
  return pitchClasses.includes(bass) ? [bass, ...rest] : rest;
};

export const detectChordAtTime = (
  notes: ChordNote[],
  time: number,
  includeTrack?: (track: number) => boolean,
  rangeStart = 0,
  rangeEnd = notes.length,
): DetectedChord | null => {
  if (!Number.isFinite(time)) return null;
  const active: ChordNote[] = [];
  const start = Math.max(0, rangeStart);
  const end = Math.min(notes.length, rangeEnd);
  for (let i = start; i < end; i++) {
    const note = notes[i];
    if (
      Number.isFinite(note.pitch)
      && Number.isFinite(note.time)
      && Number.isFinite(note.duration)
      && note.time <= time
      && time < note.time + note.duration
      && (includeTrack?.(note.track) ?? true)
    ) {
      active.push(note);
    }
  }
  if (active.length === 0) return null;
  active.sort((a, b) => a.pitch - b.pitch);

  const bass = pitchClass(active[0].pitch);
  const pitchClasses = [...new Set(active.map(note => pitchClass(note.pitch)))];
  if (pitchClasses.length === 1) {
    return { name: NO_CHORD_LABEL, components: formatComponents(active), isChord: false };
  }

  const roots = buildOrderedRoots(pitchClasses, bass);
  if (pitchClasses.length === 2) {
    for (const root of roots) {
      if (matches(sortedIntervals(pitchClasses, root), [0, 7])) {
        return {
          name: formatChordName(root, '5', bass, true),
          components: formatComponents(active, root),
          isChord: true,
        };
      }
    }
  }

  const match = findChordMatch(pitchClasses, roots);
  if (match) {
    return {
      name: formatChordName(match.root, match.pattern.suffix, bass, true),
      components: formatComponents(active, match.root, match.pattern.suffix),
      isChord: true,
    };
  }

  // Treat the lowest note as the bass of a slash chord if the upper voices form a valid chord
  const upperPitchClasses = pitchClasses.filter(pitch => pitch !== bass);
  if (upperPitchClasses.length >= 3) {
    const upperLowest = pitchClass(
      active.find(note => pitchClass(note.pitch) !== bass)?.pitch ?? active[0].pitch,
    );
    const upperRoots = buildOrderedRoots(upperPitchClasses, upperLowest);
    const slashMatch = findChordMatch(upperPitchClasses, upperRoots);
    if (slashMatch) {
      const chordToneSet = new Set(upperPitchClasses);
      return {
        name: formatChordName(slashMatch.root, slashMatch.pattern.suffix, bass, false),
        components: formatComponents(active, slashMatch.root, slashMatch.pattern.suffix, chordToneSet),
        isChord: true,
      };
    }
  }

  return { name: NO_CHORD_LABEL, components: formatComponents(active), isChord: false };
};
