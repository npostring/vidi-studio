export type NoteTriggerKeyParts = {
  noteIdx: number;
  track: number;
  time: number;
  pitch: number;
};

export const buildNoteTriggerKey = (parts: NoteTriggerKeyParts) =>
  `${parts.noteIdx}:${parts.track}:${parts.time.toFixed(4)}:${parts.pitch}`;

export const didCrossNoteTime = (
  prevTime: number | null,
  currentTime: number,
  noteTime: number,
  epsilon = 1 / 120
) => (
  prevTime === null
    ? Math.abs(currentTime - noteTime) <= epsilon
    : (prevTime < noteTime && currentTime >= noteTime)
);

