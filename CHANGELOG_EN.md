### [1.7.0] - 2027-01-01

- Added responsive mobile UI support (stacked preview + bottom tab navigation in portrait, two-column layout in landscape, and safe-area insets).
- Improved touch ergonomics across the editor (expanded seekbar touch area, tap-to-edit on number scrubbers, always-visible custom color clear buttons on touch devices, and iOS auto-zoom prevention).
- Replaced HTML5 drag-and-drop track reordering with PointerEvent-based real-time reordering for both desktop and mobile.
- Added landscape fullscreen locking on mobile devices and Screen Wake Lock support during video export.
- Added Cloudflare Workers deployment configuration, migrated hosting to `www.dozingwhale.net`, and optimized OGP/favicon PNG assets.

### [1.6.0] - 2026-12-31

- Released the source code publicly on GitHub under the MIT License.
- Restructured the codebase and added unit test and Playwright E2E test suites.
- Updated application branding assets and favicon.
- Hardened dependency and container security configurations.

### [1.5.5] - 2026-12-06

- Unified video export rendering on WebGL for faster exports and consistent visuals with preview.
- Improved audio playback, codec selection, touch controls, and layout compatibility across browsers including Safari, Firefox, and mobile devices.
- Fixed general bugs around state management, resource cleanup, and race conditions.

### [1.5.4] - 2026-10-04

- Improved seeking and pausing compatibility in exported videos.
- Improved MP4 and WebM playback compatibility.

### [1.5.3] - 2026-09-22

- Added an option to speed up video export when Fisheye is enabled.

### [1.5.2] - 2026-08-23

- Fixed an audio export implementation bug that caused noise and standardized the sample rate at 48 kHz.
- Added an estimated remaining time display during video export.

### [1.5.1] - 2026-08-16

- Added drag-to-move for the entire locator range.
- Fixed the display scale and note positions to match between preview and video export.
- Improved Bloom consistency between preview and exported video.
- Improved chord display to recognize slash chords.
- Added a privacy policy.
- Changed the default font for Overlays to Arial and stopped loading unused Google Fonts.

### [1.5.0] - 2026-08-14

- Added locator range export for exporting only the selected video interval.

### [1.4.0] - 2026-08-13

- Organized FX into `Post`, `Camera`, and `Particles`.
  - Added `Color Grade`, `Transition`, and `Volume Fade` to `Post`.
    - `Color Grade`: Adjusts brightness and saturation.
    - `Transition`: Fades the video at the beginning and end of the locator range.
    - `Volume Fade`: Fades the audio at the beginning and end of the locator range.
  - Added `Fisheye` (lens distortion) to `Camera`.
  - Added `Sparkles` and `Comets` to `Particles`.

### [1.3.0] - 2026-08-12

- Added `Brush Stroke` to the note drawing styles.
- Added advanced note settings for thickness, reaction position, animation amount, vibrato amount, and pitch-bend amount.

### [1.2.0] - 2026-08-11

- Added `Title` and `Chord Display` to `Overlays`.

### [1.1.0] - 2026-08-10

- Added the color palette, custom colors, and HSV color editing.
- Added saving for custom presets and color sets.

### [1.0.4] - 2026-05-25

- Added support for importing multiple MIDI files.
- Tuned the initial speed, zoom, and display width for newly added MIDI files.

### [1.0.3] - 2026-04-22

- Improved marker display when changing the aspect ratio or zoom.
- Improved BPM, offset, and error displays.
- The playback bar now remains visible in maximized mode.
- Improved MIDI display width and vertical scrolling.

### [1.0.2] - 2026-04-16

- Improved video export speed.
- Improved `Shake`, particle behavior, and preview/export consistency.
- Added Android video export support.
- Improved memory usage and export stability.

### [1.0.1] - 2026-04-13

- Improved mobile support and Firefox compatibility.
- Added WebM export support for Firefox.
- Improved background images, modulation-wheel behavior, and visual presentation.
- Updated the terms of use, license, and copyright information.

### [1.0.0] - 2026-04-11

- Released VIDI STUDIO.
