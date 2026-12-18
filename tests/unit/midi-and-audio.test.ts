import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { scaleMidiByBpm } from '../../src/app/midiBpmScale';
import { clampToPlaybackRange, getRangeGain } from '../../src/core/audio/audioFade';
import { MidiParser, type MidiData } from '../../src/core/audio/MidiParser';
import { isAudioFile, isMidiFile, mergeMidiDataAsNewTracks } from '../../src/core/audio/midiUtils';

const createSampleMidi = (overrides: Partial<MidiData> = {}): MidiData => ({
  notes: [
    { pitch: 60, time: 0, duration: 1, velocity: 0.8, track: 0 },
    { pitch: 67, time: 1, duration: 1, velocity: 0.9, track: 1 },
  ],
  pitchBend: new Map([[0, [{ time: 0.5, value: 0.25 }]]]),
  cc1: new Map([[1, [{ time: 1.5, value: 0.5 }]]]),
  duration: 2,
  bpm: 120,
  trackNames: ['Lead', 'Bass'],
  pitchMin: 60,
  pitchMax: 67,
  ...overrides,
});

describe('core/audio/midiUtils & app/midiBpmScale', () => {
  it('distinguishes MIDI files from audio files accurately', () => {
    assert.equal(isMidiFile({ name: 'song.MID', type: '' }), true);
    assert.equal(isMidiFile({ name: 'clip.bin', type: 'audio/x-midi' }), true);
    assert.equal(isAudioFile({ name: 'song.mid', type: 'audio/midi' }), false);
    assert.equal(isAudioFile({ name: 'mix.wav', type: 'audio/wav' }), true);
    assert.equal(isAudioFile({ name: 'track.FLAC', type: '' }), true);
    assert.equal(isAudioFile({ name: 'readme.txt', type: 'text/plain' }), false);
  });

  it('merges incoming MIDI data as non-overlapping new tracks and updates pitch/duration bounds', () => {
    const base = createSampleMidi();
    const incoming = createSampleMidi({
      notes: [{ pitch: 48, time: 0.25, duration: 2.5, velocity: 0.7, track: 0 }],
      pitchBend: new Map([[0, [{ time: 0.25, value: -0.5 }]]]),
      cc1: new Map([[0, [{ time: 0.75, value: 0.8 }]]]),
      duration: 2.75,
      trackNames: ['Sub'],
      pitchMin: 48,
      pitchMax: 48,
    });

    const merged = mergeMidiDataAsNewTracks(base, incoming);
    assert.equal(merged.trackNames.length, 3);
    assert.deepEqual(merged.trackNames, ['Lead', 'Bass', 'Sub']);
    assert.equal(merged.pitchMin, 48);
    assert.equal(merged.pitchMax, 67);
    assert.equal(merged.duration, 2.75);
    assert.ok(merged.notes.some(n => n.track === 2 && n.pitch === 48));
    assert.equal(merged.pitchBend.get(2)?.[0]?.value, -0.5);
    assert.equal(merged.cc1.get(2)?.[0]?.value, 0.8);
  });

  it('scales note, pitchBend, and CC1 timings inversely with target BPM', () => {
    const base = createSampleMidi();
    const doubled = scaleMidiByBpm(base, 240);
    assert.equal(doubled.bpm, 240);
    assert.equal(doubled.duration, 1);
    assert.equal(doubled.notes[1]?.time, 0.5);
    assert.equal(doubled.notes[1]?.duration, 0.5);
    assert.equal(doubled.pitchBend.get(0)?.[0]?.time, 0.25);
    assert.equal(doubled.cc1.get(1)?.[0]?.time, 0.75);
    assert.equal(scaleMidiByBpm(base, 120), base);
  });

  it('computes smooth audio fade-in and fade-out gains within export range', () => {
    const range = { start: 2, end: 12, fadeIn: 2, fadeOut: 2 };
    assert.equal(clampToPlaybackRange(0, range), 2);
    assert.equal(clampToPlaybackRange(20, range), 12);
    assert.equal(getRangeGain(2, range, 0.8), 0);
    assert.equal(getRangeGain(3, range, 0.8), 0.4);
    assert.equal(getRangeGain(7, range, 0.8), 0.8);
    assert.equal(getRangeGain(11, range, 0.8), 0.4);
    assert.equal(getRangeGain(12, range, 0.8), 0);
  });

  it('parses a synthesized binary Standard MIDI File accurately via MidiParser', async () => {
    // Format 0, 1 track, 480 ticks/quarter, 120 BPM, single C4 quarter note
    const smf = new Uint8Array([
      0x4d, 0x54, 0x68, 0x64, 0x00, 0x00, 0x00, 0x06,
      0x00, 0x00, 0x00, 0x01, 0x01, 0xe0,
      0x4d, 0x54, 0x72, 0x6b, 0x00, 0x00, 0x00, 0x14,
      0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20,
      0x00, 0x90, 0x3c, 0x64,
      0x83, 0x60, 0x80, 0x3c, 0x00,
      0x00, 0xff, 0x2f, 0x00,
    ]);
    const parsed = await MidiParser.parse(smf.buffer);
    assert.equal(Math.round(parsed.bpm), 120);
    assert.equal(parsed.notes.length, 1);
    assert.equal(parsed.notes[0]?.pitch, 60);
    assert.ok(Math.abs((parsed.notes[0]?.duration ?? 0) - 0.5) < 0.01);
  });
});
