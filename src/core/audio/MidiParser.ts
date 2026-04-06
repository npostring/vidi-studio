import { Midi } from '@tonejs/midi';

export interface NoteData {
  time: number;
  duration: number;
  pitch: number;
  velocity: number;
  track: number;
}

export interface MidiData {
  notes: NoteData[];
  pitchBend: Map<number, number>;
  cc1: Map<number, number>;
  duration: number;
  trackNames: string[];
  bpm: number;
}

export class MidiParser {
  public static async parse(file: File): Promise<MidiData> {
    const arrayBuffer = await file.arrayBuffer();
    const midi = new Midi(arrayBuffer);
    
    const notes: NoteData[] = [];
    const pitchBend = new Map<number, number>();
    const cc1 = new Map<number, number>();
    
    midi.tracks.forEach((track, trackIndex) => {
      // Notes
      track.notes.forEach(note => {
        notes.push({
          time: note.time,
          duration: note.duration,
          pitch: note.midi,
          velocity: note.velocity,
          track: trackIndex
        });
      });
      
      // Pitch Bend (Using time in seconds)
      track.pitchBends.forEach(pb => {
        pitchBend.set(Math.floor(pb.time * 10) / 10, pb.value);
      });
      
      // CC1 (Modulation Wheel)
      if (track.controlChanges[1]) {
        track.controlChanges[1].forEach(cc => {
          cc1.set(Math.floor(cc.time * 10) / 10, cc.value);
        });
      }
    });

    const bpm = midi.header.tempos[0]?.bpm ?? 120;

    return {
      notes: notes.sort((a, b) => a.time - b.time),
      pitchBend,
      cc1,
      duration: midi.duration,
      trackNames: midi.tracks.map(t => t.name ?? ''),
      bpm: Math.round(bpm),
    };
  }
}
