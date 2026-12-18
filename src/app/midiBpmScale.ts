import type { MidiData } from '../core/audio/MidiParser';

export const scaleMidiByBpm = (source: MidiData, targetBpm: number): MidiData => {
  const sourceBpm = Number.isFinite(source.bpm) && source.bpm > 0 ? source.bpm : 120;
  const safeTarget = Number.isFinite(targetBpm) && targetBpm > 0 ? targetBpm : sourceBpm;
  const scale = sourceBpm / safeTarget;
  if (Math.abs(scale - 1) < 1e-9) return source;

  return {
    ...source,
    notes: source.notes.map(note => ({
      ...note,
      time: note.time * scale,
      duration: note.duration * scale,
    })),
    pitchBend: new Map(
      Array.from(source.pitchBend.entries()).map(([trackId, events]) => [
        trackId,
        events.map(event => ({ ...event, time: event.time * scale })),
      ]),
    ),
    cc1: new Map(
      Array.from(source.cc1.entries()).map(([trackId, events]) => [
        trackId,
        events.map(event => ({ ...event, time: event.time * scale })),
      ]),
    ),
    duration: source.duration * scale,
    bpm: Math.round(safeTarget * 100) / 100,
  };
};

export const detectSupportsMp4Export = (): boolean => {
  if (typeof window === 'undefined') return true;
  const ua = window.navigator.userAgent;
  const isFirefox = /firefox/i.test(ua) && !/seamonkey/i.test(ua);
  return !isFirefox;
};
