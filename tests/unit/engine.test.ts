import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectChordAtTime, NO_CHORD_LABEL } from '../../src/core/engine/chordDetection';
import { hashSeed } from '../../src/core/engine/deterministicRng';
import { getElementAnimation } from '../../src/core/engine/elementAnimation';
import { easeOutExpo, hash01 } from '../../src/core/engine/mathUtils';
import { buildNoteIndex, getActiveRange, getVisibleRange } from '../../src/core/engine/noteWindowIndex';
import { resolveDefaultTrackColor } from '../../src/core/engine/pianoRollProjector';

describe('core/engine/chordDetection', () => {
  it('spells non-chord slash bass naturally without double sharps (e.g. B/G, F♯m(add9)/D)', () => {
    // G2(43), B3(59), D#4(63), F#4(66) => B/G (formerly mis-spelled as B/F𝄪)
    const bOverG = detectChordAtTime([
      { time: 0, duration: 2, pitch: 43, track: 0 },
      { time: 0, duration: 2, pitch: 59, track: 0 },
      { time: 0, duration: 2, pitch: 63, track: 0 },
      { time: 0, duration: 2, pitch: 66, track: 0 },
    ], 0.5);
    assert.equal(bOverG?.name, 'B/G');
    assert.equal(bOverG?.components.includes('𝄪'), false);

    // G2(43), B3(59), D4(62), F#4(66) => Gmaj7
    const gMaj7 = detectChordAtTime([
      { time: 0, duration: 2, pitch: 43, track: 0 },
      { time: 0, duration: 2, pitch: 59, track: 0 },
      { time: 0, duration: 2, pitch: 62, track: 0 },
      { time: 0, duration: 2, pitch: 66, track: 0 },
    ], 0.5);
    assert.equal(gMaj7?.name, 'Gmaj7');

    // D2(38), F#3(54), G#3(56), A3(57), C#4(61) => F♯m(add9)/D
    const fSharpMinAdd9OverD = detectChordAtTime([
      { time: 0, duration: 2, pitch: 38, track: 0 },
      { time: 0, duration: 2, pitch: 54, track: 0 },
      { time: 0, duration: 2, pitch: 56, track: 0 },
      { time: 0, duration: 2, pitch: 57, track: 0 },
      { time: 0, duration: 2, pitch: 61, track: 0 },
    ], 0.5);
    assert.equal(fSharpMinAdd9OverD?.name, 'F♯m(add9)/D');
  });

  it('preserves proper chord-tone spelling for inversions (e.g. D/F♯, Cm/E♭)', () => {
    const dOverFSharp = detectChordAtTime([
      { time: 0, duration: 1, pitch: 54, track: 0 }, // F#3
      { time: 0, duration: 1, pitch: 57, track: 0 }, // A3
      { time: 0, duration: 1, pitch: 62, track: 0 }, // D4
    ], 0.2);
    assert.equal(dOverFSharp?.name, 'D/F♯');

    const cmOverEFlat = detectChordAtTime([
      { time: 0, duration: 1, pitch: 51, track: 0 }, // Eb3
      { time: 0, duration: 1, pitch: 55, track: 0 }, // G3
      { time: 0, duration: 1, pitch: 60, track: 0 }, // C4
    ], 0.2);
    assert.equal(cmOverEFlat?.name, 'Cm/E♭');
  });

  it('detects standard omitted-5th / omitted-11th voicings and guards non-integer/NaN pitches', () => {
    // C9 without 5th: C3(48), E3(52), Bb3(58), D4(62)
    const c9No5 = detectChordAtTime([
      { time: 0, duration: 1, pitch: 48, track: 0 },
      { time: 0, duration: 1, pitch: 52, track: 0 },
      { time: 0, duration: 1, pitch: 58, track: 0 },
      { time: 0, duration: 1, pitch: 62, track: 0 },
    ], 0.2);
    assert.equal(c9No5?.name, 'C9');

    // C13 without 11th: C3(48), E3(52), G3(55), Bb3(58), D4(62), A4(69)
    const c13No11 = detectChordAtTime([
      { time: 0, duration: 1, pitch: 48, track: 0 },
      { time: 0, duration: 1, pitch: 52, track: 0 },
      { time: 0, duration: 1, pitch: 55, track: 0 },
      { time: 0, duration: 1, pitch: 58, track: 0 },
      { time: 0, duration: 1, pitch: 62, track: 0 },
      { time: 0, duration: 1, pitch: 69, track: 0 },
    ], 0.2);
    assert.equal(c13No11?.name, 'C13');

    // Fractional & NaN pitch resilience
    const safeResult = detectChordAtTime([
      { time: 0, duration: 1, pitch: Number.NaN, track: 0 },
      { time: 0, duration: 1, pitch: 60.2, track: 0 },
    ], 0.1);
    assert.equal(safeResult?.name, NO_CHORD_LABEL);
  });
});

describe('core/engine/noteWindowIndex', () => {
  it('sorts unsorted notes and covers edge notes when noteReactionPosition is 0 or 1', () => {
    // At width=1280, scrollSpeed=10, perspective=1 (min scrollScale=0.1 => 120 px/s),
    // when noteReactionPosition=0, right edge reaches time + 1280 / 120 = +10.67s!
    const notes = [
      { time: 10.2, duration: 0.5, id: 'far-right' },
      { time: 0.5, duration: 0.5, id: 'near' },
    ];
    const index = buildNoteIndex(notes);
    assert.equal(index.notes[0].id, 'near');
    assert.equal(index.notes[1].id, 'far-right');

    const range = getVisibleRange(index, 0, 2, 10, 1280, 0.8, 0);
    assert.equal(range.start, 0);
    assert.equal(range.end, 2);

    const active = getActiveRange(index, 0.6);
    assert.equal(active.start, 0);
    assert.equal(active.end, 1);
  });
});

describe('core/engine/elementAnimation & math/rng utilities', () => {
  it('keeps slide and scale transitions continuous on short clips (< 1.75s)', () => {
    // 1.2s clip where enter (1.0s) overlaps exit (starts at 0.45s)
    const beforeExit = getElementAnimation(true, 0.44, 1.2, 'slide', 0);
    const afterExit = getElementAnimation(true, 0.46, 1.2, 'slide', 0);
    assert.ok(Math.abs(afterExit.offsetY - beforeExit.offsetY) < 1.0);

    const beforeScale = getElementAnimation(true, 0.44, 1.2, 'scale', 0);
    const afterScale = getElementAnimation(true, 0.46, 1.2, 'scale', 0);
    assert.ok(Math.abs(afterScale.scale - beforeScale.scale) < 0.01);
  });

  it('guards negative/NaN values in easeOutExpo, hashSeed high bits, and negative track color lookup', () => {
    assert.equal(easeOutExpo(-5), 0);
    assert.equal(easeOutExpo(Number.NaN), 0);
    assert.equal(easeOutExpo(1), 1);
    assert.ok(Number.isFinite(hash01(Number.NaN, 1)));
    // Values differing only in bits >= 2^32 after *1000 scaling must produce distinct hashes
    assert.notEqual(hashSeed(5_000_000), hashSeed(5_000_000 + 4_294_967.296));
    assert.equal(typeof resolveDefaultTrackColor(-3), 'number');
  });
});
