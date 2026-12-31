<div align="center">

# VIDI STUDIO

**Create and export synchronized piano-roll music videos directly in your browser.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![PixiJS 8](https://img.shields.io/badge/PixiJS-8-E72264)](https://pixijs.com/)

[Launch App](https://www.dozingwhale.net/vidi-studio/) · [Changelog](CHANGELOG_EN.md) · [Issues](https://github.com/npostring/vidi-studio/issues)

<br />

<img src="docs/screenshot.png" alt="VIDI STUDIO editor interface" width="880" />

</div>

---

## Features

- **100% Client-Side & Privacy-First** — Audio decoding, MIDI parsing, WebGL rendering, and MP4/WebM encoding all run locally on your device. Your files are never uploaded to any server.
- **Multi-Track MIDI & Audio Sync** — Load browser-decodable audio (MP3, WAV, M4A, OGG, etc.) alongside one or more `.mid` / `.midi` files, with track reordering, mute/solo, BPM scaling, intro delay, and audio offset controls.
- **Rich Visual Customization** — Per-track colors, custom color palettes & HSV editor, line styles (including brush strokes), marker shapes (including emoji), background colors/images, and title / real-time chord overlays (with Google Fonts support).
- **Motion & Post-Processing FX** — Note animations, ripples, ambient particles (sparkles, comets), camera shake/perspective/fisheye, color grading, and range-based transitions.
- **Presets & Portable Configs** — Built-in visual presets, saved custom presets and color sets, plus JSON settings import/export.
- **Flexible Video Export** — Export full tracks or custom locator ranges in `16:9`, `4:3`, `1:1`, or `9:16` at `480p` / `720p` / `1080p` (short edge) and `30` / `60` FPS to **MP4 (H.264 / AAC)** or **WebM (VP9 / Opus)**.
- **Bilingual UI** — English and Japanese interface, automatically selected from your browser language.

---

## Browser Support

Video export runs in a Web Worker using **WebCodecs** and **OffscreenCanvas**. A modern desktop browser is recommended.

| Browser | MP4 (H.264 / AAC) | WebM (VP9 / Opus) |
| --- | :---: | :---: |
| Chrome / Edge | Supported | Supported |
| Safari | Supported | — |
| Firefox | — | Supported |

> [!TIP]
> Long, high-resolution, or 60 FPS exports can be CPU/GPU- and memory-intensive. If an export takes too long, try lowering the resolution or frame rate, or exporting a shorter locator range.

---

## Quick Start

### Prerequisites

- **Node.js** `20.19+`
- **npm**

### Local Development

```bash
git clone https://github.com/npostring/vidi-studio.git
cd vidi-studio
npm install
npx playwright install chromium # Optional: required only for E2E tests
npm run dev
```

Open the local URL printed by Vite in your browser (production builds assume deployment under the `/vidi-studio/` subpath).

### Cloudflare Workers

```bash
npm run build
npx wrangler deploy
```

`wrangler.jsonc` and `worker.js` serve the built `./dist` assets under `/vidi-studio/` (configured for `www.dozingwhale.net/vidi-studio*`).

### Docker

```bash
docker build -t vidi-studio .
docker run --rm -p 8080:8080 vidi-studio
```

Then open `http://localhost:8080/vidi-studio/`. You can override the listening port via the `PORT` environment variable.

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run lint` | Run ESLint |
| `npm run test:unit` | Run Node unit tests |
| `npm run test:e2e` | Run Playwright E2E tests |
| `npm run build` | Type-check with TypeScript and build for production |
| `npm run verify` | Run `lint`, `test:unit`, `build`, and `test:e2e` |
| `npm run preview` | Preview the production build locally |
| `node generate-license-texts.js` | Regenerate `public/oss-licenses.txt` from production dependencies |

---

## Usage

1. Drop an audio file into **Audio** and a MIDI file into **MIDI** (or use the file picker).
2. Preview playback and adjust the export range on the center timeline.
3. Customize tracks on the left and **Style** / **FX** / **Project** settings on the right.
4. Click **Export** in the top bar to render and download your video.

<details>
<summary><strong>Keyboard &amp; Mouse Shortcuts</strong></summary>

| Input | Action |
| --- | --- |
| `Space` | Play / Pause |
| `←` / `→` | Seek backward / forward by 5 seconds |
| `R` | Toggle repeat |
| `F` | Maximize preview |
| `M` / `S` | Mute / Solo selected track |
| Scroll wheel | Shift visible pitch center |
| `Shift` + Scroll wheel | Seek in 0.5-second steps |
| `Ctrl` / `⌘` + Scroll wheel | Zoom timeline horizontally |
| `Ctrl` / `⌘` + `Shift` + Scroll wheel | Zoom pitch range vertically |

</details>

---

## Architecture

```text
src/
├── core/
│   ├── audio/      # MIDI parsing and WebAudio helpers
│   ├── engine/     # PixiJS 8 renderer, chord detection, overlays, particles, post-processing
│   ├── export/     # Web Worker video export pipeline, WebCodecs capability probing & muxing
│   ├── settings/   # Settings schema, sanitization, and version migration
│   └── config/     # Global rendering and export constants
├── hooks/          # Playback transport, persistence, viewport gestures, and export orchestration
├── components/     # Editor UI panels, color pickers, timeline controls, and modals
├── app/            # Presets, formatters, UI copy, and math utilities
└── utils/          # Shared color, number, pointer, and storage helpers
tests/
├── unit/           # Core engine, MIDI/audio, settings, and export unit tests
└── e2e/            # Playwright smoke and editor workflow tests
```

---

## Tech Stack

- **UI & Build**: React 19, TypeScript 5.9, Vite 8
- **Rendering**: PixiJS 8 (WebGL preview & export)
- **Audio / MIDI**: `@tonejs/midi`, Web Audio API
- **Video Encoding**: Mediabunny, WebCodecs API, OffscreenCanvas, Web Workers
- **Testing**: Node.js Test Runner, Playwright

---

## License

Released under the [MIT License](LICENSE). Third-party production dependency notices are listed in [public/oss-licenses.txt](public/oss-licenses.txt).
