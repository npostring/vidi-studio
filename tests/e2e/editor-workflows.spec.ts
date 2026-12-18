import { expect, test, type Locator, type Page } from '@playwright/test';

const clickElement = async (locator: Locator) => {
  await locator.evaluate(el => (el as HTMLElement).click());
};

const uploadBinaryFile = async (
  locator: Locator,
  name: string,
  mimeType: string,
  buffer: Buffer,
) => {
  const bytes = Array.from(buffer);
  await locator.evaluate(
    (el, payload) => {
      const input = el as HTMLInputElement;
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array(payload.bytes)], payload.name, { type: payload.mimeType }));
      input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    { name, mimeType, bytes },
  );
};

const setReactInputValue = async (locator: Locator, value: string) => {
  await locator.evaluate((el, nextValue) => {
    const proto = el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    setter?.call(el, nextValue);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
};

const dispatchKeyDown = async (target: Locator | Page, key: string) => {
  if ('evaluate' in target && typeof (target as Page).goto !== 'function') {
    await (target as Locator).evaluate((el, k) => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    }, key);
    return;
  }
  await (target as Page).evaluate(k => {
    const active = document.activeElement ?? document.body;
    active.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  }, key);
};

/**
 * Generates a 1-second silent 8kHz mono 16-bit PCM WAV binary.
 */
const createSilentWavBuffer = (durationSec = 1, sampleRate = 8000): Buffer => {
  const numSamples = Math.max(1, Math.floor(durationSec * sampleRate));
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  return buf;
};

/**
 * Generates a Format 1 Standard MIDI File binary with the specified number of tracks (120 BPM).
 */
const createMultiTrackMidiBuffer = (trackCount: number): Buffer => {
  const chunks: Buffer[] = [];
  const totalTracks = trackCount + 1;
  const header = Buffer.alloc(14);
  header.write('MThd', 0, 'ascii');
  header.writeUInt32BE(6, 4);
  header.writeUInt16BE(1, 8);
  header.writeUInt16BE(totalTracks, 10);
  header.writeUInt16BE(480, 12);
  chunks.push(header);

  const tempoEvents = Buffer.from([
    0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20,
    0x00, 0xff, 0x2f, 0x00,
  ]);
  const tempoChunkHeader = Buffer.alloc(8);
  tempoChunkHeader.write('MTrk', 0, 'ascii');
  tempoChunkHeader.writeUInt32BE(tempoEvents.length, 4);
  chunks.push(tempoChunkHeader, tempoEvents);

  for (let i = 0; i < trackCount; i++) {
    const nameBytes = Buffer.from(`Track ${i + 1}`, 'ascii');
    const pitch = 60 + (i % 12);
    const channel = i % 16;
    const trackEvents = Buffer.concat([
      Buffer.from([0x00, 0xff, 0x03, nameBytes.length]),
      nameBytes,
      Buffer.from([
        0x00, 0x90 | channel, pitch, 0x64,
        0x83, 0x60, 0x80 | channel, pitch, 0x00,
        0x00, 0xff, 0x2f, 0x00,
      ]),
    ]);
    const trkHeader = Buffer.alloc(8);
    trkHeader.write('MTrk', 0, 'ascii');
    trkHeader.writeUInt32BE(trackEvents.length, 4);
    chunks.push(trkHeader, trackEvents);
  }

  return Buffer.concat(chunks);
};

test.beforeEach(async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
  await page.route('https://fonts.gstatic.com/**', route =>
    route.fulfill({ status: 200, contentType: 'font/woff2', body: '' }),
  );
  await page.addInitScript(() => localStorage.clear());
});

test('loads audio and multi-track MIDI, edits/resets BPM, and keeps bottom track color picker inside viewport', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto('/');
  await expect(page.locator('.input-gate')).toBeVisible();

  await uploadBinaryFile(
    page.locator('input[aria-label="Audio file input"]'),
    'test.wav',
    'audio/wav',
    createSilentWavBuffer(0.25),
  );
  await uploadBinaryFile(
    page.locator('input[aria-label="MIDI file input"]'),
    'octa.mid',
    'audio/midi',
    createMultiTrackMidiBuffer(8),
  );

  await expect(page.locator('.input-gate')).toHaveCount(0);
  await expect(page.locator('.track-item')).toHaveCount(8);

  // BPM decimal edit + empty reset back to source BPM (120)
  const bpmInput = page.getByRole('textbox', { name: 'BPM' });
  await expect(bpmInput).toHaveValue('120');
  await setReactInputValue(bpmInput, '148.5');
  await dispatchKeyDown(bpmInput, 'Enter');
  await expect(bpmInput).toHaveValue('148.5');

  await setReactInputValue(bpmInput, '');
  await dispatchKeyDown(bpmInput, 'Enter');
  await expect(bpmInput).toHaveValue('120');

  // Scroll to bottom track, open track 8 color picker, and verify viewport containment
  const lastColorTrigger = page.getByRole('button', { name: 'Change track 8 color' });
  await lastColorTrigger.evaluate(el => el.scrollIntoView({ block: 'nearest' }));
  await clickElement(lastColorTrigger);

  const colorPopup = page.locator('.color-popup--fixed-anchor');
  await expect(colorPopup).toBeVisible();

  const viewport = page.viewportSize()!;
  const initialRect = await colorPopup.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { y: r.top, bottom: r.bottom, height: r.height };
  });
  expect(initialRect.y).toBeGreaterThanOrEqual(0);
  expect(initialRect.bottom).toBeLessThanOrEqual(viewport.height);

  // Expand AdvancedColorEditor via first custom color slot '+' and verify it still fits inside viewport
  await clickElement(colorPopup.locator('.color-custom-swatch.empty').first());
  const advancedEditor = colorPopup.locator('.advanced-color-editor');
  await expect(advancedEditor).toBeVisible();

  const expandedRect = await colorPopup.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { y: r.top, bottom: r.bottom, height: r.height };
  });
  expect(expandedRect.y).toBeGreaterThanOrEqual(0);
  expect(expandedRect.bottom).toBeLessThanOrEqual(viewport.height);

  // Two-stage Escape: 1st Escape closes AdvancedColorEditor only, 2nd Escape closes the color popup
  await dispatchKeyDown(page, 'Escape');
  await expect(advancedEditor).toHaveCount(0);
  await expect(colorPopup).toBeVisible();

  await dispatchKeyDown(page, 'Escape');
  await expect(colorPopup).toHaveCount(0);

  expect(errors).toHaveLength(0);
});

test('preserves Title 2nd line on Enter, supports Chord track add & max-track guard, and handles modal hash navigation & Escape', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto('/');
  await uploadBinaryFile(
    page.locator('input[aria-label="Audio file input"]'),
    'test.wav',
    'audio/wav',
    createSilentWavBuffer(0.25),
  );
  await uploadBinaryFile(
    page.locator('input[aria-label="MIDI file input"]'),
    'duo.mid',
    'audio/midi',
    createMultiTrackMidiBuffer(2),
  );
  await expect(page.locator('.input-gate')).toHaveCount(0);

  // Title 2-line protection: pressing Enter when already 2 lines must not erase the 2nd line
  await clickElement(page.getByRole('button', { name: 'Toggle Title', exact: true }));
  const titleTextarea = page.locator('fieldset.overlay-properties textarea');
  await setReactInputValue(titleTextarea, 'First Line\nSecond Line');
  await expect(titleTextarea).toHaveValue('First Line\nSecond Line');

  const enterPrevented = await titleTextarea.evaluate((el: HTMLTextAreaElement) => {
    el.focus();
    el.setSelectionRange(5, 5);
    const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    return ev.defaultPrevented;
  });
  expect(enterPrevented).toBe(true);
  await expect(titleTextarea).toHaveValue('First Line\nSecond Line');

  // Chord '+' button activation and max-track guard
  await clickElement(page.getByRole('button', { name: 'Toggle Chord Display', exact: true }));
  const chordSelects = page.locator('fieldset.overlay-properties select.track-source-select');
  await expect(chordSelects).toHaveCount(1);

  const addTrackBtn = page.locator('fieldset.overlay-properties .element-add-button');
  await expect(addTrackBtn).toBeVisible();
  await clickElement(addTrackBtn);
  await expect(chordSelects).toHaveCount(2);

  await chordSelects.nth(1).evaluate((el: HTMLSelectElement) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
    setter?.call(el, '1');
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(addTrackBtn).toHaveCount(0);

  // Open Terms modal -> click #privacy link -> close via Escape
  await clickElement(page.getByRole('button', { name: 'Export', exact: true }));
  await clickElement(page.getByRole('button', { name: /^Info/ }));
  await clickElement(page.locator('.info-terms-row button').first());

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const privacyLink = dialog.locator('a[href="#privacy"]');
  if (await privacyLink.count() > 0) {
    await clickElement(privacyLink.first());
    await expect(dialog).toBeVisible();
  }

  await dispatchKeyDown(page, 'Escape');
  await expect(dialog).toHaveCount(0);

  expect(errors).toHaveLength(0);
});
