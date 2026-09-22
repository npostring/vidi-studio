export type UiLang = 'ja' | 'en';

export const detectUiLang = (): UiLang => (
  typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ja')
    ? 'ja'
    : 'en'
);

export const UI_TEXT = {
  en: {
    waitingInput: 'Waiting for input…',
    startProject: 'Create Visuals from MIDI',
    gateSubtitle: 'Please load an audio file (mp3 / wav / m4a / ogg) and a MIDI file (.mid / .midi).',
    tracksEmpty: 'Load MIDI',
    tooltipMute: 'Mute',
    tooltipSolo: 'Solo',
    tooltipRepeat: 'Repeat',
    tooltipPlay: 'Play',
    tooltipPause: 'Pause',
    tooltipMuteAudio: 'Mute',
    tooltipUnmuteAudio: 'Unmute',
    fxHidden: 'FX parameters are hidden for now. Re-enable after redesign.',
    statusInvalidAudio: 'Please drop/select a valid audio file',
    statusInvalidMidi: 'Please drop/select a valid MIDI file (.mid/.midi)',
    statusPlaybackBlocked: 'Playback blocked. Click again.',
    statusMidiParseError: 'Error parsing MIDI',
    statusExportNeedsInputs: 'Audio and MIDI required for export!',
    statusDecodingAudio: 'Decoding audio…',
    statusExportComplete: 'Export complete!',
    statusSavedSettingsCleared: 'Saved settings cleared',
    statusAppliedColorAll: 'Applied selected color to all tracks',
    statusAppliedMarkerAll: 'Applied selected marker shape to all tracks',
    statusBgLoadFailed: 'BG load failed',
    statusAudioLoaded: (name: string) => `Audio: ${name}`,
    statusMidiLoaded: (name: string, notes: number) => `MIDI: ${name} (${notes} notes)`,
    statusBgLoaded: (name: string) => `BG: ${name}`,
    statusExportError: (message: string) => `Export Error: ${message}`,
    errorDialogTitle: 'An error occurred',
    errorDialogClose: 'Close',
    errorDialogDetails: 'Details',
    errorDialogContext: (context: string) => `Context: ${context}`,
    statusPreset: (name: string) => `Preset: ${name}`,
    statusColorSet: (name: string) => `Track color set: ${name}`,
    toastUploaded: (name: string) => `${name} uploaded.`,
    mobileDesktopRecommended: 'For the best performance and experience, please use a desktop browser.',
    infoSection: 'Info',
    infoTermsTitle: 'Terms of Service',
    infoPrivacyTitle: 'Privacy Policy',
    infoChangelogTitle: 'Changelog',
    infoTermsBody: `Last updated: August 27, 2026

These Terms of Service define the usage conditions of "VIDI STUDIO" (hereinafter referred to as "the service"). By using the service, users are deemed to have agreed to these terms.

### 1. Service overview
VIDI STUDIO is a browser-based tool that analyzes MIDI, audio, and background image data provided by the user and generates video. Details of data handling are provided in the [Privacy Policy](#privacy).

### 2. User content and publication
1. Users may load MIDI, audio, and background image data into the service to generate video for personal enjoyment.
2. When publishing or transmitting generated videos to YouTube, social media, or other services for non-commercial purposes, users do so at their own judgment and responsibility.
3. When using or publishing generated videos for commercial purposes, including monetization on YouTube, users must own or have legitimate permission to use the rights to the music, MIDI data, audio data, and background images contained in the video.
4. Users may edit, process, convert videos generated using the service.

### 3. Credit notation
Credit notation of the service name, URL, or other service information in videos created using the service is optional.

### 4. Disclaimer
1. The developer makes no guarantees regarding the accuracy, completeness, or suitability for a particular purpose of the functions provided by the service.
2. The developer shall not be held responsible for damages incurred by the user, including data loss, terminal failure, or trouble with third parties, due to use of the service.
3. If a copyright or other dispute occurs with a third party due to a video created or published using the service, the user shall resolve it at their own responsibility and expense.

### 5. Prohibited uses
Users must not engage in the following acts when using the service.
* Acts that violate laws, public order and morals, or these terms.
* Acts that may interfere with the operation of the service.

### 6. Changes to these terms
1. The developer may change these terms without prior notice.
2. Changed terms take effect when they are posted on the service.

### 7. Third-party licenses
This software uses libraries from third parties. For detailed license and copyright notices, please refer to [oss-licenses.txt](oss-licenses.txt).

---
Supplementary Provisions
Enacted: April 13, 2026`,
    infoPrivacyBody: `Last updated: August 16, 2026

### 1. Data processed in the browser
MIDI, audio, and background image files are processed in the user's browser for preview and export. These files are not sent to or stored on VIDI STUDIO's servers.

### 2. LocalStorage
Settings, custom presets, custom color sets, volume, and pane widths may be stored in the browser's local storage. This data remains in the browser and can be removed through the app's saved-settings controls or the browser settings.

### 3. Google Fonts
When a Google font is selected for an overlay, the browser requests the font stylesheet and font files from Google Fonts. Google may process those requests under its [Privacy Policy](https://policies.google.com/privacy).

### 4. Changes to this policy
This policy may be updated when the service's data handling changes. Changed policies take effect when they are posted on the service.

---
Supplementary Provisions
Enacted: August 16, 2026`,
  },
  ja: {
    waitingInput: '入力待機中…',
    startProject: 'MIDIから映像を生成',
    gateSubtitle: '音声ファイル（mp3 / wav / m4a / ogg）とMIDIファイル（.mid / .midi）を読み込んでください。',
    tracksEmpty: 'MIDIを読み込んでください',
    tooltipMute: 'ミュート',
    tooltipSolo: 'ソロ',
    tooltipRepeat: 'リピート',
    tooltipPlay: '再生',
    tooltipPause: '一時停止',
    tooltipMuteAudio: 'ミュート',
    tooltipUnmuteAudio: 'ミュート解除',
    fxHidden: 'FXパラメータは現在非表示です。再設計後に再有効化します。',
    statusInvalidAudio: '有効な音声ファイルをドロップまたは選択してください',
    statusInvalidMidi: '有効なMIDIファイル(.mid/.midi)をドロップまたは選択してください',
    statusPlaybackBlocked: '再生がブロックされました。もう一度クリックしてください。',
    statusMidiParseError: 'MIDIの解析に失敗しました',
    statusExportNeedsInputs: '書き出しにはAudioとMIDIの両方が必要です',
    statusDecodingAudio: '音声をデコード中…',
    statusExportComplete: '書き出し完了',
    statusSavedSettingsCleared: '保存済み設定をクリアしました',
    statusAppliedColorAll: '選択中の色を全トラックに適用しました',
    statusAppliedMarkerAll: '選択中のマーカー形状を全トラックに適用しました',
    statusBgLoadFailed: '背景画像の読み込みに失敗しました',
    statusAudioLoaded: (name: string) => `音声: ${name}`,
    statusMidiLoaded: (name: string, notes: number) => `MIDI: ${name} (${notes}ノート)`,
    statusBgLoaded: (name: string) => `背景: ${name}`,
    statusExportError: (message: string) => `書き出しエラー: ${message}`,
    errorDialogTitle: 'エラーが発生しました',
    errorDialogClose: '閉じる',
    errorDialogDetails: '詳細',
    errorDialogContext: (context: string) => `発生箇所: ${context}`,
    statusPreset: (name: string) => `プリセット: ${name}`,
    statusColorSet: (name: string) => `トラックカラーセット: ${name}`,
    toastUploaded: (name: string) => `${name}がアップロードされました`,
    mobileDesktopRecommended: '最適なパフォーマンスのため、PCブラウザからご利用ください。',
    infoSection: '情報',
    infoTermsTitle: '利用規約',
    infoPrivacyTitle: 'プライバシーポリシー',
    infoChangelogTitle: '変更履歴',
    infoTermsBody: `最終更新日: 2026年9月22日

本規約は、本サービス「VIDI STUDIO」（以下「本サービス」）の利用条件を定めるものです。利用者は、本サービスを利用することで、本規約に同意したものとみなされます。

### 1. 本サービスの概要
本サービスは、利用者が提供するMIDIデータ・音声データ・背景画像をブラウザ上で解析し、映像を生成するツールです。データの取り扱いについては、[プライバシーポリシー](#privacy)に定めます。

### 2. データの利用と公開
1. 利用者は、個人的に楽しむ目的で、MIDIデータ・音声データ・背景画像を本サービスに読み込ませて映像を生成できます。
2. 生成した動画をYouTubeやSNSなどへ**非商用目的**で公開・送信する場合、利用者は自己の判断と責任において行うものとします。
3. 生成した動画を**商用目的**（YouTube等での収益化を含みます）で利用・公開する場合、利用者は、動画に含まれる音楽、MIDIデータ、音声データ、背景画像の著作権その他の権利を自ら有しているか、権利者から正当な許諾を得ていなければなりません。
4. 利用者は、本サービスで生成した動画を、必要に応じて編集、加工、変換できます。

### 3. クレジット表記
本サービスを利用して作成された動画へのサービス名、URL、その他のサービス情報のクレジット表記は任意です。

### 4. 免責事項
1. 開発者は、本サービスの機能の正確性、完全性、および特定の目的への適合性について保証しません。
2. 本サービスの利用により生じた損害（データの消失、端末の不具合、第三者とのトラブル等）について、開発者は責任を負いません。
3. 本サービスを利用して作成・公開した動画に起因して第三者との紛争が生じた場合、利用者は自己の責任と費用において解決するものとします。

### 5. 禁止事項
利用者は、本サービスの利用にあたり、以下の行為を行ってはなりません。
* 法令、公序良俗、または本規約に違反する行為。
* 本サービスの運営を妨害するおそれのある行為。

### 6. 規約の変更
1. 開発者は、事前の通知なく本規約を変更できます。
2. 変更後の規約は、本サービス上に掲示された時点から効力を生じます。

### 7. サードパーティ・ライブラリの著作権表示
本ソフトウェアは、サードパーティ製ライブラリを使用しています。詳細なライセンスおよび著作権表示については、[oss-licenses.txt](oss-licenses.txt)をご確認ください。

---
附則
2026年4月13日 制定`,
    infoPrivacyBody: `最終更新日: 2026年8月16日

### 1. ブラウザ内で処理するデータ
MIDI・音声・背景画像のファイルは、プレビューと書き出しのために利用者のブラウザ内で処理されます。これらのファイルは利用者のブラウザ内で処理され、当サービスのサーバーには送信または保存されません。

### 2. LocalStorage（ローカルストレージ）の利用について
設定、カスタムプリセット、カスタムカラーセット、音量、ペイン幅などがブラウザのLocalStorage（ローカルストレージ）に保存されることがあります。これらのデータは利用者のブラウザ内に保持され、アプリの保存済み設定の操作またはブラウザの設定から削除できます。

### 3. Google Fonts（Googleフォント）の利用について
オーバーレイでGoogle Fonts（Googleフォント）を選択すると、ブラウザからGoogle Fontsへフォントのスタイルシートとフォントファイルのリクエストが送信されます。Googleはこれらのリクエストを[プライバシーポリシー](https://policies.google.com/privacy)に基づいて処理する場合があります。

### 4. プライバシーポリシーの変更
サービスのデータ取り扱いに変更がある場合、このポリシーを更新します。改定後のポリシーは、本サービス上に掲示された時点から効力を生じます。

---
附則
2026年8月16日 制定`,
  },
} as const;

export type UiText = (typeof UI_TEXT)[UiLang];
