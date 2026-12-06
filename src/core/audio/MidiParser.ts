import { Midi } from '@tonejs/midi';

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
  public static async parse(file: File): Promise<MidiData> {
    const arrayBuffer = await file.arrayBuffer();
    const midi = new Midi(arrayBuffer);
    
    const notes: NoteData[] = [];
    const pitchBend = new Map<number, AutomationEvent[]>();
    const cc1 = new Map<number, AutomationEvent[]>();
    
    let minPitch = 127;
    let maxPitch = 0;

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
        
        if (note.midi < minPitch) minPitch = note.midi;
        if (note.midi > maxPitch) maxPitch = note.midi;
      });
      
      // Pitch Bend (Store as raw events for high-precision binary search)
      const pbEvents: AutomationEvent[] = track.pitchBends.map(pb => ({
        time: pb.time,
        value: pb.value
      })).sort((a, b) => a.time - b.time);
      if (pbEvents.length > 0) {
        pitchBend.set(trackIndex, pbEvents);
      }
      
      // CC1 (Modulation Wheel)
      if (track.controlChanges[1]) {
        const ccEvents: AutomationEvent[] = track.controlChanges[1].map(cc => ({
          time: cc.time,
          value: cc.value
        })).sort((a, b) => a.time - b.time);
        if (ccEvents.length > 0) {
          cc1.set(trackIndex, ccEvents);
        }
      }
    });

    const rawBpm = midi.header.tempos[0]?.bpm;
    const bpm = typeof rawBpm === 'number' && Number.isFinite(rawBpm) && rawBpm > 0 ? rawBpm : 120;

    // Default to a reasonable range if no notes found
    if (notes.length === 0) {
      minPitch = 21; // A0
      maxPitch = 108; // C8
    }

    return {
      notes: notes.sort((a, b) => a.time - b.time),
      pitchBend,
      cc1,
      duration: midi.duration,
      trackNames: midi.tracks.map(t => t.name ?? ''),
      bpm: Math.round(bpm),
      pitchMin: minPitch,
      pitchMax: maxPitch,
    };
  }
}
