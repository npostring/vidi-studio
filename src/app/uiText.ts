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
    tooltipResetTrackState: 'Clears all mute and solo states.',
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
    statusSettingsExported: 'Settings exported',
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
    statusSettingsImported: (name: string) => `Settings imported: ${name}`,
    statusSettingsImportError: (message: string) => `Settings import error: ${message}`,
    statusSettingsExportError: (message: string) => `Settings export error: ${message}`,
    toastUploaded: (name: string) => `${name} uploaded.`,
    mobileDesktopRecommended: 'For the best performance and experience, please use a desktop browser.',
    infoSection: 'Info',
    infoTermsTitle: 'Terms of Service',
    infoTermsBody: `This term defines the usage conditions of this service "VIDI STUDIO" (hereinafter referred to as "the service"). By using this service, users are deemed to have agreed to all the contents of these terms.

**Article 1 (Overview)**
1. This service is a tool that analyzes MIDI and audio data provided by the user in the browser and generates video.
2. Data processing in this service is performed within the user's terminal (client side), and loaded data is never sent to or stored on the developer's server.

**Article 2 (Responsibility for Data Use and Public Disclosure)**
1. Users can load any MIDI and audio data into this service to generate video for the purpose of personal enjoyment (private use).
2. When publishing or transmitting generated videos to YouTube, SNS, etc., for non-commercial purposes, the user shall do so based on their own judgment and responsibility.
3. When using or publishing generated videos for commercial purposes (including monetization on YouTube, etc.), the user must own the copyright or other rights to the music, MIDI data, and audio data contained in the video, or have obtained legitimate permission from the right holder.

**Article 3 (Credit Notation)**
Credit notation of the service name (listing the URL, etc.) for videos created using this service is optional.

**Article 4 (Disclaimer)**
1. The developer makes no guarantees regarding the accuracy, completeness, or suitability for a particular purpose of the functions provided by this service.
2. The developer shall not be held responsible for any damages incurred by the user (data loss, terminal failure, trouble with third parties, etc.) due to the use of this service.
3. If a dispute such as copyright infringement occurs with a third party due to a video created or published by the user using this service, regardless of whether it is commercial or non-commercial, the user shall resolve it at their own responsibility and expense, and the developer shall be held harmless.

**Article 5 (Prohibited Items)**
Users must not engage in the following acts when using this service.
* Acts that violate laws, public order and morals, or these terms.
* Acts that may interfere with the operation of this service.

**Article 6 (Changes to Terms)**
1. The developer may change these terms without prior notice.
2. The changed terms shall take effect from the time they are posted on this service.

---
### Third-party Licenses
This software uses libraries from the following third parties. For detailed license and copyright notices, please refer to the link below.

* [oss-licenses.txt](oss-licenses.txt)

---
Supplementary Provisions
Enacted April 13, 2026`,
  },
  ja: {
    waitingInput: '入力待機中…',
    startProject: 'MIDIから映像を生成',
    gateSubtitle: '音声ファイル（mp3 / wav / m4a / ogg）とMIDIファイル（.mid / .midi）を読み込んでください。',
    tracksEmpty: 'MIDIを読み込んでください',
    tooltipResetTrackState: 'すべてのミュートとソロを解除します。',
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
    statusSettingsExported: '設定をエクスポートしました',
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
    statusSettingsImported: (name: string) => `設定を読み込みました: ${name}`,
    statusSettingsImportError: (message: string) => `設定読み込みエラー: ${message}`,
    statusSettingsExportError: (message: string) => `設定エクスポートエラー: ${message}`,
    toastUploaded: (name: string) => `${name}がアップロードされました`,
    mobileDesktopRecommended: '最適なパフォーマンスのため、PCブラウザからご利用ください。',
    infoSection: '情報',
    infoTermsTitle: '利用規約',
    infoTermsBody: `本規約は、本サービス「VIDI STUDIO」（以下「本サービス」）の利用条件を定めるものです。利用者は、本サービスを利用することで、本規約のすべての内容に同意したものとみなされます。

**第1条（本サービスの概要）**
1. 本サービスは、利用者が提供するMIDIデータ・音声データ・画像データをブラウザ上で解析し、映像を生成するツールです。
2. 本サービスにおけるデータの処理は利用者の端末内（クライアントサイド）で行われ、読み込まれたデータが開発者のサーバーに送信・保存されることはありません。

**第2条（データの利用と公開の責任）**
1. 利用者は、個人的に楽しむ目的（私的利用）において、任意のMIDIデータ・音声データ・画像データを本サービスに読み込ませて映像を生成することができます。
2. 生成された動画を**非商用目的**でYouTubeやSNS等へ公開・送信する場合、利用者は自己の判断と責任においてこれを行うものとします。
3. 生成された動画を**商用目的**（YouTube等での収益化を含みます）で利用・公開する場合、利用者は、当該動画に含まれるMIDIデータ、音声データ、画像データの著作権その他の権利を自ら有しているか、または権利者から正当な許諾を得ていなければなりません。

**第3条（クレジット表記）**
本サービスを利用して作成された動画に対するクレジット表記（サービス名、作者名、URLの記載等）は任意です。

**第4条（免責事項）**
1. 開発者は、本サービスが提供する機能の正確性、完全性、および特定の目的への適合性について、一切の保証を行いません。
2. 本サービスの利用により利用者に生じた損害（データの消失、端末の不具合、第三者とのトラブル等）について、開発者は一切の責任を負いません。
3. 利用者が本サービスを利用して作成・公開した動画に起因して、第三者との間で著作権侵害等の紛争が生じた場合、商用・非商用を問わず、利用者は自己の責任と費用においてこれを解決するものとし、開発者を免責するものとします。

**第5条（禁止事項）**
利用者は、本サービスの利用にあたり、以下の行為を行ってはなりません。
* 法令、公序良俗、または本規約に違反する行為。
* 本サービスの運営を妨害するおそれのある行為。

**第6条（規約の変更）**
1. 開発者は、事前の通知なく本規約を変更できるものとします。
2. 変更後の規約は、本サービス上に掲示された時点から効力を生じるものとします。

---
### サードパーティ・ライブラリの著作権表示
本ソフトウェアは、以下のサードパーティ製ライブラリを使用しています。詳細なライセンスおよび著作権表示については、以下のリンクよりご確認いただけます。

* [oss-licenses.txt](oss-licenses.txt)

---
附則
2026年4月13日 制定`,
  },
} as const;

export type UiText = (typeof UI_TEXT)[UiLang];
