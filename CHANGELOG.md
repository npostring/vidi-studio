# Changelog

このファイルはGit履歴をユーザー向けの変更単位で整理したものです。`1.0.0`〜`1.1.0`はリポジトリ上で確認できる過去のバージョンを記載し、それ以降は`1.5.0`までの機能追加をマイナーバージョン単位で整理しています。

## 日本語

### [1.5.0] - 2026-08-14

#### 追加

- Fade、Wipe、Irisの画面開始アニメーションを追加。
- N.C.表示、構成音表示、コードの自動検出を追加。
- MuseScoreを参考にしたコード表記、拡張音、臨時記号、分数コードに対応。
- PlaywrightによるE2Eスモークテストを追加。
- シークバー上で開始・終了位置を指定し、その区間だけ映像と音声を書き出せるようにした。

#### 変更

- OverlayのTitle / Chord Displayを仕上げ、位置、色、サイズ、フォント、アニメーションを設定可能にした。
- コード表示とカメラシェイクのトラック選択UIを統一し、番号付き表示に変更。
- Overlayのプロパティ配置、入力サイズ、セクション構成を整理。
- RGB Splitを削除。
- アプリケーションバージョンを1.5.0に更新。

### [1.4.0] - 2026-08-13

- Dust、Sparkles、Cometsのパーティクルモードを追加。
- Post、Camera、ParticlesのFXグループと、フィッシュアイなどのポストエフェクトを追加。
- ノートのブラシストローク、テクスチャアニメーション、太さ調整を追加。
- カスタムプリセットを設定移行で維持できるよう改善。

### [1.3.0] - 2026-08-12

- システムフォント、Google Fonts、日本語フォントの選択に対応。
- Overlay要素のタイポグラフィ、レイアウト、アニメーション設定を追加。
- ノートのリアクション位置、アニメーション量、ビブラート量、ピッチベンド量を設定可能にした。

### [1.2.0] - 2026-08-11

- トラック要素プロパティパネルを追加。
- TitleとChord DisplayのOverlay設定を追加。
- ノートのリアクション位置を設定可能にした。

### [1.1.0] - 2026-08-10

- カスタムカラーセットを追加し、トラック追加時の色順をユーザー設定に対応。
- カラーパレット、HSVカラーエディター、カスタム色スロットを追加。
- カスタムプリセットとカラーセットの保存・削除に対応。
- 左右ペイン幅の保存に対応。
- 既存のプリセットとカラー設定を維持する設定移行を追加。
- 再生コントロールの最大化時自動非表示を廃止し、常時表示に変更。

### [1.0.4] - 2026-05-25

- MIDIを追加する操作を見直し、複数のMIDIファイルを追加できるように変更。
- MIDI追加時のデフォルト速度、ズーム、表示幅を調整。

### [1.0.3] - 2026-04-22

- アスペクト比やズーム変更時のマーカーサイズと表示を修正。
- エラー表示、オフセット刻み、BPM表示を改善。
- 最大化時も再生バーを表示。
- 縦スクロールバーのズーム・センタリングを修正。
- デフォルトのMIDI表示幅を変更。

### [1.0.2] - 2026-04-16

- 動画書き出しを高速化し、Workerのインライン化と動的ロードを追加。
- ビットレート、サイト名、警告表示を調整。
- Camera Shake、残像、パーティクル速度、プレビューとエクスポートの差異を修正。
- メモリ使用量、GPU関連表示、残り時間表示、Androidエクスポートを改善。

### [1.0.1] - 2026-04-13

- デプロイ後のレイアウト、モバイル表示、リダイレクト、OGP、メタタグを修正。
- 中央の発光、ボタンクリック遅延、著作権・ライセンス表記を調整。
- Firefox向けWebM、利用規約、背景画像の扱いを改善。
- モジュレーションホイールの遠近感、動的ロード、書き出しビットレートを調整。

### [1.0.0] - 2026-04-11

- VIDI STUDIOの初期リリース。
- MIDIと音声から音楽動画を作成する基本機能を追加。
- 3カラムUI、全画面表示、トラック操作、ミュート・ソロ、マーカー、再生操作を実装。
- ノート、パーティクル、残像、カメラシェイク、背景、カラー設定を実装。
- プレビュー、動画エクスポート、設定移行の基本機能を実装。

## English

This file organizes the Git history by user-facing change. Versions `1.0.0` through `1.1.0` are based on the historical versions found in the repository; later work is grouped into minor-version milestones up to `1.5.0`.

### [1.5.0] - 2026-08-14

#### Added

- Added Fade, Wipe, and Iris screen entrance animations.
- Added automatic chord detection with N.C. and component-note display.
- Added MuseScore-inspired chord spelling, extensions, accidentals, and slash chords.
- Added Playwright end-to-end smoke tests.
- Added export range handles to select a start and end point on the seek bar and export only that video and audio interval.

#### Changed

- Completed Overlay Title and Chord Display controls for position, color, size, font, and animation.
- Unified track selectors for Chord Display and Camera Shake with numbered labels.
- Refined Overlay property layout, control sizing, and section hierarchy.
- Removed RGB Split.
- Updated the application version to 1.5.0.

### [1.4.0] - 2026-08-13

- Added Dust, Sparkles, and Comets particle modes.
- Added Post, Camera, and Particles FX groups, including post effects such as fisheye.
- Added brush-stroke notes, animated texture variation, and note thickness control.
- Improved migration so custom presets are preserved.

### [1.3.0] - 2026-08-12

- Added system, Google Fonts, and Japanese font selection.
- Added typography, layout, and animation settings for Overlay elements.
- Added configurable note reaction position, animation amount, vibrato amount, and pitch-bend amount.

### [1.2.0] - 2026-08-11

- Added the track element property panel.
- Added Overlay controls for Title and Chord Display.
- Added configurable note reaction position.

### [1.1.0] - 2026-08-10

- Added custom color sets and user-defined track color ordering for newly added tracks.
- Added the color palette, HSV color editor, and custom color slots.
- Added saving and deletion for custom presets and color sets.
- Persisted the left and right pane widths.
- Added settings migration for existing presets and color settings.
- Removed automatic hiding of playback controls in maximized mode; controls remain visible.

### [1.0.4] - 2026-05-25

- Revised MIDI import behavior and added support for multiple MIDI files.
- Tuned the default speed, zoom, and display width when adding MIDI files.

### [1.0.3] - 2026-04-22

- Fixed marker size and display when changing aspect ratio or zoom.
- Improved error display, offset increments, and BPM display.
- Kept the playback bar visible in maximized mode.
- Fixed vertical scrollbar zoom and centering.
- Changed the default MIDI display width.

### [1.0.2] - 2026-04-16

- Improved video export speed with inline workers and dynamic loading.
- Tuned bitrate, site metadata, and warning display.
- Fixed Camera Shake, trails, particle speed, and preview/export differences.
- Improved memory usage, GPU-related display, remaining-time display, and Android export.

### [1.0.1] - 2026-04-13

- Fixed post-deployment layout, mobile display, redirects, OGP, and metadata.
- Tuned the center glow, button-click delay, copyright, and license information.
- Added Firefox WebM support and improved terms and background-image handling.
- Tuned modulation-wheel perspective, dynamic loading, and export bitrate.

### [1.0.0] - 2026-04-11

- Initial VIDI STUDIO release.
- Added the basic workflow for creating music videos from MIDI and audio.
- Implemented the three-column UI, fullscreen mode, track controls, mute/solo, markers, and playback controls.
- Implemented notes, particles, trails, camera shake, backgrounds, and color settings.
- Implemented the basic preview, video export, and settings migration workflows.

### Compatibility notes

- Existing local settings, custom presets, and color sets remain compatible with 1.5.0.
- The settings schema was not changed, so no manual migration is required.
