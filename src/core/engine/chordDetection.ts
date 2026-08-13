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

export type DetectedChord = {
  name: string;
  components: string;
  isChord: boolean;
};

export const NO_CHORD_LABEL = 'N.C.';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CHORD_PATTERNS: ChordPattern[] = [
  { suffix: 'maj9', intervals: [0, 2, 4, 7, 11] },
  { suffix: 'm9', intervals: [0, 2, 3, 7, 10] },
  { suffix: '9', intervals: [0, 2, 4, 7, 10] },
  { suffix: '(no3)7', intervals: [0, 7, 10] },
  { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { suffix: 'm7', intervals: [0, 3, 7, 10] },
  { suffix: '7sus4', intervals: [0, 5, 7, 10] },
  { suffix: '7', intervals: [0, 4, 7, 10] },
  { suffix: '6', intervals: [0, 4, 7, 9] },
  { suffix: 'm6', intervals: [0, 3, 7, 9] },
  { suffix: 'add9', intervals: [0, 2, 4, 7] },
  { suffix: 'madd9', intervals: [0, 2, 3, 7] },
  { suffix: 'aug', intervals: [0, 4, 8] },
  { suffix: 'sus2', intervals: [0, 2, 7] },
  { suffix: '', intervals: [0, 4, 7] },
  { suffix: 'm', intervals: [0, 3, 7] },
  { suffix: 'dim', intervals: [0, 3, 6] },
  { suffix: 'sus4', intervals: [0, 5, 7] },
];

const pitchClass = (pitch: number) => ((pitch % 12) + 12) % 12;
const pitchName = (pitch: number) => `${NOTE_NAMES[pitchClass(pitch)]}${Math.floor(pitch / 12) - 1}`;

const sortedIntervals = (pitchClasses: number[], root: number) => (
  pitchClasses.map(pitch => (pitch - root + 12) % 12).sort((a, b) => a - b)
);

const matches = (actual: number[], expected: number[]) => (
  actual.length === expected.length && actual.every((interval, index) => interval === expected[index])
);

const formatUnknownNotes = (active: ChordNote[]) => (
  [...new Set(active.map(note => note.pitch))].sort((a, b) => a - b).map(pitchName).join(' + ')
);

export const detectChordAtTime = (
  notes: ChordNote[],
  time: number,
  includeTrack?: (track: number) => boolean,
): DetectedChord | null => {
  const active = notes
    .filter(note => (
      note.time <= time
      && time < note.time + note.duration
      && (includeTrack?.(note.track) ?? true)
    ))
    .sort((a, b) => a.pitch - b.pitch);
  if (active.length === 0) return null;

  const pitchClasses = [...new Set(active.map(note => pitchClass(note.pitch)))];
  const components = formatUnknownNotes(active);
  if (pitchClasses.length === 1) return { name: NO_CHORD_LABEL, components, isChord: false };

  const roots = [...new Set(active.map(note => pitchClass(note.pitch)))];
  if (pitchClasses.length === 2) {
    for (const root of roots) {
      if (matches(sortedIntervals(pitchClasses, root), [0, 7])) {
        return { name: `${NOTE_NAMES[root]}5`, components, isChord: true };
      }
    }
  }

  for (const pattern of CHORD_PATTERNS) {
    for (const root of roots) {
      if (matches(sortedIntervals(pitchClasses, root), pattern.intervals)) {
        return { name: `${NOTE_NAMES[root]}${pattern.suffix}`, components, isChord: true };
      }
    }
  }

  return { name: NO_CHORD_LABEL, components, isChord: false };
};
