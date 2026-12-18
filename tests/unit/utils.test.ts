import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatTime, getContrastColor, toHexColor, truncateFileName } from '../../src/app/formatters';
import {
  colorToRgb,
  hsvToRgb,
  parseHexColor,
  rgbToColor,
  rgbToHsv,
  toHexValue,
} from '../../src/utils/colorConvert';
import { clamp, clamp01 } from '../../src/utils/number';

describe('utils/number', () => {
  it('clamps finite values within bounds and guards NaN/reversed bounds', () => {
    assert.equal(clamp(5, 0, 10), 5);
    assert.equal(clamp(-2, 0, 10), 0);
    assert.equal(clamp(20, 0, 10), 10);
    assert.equal(clamp(Number.NaN, 2, 8), 2);
    assert.equal(clamp(5, 10, 0), 5);
    assert.equal(clamp01(1.5), 1);
    assert.equal(clamp01(-0.2), 0);
    assert.equal(clamp01(Number.NaN), 0);
  });
});

describe('utils/colorConvert & app/formatters', () => {
  it('parses 3-digit and 6-digit hex strings and rejects invalid hex', () => {
    assert.equal(parseHexColor('#fff'), 0xffffff);
    assert.equal(parseHexColor('0af'), 0x00aaff);
    assert.equal(parseHexColor(' #22D3EE '), 0x22d3ee);
    assert.equal(parseHexColor('#12345'), null);
    assert.equal(parseHexColor('xyz'), null);
    assert.equal(toHexValue(0x00aaff), '00AAFF');
    assert.equal(toHexValue(-50), '000000');
    assert.equal(toHexValue(Number.NaN), '000000');
  });

  it('roundtrips RGB <-> HSV across primaries and grayscale', () => {
    const samples = [0x000000, 0xffffff, 0x808080, 0xff0000, 0x00ff00, 0x0000ff, 0x22d3ee, 0xf43f5e];
    for (const color of samples) {
      const rgb = colorToRgb(color);
      const hsv = rgbToHsv(rgb);
      const roundtrip = rgbToColor(hsvToRgb(hsv));
      const rtRgb = colorToRgb(roundtrip);
      assert.ok(Math.abs(rtRgb.r - rgb.r) <= 1);
      assert.ok(Math.abs(rtRgb.g - rgb.g) <= 1);
      assert.ok(Math.abs(rtRgb.b - rgb.b) <= 1);
    }
  });

  it('formats time, hex colors, contrast foregrounds, and truncated filenames safely', () => {
    assert.equal(formatTime(0), '0:00');
    assert.equal(formatTime(65.9), '1:05');
    assert.equal(formatTime(-12), '0:00');
    assert.equal(formatTime(Number.NaN), '0:00');
    assert.equal(toHexColor(0x06b6d4), '#06b6d4');
    assert.equal(toHexColor(-1), '#000000');
    assert.equal(getContrastColor(0xffffff), '#07111e');
    assert.equal(getContrastColor(0x050a18), '#f8fbff');
    assert.equal(truncateFileName('short.mid', 10), 'short.mid');
    assert.equal(truncateFileName('very_long_song_filename.mid', 10), 'very_long…');
  });
});
