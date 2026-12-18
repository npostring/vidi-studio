import type { MidiData } from './MidiParser';

export const isMidiFile = (file: Pick<File, 'name' | 'type'>): boolean => {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.mid') || lowerName.endsWith('.midi')) return true;
  const type = file.type.toLowerCase();
  return type === 'audio/midi'
    || type === 'audio/x-midi'
    || type === 'application/midi'
    || type === 'application/x-midi';
};

export const isAudioFile = (file: Pick<File, 'name' | 'type'>): boolean => {
  if (isMidiFile(file)) return false;
  const lowerName = file.name.toLowerCase();
  return file.type.toLowerCase().startsWith('audio/')
    || /\.(aac|flac|m4a|mp3|ogg|wav|webm|opus)$/i.test(lowerName);
};

export const cleanupAudioElement = (audio: HTMLAudioElement | null): void => {
  if (!audio) return;
  audio.pause();
  audio.onended = null;
  audio.onloadedmetadata = null;
  audio.onerror = null;
  audio.src = '';
};

export const mergeMidiDataAsNewTracks = (base: MidiData | null, incoming: MidiData): MidiData => {
  if (!base) return incoming;

  const existingTrackIds = new Set<number>(base.notes.map(note => note.track));
  base.pitchBend.forEach((_, trackId) => existingTrackIds.add(trackId));
  base.cc1.forEach((_, trackId) => existingTrackIds.add(trackId));
  if (base.trackNames.length > 0) existingTrackIds.add(base.trackNames.length - 1);
  const baseMaxTrackId = existingTrackIds.size > 0 ? Math.max(...existingTrackIds) : -1;
  const offset = baseMaxTrackId + 1;

  const remappedNotes = incoming.notes.map(note => ({
    ...note,
    track: note.track + offset,
  }));

  const remappedPitchBend = new Map(base.pitchBend);
  incoming.pitchBend.forEach((events, trackId) => {
    remappedPitchBend.set(trackId + offset, events);
  });

  const remappedCc1 = new Map(base.cc1);
  incoming.cc1.forEach((events, trackId) => {
    remappedCc1.set(trackId + offset, events);
  });

  const mergedTrackNames = [...base.trackNames];
  incoming.trackNames.forEach((name, trackId) => {
    mergedTrackNames[trackId + offset] = name;
  });

  const hasBaseNotes = base.notes.length > 0;
  const hasIncomingNotes = incoming.notes.length > 0;
  const pitchMin = hasBaseNotes && hasIncomingNotes
    ? Math.min(base.pitchMin, incoming.pitchMin)
    : hasBaseNotes
      ? base.pitchMin
      : incoming.pitchMin;
  const pitchMax = hasBaseNotes && hasIncomingNotes
    ? Math.max(base.pitchMax, incoming.pitchMax)
    : hasBaseNotes
      ? base.pitchMax
      : incoming.pitchMax;

  return {
    ...base,
    notes: [...base.notes, ...remappedNotes].sort((a, b) => a.time - b.time),
    pitchBend: remappedPitchBend,
    cc1: remappedCc1,
    duration: Math.max(base.duration, incoming.duration),
    trackNames: mergedTrackNames,
    pitchMin,
    pitchMax,
  };
};
