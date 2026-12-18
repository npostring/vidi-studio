import * as ToneMidiPkg from '@tonejs/midi';
import type { Midi as MidiClass } from '@tonejs/midi';
import { clamp } from '../../utils/number';

const MidiCtor = (
  ToneMidiPkg.Midi
  ?? (ToneMidiPkg as unknown as { default?: { Midi?: typeof MidiClass } }).default?.Midi
) as typeof MidiClass;

export interface NoteData {
  time: number;
  duration: number;
  pitch: number;
  velocity: number;
  track: number;
}

export interface AutomationEvent {
  time: number;
  value: number;
}

export interface MidiData {
  notes: NoteData[];
  pitchBend: Map<number, AutomationEvent[]>;
  cc1: Map<number, AutomationEvent[]>;
  duration: number;
  trackNames: string[];
  bpm: number;
  pitchMin: number;
  pitchMax: number;
}

export class MidiParser {
  public static async parse(input: File | ArrayBuffer | { arrayBuffer: () => Promise<ArrayBuffer> }): Promise<MidiData> {
    const arrayBuffer = input instanceof ArrayBuffer ? input : await input.arrayBuffer();
    const midi = new MidiCtor(arrayBuffer);

    const notes: NoteData[] = [];
    const pitchBend = new Map<number, AutomationEvent[]>();
    const cc1 = new Map<number, AutomationEvent[]>();

    let minPitch = 127;
    let maxPitch = 0;
    let computedMaxEnd = 0;

    midi.tracks.forEach((track, trackIndex) => {
      track.notes.forEach(note => {
        if (!Number.isFinite(note.time) || !Number.isFinite(note.duration) || !Number.isFinite(note.midi)) {
          return;
        }
        const safeTime = Math.max(0, note.time);
        const safeDuration = Math.max(0, note.duration);
        const safePitch = clamp(Math.round(note.midi), 0, 127);
        const safeVelocity = clamp(Number.isFinite(note.velocity) ? note.velocity : 0.8, 0, 1);

        notes.push({
          time: safeTime,
          duration: safeDuration,
          pitch: safePitch,
          velocity: safeVelocity,
          track: trackIndex,
        });

        if (safePitch < minPitch) minPitch = safePitch;
        if (safePitch > maxPitch) maxPitch = safePitch;
        if (safeTime + safeDuration > computedMaxEnd) {
          computedMaxEnd = safeTime + safeDuration;
        }
      });

      const pbEvents: AutomationEvent[] = track.pitchBends
        .filter(pb => Number.isFinite(pb.time) && Number.isFinite(pb.value))
        .map(pb => ({
          time: Math.max(0, pb.time),
          value: clamp(pb.value, -1, 1),
        }))
        .sort((a, b) => a.time - b.time);
      if (pbEvents.length > 0) {
        pitchBend.set(trackIndex, pbEvents);
      }

      if (track.controlChanges[1]) {
        const ccEvents: AutomationEvent[] = track.controlChanges[1]
          .filter(cc => Number.isFinite(cc.time) && Number.isFinite(cc.value))
          .map(cc => ({
            time: Math.max(0, cc.time),
            value: clamp(cc.value, 0, 1),
          }))
          .sort((a, b) => a.time - b.time);
        if (ccEvents.length > 0) {
          cc1.set(trackIndex, ccEvents);
        }
      }
    });

    const rawBpm = midi.header.tempos[0]?.bpm;
    const bpm = typeof rawBpm === 'number' && Number.isFinite(rawBpm) && rawBpm > 0
      ? Math.max(1, Math.round(rawBpm))
      : 120;

    if (notes.length === 0) {
      minPitch = 21; // A0
      maxPitch = 108; // C8
    }

    const rawDuration = Number.isFinite(midi.duration) && midi.duration >= 0 ? midi.duration : 0;

    return {
      notes: notes.sort((a, b) => a.time - b.time),
      pitchBend,
      cc1,
      duration: Math.max(rawDuration, computedMaxEnd),
      trackNames: midi.tracks.map(t => t.name ?? ''),
      bpm,
      pitchMin: minPitch,
      pitchMax: maxPitch,
    };
  }
}
