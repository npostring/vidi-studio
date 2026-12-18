import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeFramePtsMicros, cloneVideoDecoderMeta } from '../../src/core/export/videoExportPipeline';
import { extractFontFaceUrl } from '../../src/core/export/workerFontLoader';
import { migratePersistedSettings, sanitizePersistedSettingsV4 } from '../../src/core/settings/migrateSettings';
import type { PersistedSettingsV4 } from '../../src/core/settings/settingsSchema';

describe('core/settings/migrateSettings', () => {
  it('does not double default ambientDriftSpeed (0.6 -> 1.2) when migrating legacy v3 payload without explicit value', () => {
    const migratedUnset = migratePersistedSettings({
      version: 3,
      options: { backgroundColor: 0x112233 },
    });
    assert.equal(migratedUnset.options.ambientDriftSpeed, 0.6);
    assert.equal(migratedUnset.options.ambientParticleSize, 1.5);

    const migratedExplicit = migratePersistedSettings({
      version: 3,
      options: { ambientDriftSpeed: 0.4, ambientParticleSize: 0.5 },
    });
    assert.equal(migratedExplicit.options.ambientDriftSpeed, 0.8);
    assert.equal(migratedExplicit.options.ambientParticleSize, 1.5);
  });

  it('reconciles screenEntrance and screenFadeEnabled bidirectionally', () => {
    const legacyFade = migratePersistedSettings({
      version: 3,
      options: { screenEntrance: 'wipe' },
    });
    assert.equal(legacyFade.options.screenEntrance, 'fade');
    assert.equal(legacyFade.options.screenFadeEnabled, true);

    const mismatchedV4 = sanitizePersistedSettingsV4({
      version: 4,
      options: { screenEntrance: 'none', screenFadeEnabled: true } as PersistedSettingsV4['options'],
      defaultMarkerShape: 'diamond',
      trackSettings: {},
      scrollSlider: 0,
      pitchSlider: 0.5,
      volume: 1,
      isMuted: false,
      repeatMode: false,
      activeSettingsTab: 'style',
    });
    assert.equal(mismatchedV4.options.screenEntrance, 'fade');
    assert.equal(mismatchedV4.options.screenFadeEnabled, true);
  });

  it('synchronizes trackSettings and options track maps bidirectionally and normalizes font aliases & emoji length', () => {
    const sanitized = sanitizePersistedSettingsV4({
      version: 4,
      options: {
        titleFontFamily: 'Figtree',
        chordFontFamily: 'clean',
        markerEmoji: '⭐'.repeat(50),
        trackColors: { 0: 0xff0000 },
      } as unknown as PersistedSettingsV4['options'],
      defaultMarkerShape: 'heart',
      trackSettings: {
        1: { color: 0x00ff00, markerShape: 'emoji', lineStyle: 'brush' },
      },
      scrollSlider: 0,
      pitchSlider: 0.5,
      volume: 0.8,
      isMuted: false,
      repeatMode: true,
      activeSettingsTab: 'fx',
      audioFadeEnabled: true,
      audioFadeDuration: 1.5,
    });

    assert.equal(sanitized.options.titleFontFamily, 'Inter');
    assert.equal(sanitized.options.chordFontFamily, 'Space Grotesk');
    assert.ok((sanitized.options.markerEmoji ?? '').length <= 16);
    assert.equal(sanitized.options.defaultMarkerShape, 'heart');
    assert.equal(sanitized.trackSettings[0]?.color, 0xff0000);
    assert.equal(sanitized.options.trackColors?.[1], 0x00ff00);
    assert.equal(sanitized.options.trackMarkerShapes?.[1], 'emoji');
    assert.equal(sanitized.options.trackLineStyles?.[1], 'brush');
    assert.equal(sanitized.audioFadeEnabled, true);
    assert.equal(sanitized.audioFadeDuration, 1.5);
  });
});

describe('core/export helpers', () => {
  it('produces strictly contiguous PTS timestamps and durations without 1us overlap at 30fps and 60fps', () => {
    for (const fps of [30, 60]) {
      for (let i = 0; i < 600; i++) {
        const cur = computeFramePtsMicros(i, fps);
        const next = computeFramePtsMicros(i + 1, fps);
        assert.equal(cur.timestamp + cur.duration, next.timestamp);
        assert.ok(cur.duration > 0);
      }
    }
  });

  it('extracts font URLs even when local() precedes url() in @font-face', () => {
    const blockWithLocal = `
      font-family: 'Inter';
      font-weight: 600;
      src: local('Inter SemiBold'), local('Inter-SemiBold'), url(https://fonts.gstatic.com/s/inter/v18/font.woff2) format('woff2');
    `;
    assert.equal(
      extractFontFaceUrl(blockWithLocal),
      'https://fonts.gstatic.com/s/inter/v18/font.woff2',
    );
  });

  it('deep-clones decoderConfig.description buffer so async muxer writes never read detached memory', () => {
    const sourceBytes = new Uint8Array([1, 2, 3, 4]);
    const cloned = cloneVideoDecoderMeta({
      decoderConfig: {
        codec: 'avc1.640029',
        description: sourceBytes,
      },
    });
    sourceBytes[0] = 99;
    const clonedView = new Uint8Array(cloned!.decoderConfig!.description as ArrayBuffer);
    assert.deepEqual([...clonedView], [1, 2, 3, 4]);
  });
});
