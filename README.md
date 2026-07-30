# VIDI STUDIO

A browser-based web application for creating and exporting synchronized piano-roll music videos from audio and MIDI files.

[Open VIDI STUDIO](https://app.dozingwhale.net/vidi-studio/)

![VIDI STUDIO](public/ogp.png)

## Features

- Load audio files (MP3, WAV, M4A, OGG, and any other browser-decodable format) and MIDI files (`.mid` / `.midi`)
- Import multiple MIDI files, reorder tracks, and toggle mute/solo per track
- Customize per-track colors, line styles, and marker shapes (including emoji)
- Adjust background color/image, note animations, ripples, particles, and camera reactions
- Apply built-in presets and import/export settings as JSON
- Configure BPM, intro delay, audio offset, pitch range, and time range
- Export videos in `16:9` / `4:3` / `1:1` / `9:16`, short-edge `480p` / `720p` / `1080p`, at `30` / `60` FPS
- Export as MP4 (H.264 / AAC) or WebM (VP9 / Opus)
- English and Japanese UI (auto-selected from browser language settings)

All audio, MIDI, and image analysis as well as video rendering run entirely on your device. Loaded files are never uploaded to or stored on any server. Editor settings are automatically saved in browser Local Storage, while loaded media files and background images are not stored.

## Usage

1. Drop an audio file into the Audio section and a MIDI file into the MIDI section (or select them via the file picker).
2. Review playback in the center preview and timeline.
3. Adjust visuals, synchronization, and output settings from the track list on the left and the Style / Project panels on the right.
4. Click **Export** in the header to render and download the video.

Video export relies on WebCodecs and OffscreenCanvas. On Firefox, MP4 export is not available; use WebM instead. Long, high-resolution, or 60 FPS exports require significant time and memory. A modern desktop browser is recommended for the best experience.

### Keyboard & Mouse Controls

| Action | Description |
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

## Development

### Prerequisites

- Node.js 20.19 or later
- npm

### Setup

```bash
git clone https://github.com/npostring/vidi-studio.git
cd vidi-studio
npm install
npx playwright install chromium
npm run dev
```

Open the URL printed by the Vite dev server in your browser. Production builds assume deployment under the `/vidi-studio/` subpath.

### Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run lint` | Run ESLint |
| `npm run test:unit` | Run unit tests |
| `npm run build` | Type-check with TypeScript and build for production |
| `npm run test:e2e` | Run Playwright E2E tests |
| `npm run preview` | Preview the production build locally |
| `node generate-license-texts.js` | Regenerate third-party license notices for production dependencies |

## Tech Stack

- React 19 + TypeScript
- Vite 8
- PixiJS 8 (preview and WebGL rendering)
- Tone.js MIDI (MIDI parsing)
- Mediabunny + WebCodecs (MP4 / WebM encoding)
- Web Worker + OffscreenCanvas (video export)

## Docker

```bash
docker build -t vidi-studio .
docker run --rm -p 8080:8080 vidi-studio
```

After startup, open `http://localhost:8080/vidi-studio/`. The listening port can be changed via the `PORT` environment variable.

## License

This project is licensed under the [MIT License](LICENSE).
