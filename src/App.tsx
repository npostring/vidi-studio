import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import './App.css'
import EmojiPicker, { EmojiStyle, Theme, type EmojiClickData } from 'emoji-picker-react'
import { VidiRenderer } from './core/engine/VidiRenderer'
import { MidiParser } from './core/audio/MidiParser'
import type { MidiData } from './core/audio/MidiParser'
import type { MarkerShape, NoteAnimationStyle, NoteLineStyle, PreviewRenderOptions } from './core/engine/renderOptions'
import { SETTINGS_STORAGE_KEY, type AspectPreset, type ExportFps, type PersistedSettingsV4, type SettingsTab, type ShortEdgeResolution, type TrackSetting } from './core/settings/settingsSchema'
import { buildPersistedSettingsV4, migratePersistedSettings } from './core/settings/migrateSettings'

const TRACK_COLORS_UI = [
  0x06b6d4, 0xf97316, 0x8b5cf6, 0x22c55e,
  0xec4899, 0x3b82f6, 0xeab308, 0xef4444,
  0x14b8a6, 0xd946ef, 0x84cc16, 0xf43f5e,
  0x0ea5e9, 0xa855f7, 0xfb923c, 0xe11d48,
];

const COLOR_PICKER_PALETTE = [
  0x06b6d4, 0x22d3ee, 0x0ea5e9, 0x3b82f6,
  0x6366f1, 0x8b5cf6, 0xa855f7, 0xd946ef,
  0xec4899, 0xf43f5e, 0xef4444, 0xf97316,
  0xfb923c, 0xeab308, 0x84cc16, 0x22c55e,
];

const BG_PALETTE = [
  0x0c111d, 0x000000, 0x1e293b, 0x0f172a,
  0x111827, 0x18181b, 0x27272a, 0x020617,
  0x38bdf8, 0x22d3ee, 0x818cf8, 0xa78bfa,
  0xf472b6, 0xfb7185, 0xfbbf24, 0x4ade80,
];

const toHexColor = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
type UiLang = 'ja' | 'en';
type InspectorSectionId =
  | 'style_appearance'
  | 'style_background'
  | 'fx_camera'
  | 'project_sync'
  | 'project_screen'
  | 'project_storage';

type ScrubPreview = {
  introDelay?: number;
  offsetTime?: number;
  perspectiveAmount?: number;
  noteRoundness?: number;
  backgroundImageOpacity?: number;
  cameraReactionPunch?: number;
  cameraReactionShake?: number;
  ambientParticleAmount?: number;
  ambientParticleSize?: number;
  ambientDriftSpeed?: number;
  ambientOpacity?: number;
  bloomIntensity?: number;
  bloomRadius?: number;
};

const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 720;
const PREVIEW_BASE_ASPECT = 16 / 9;
const MAX_CONTROL_HIDE_DELAY_MS = 2500;
const PREVIEW_CLICK_DELAY_MS = 300;
const DEFAULT_VOLUME = 1.0;
const APP_VERSION = '0.0.0';
const VOLUME_STORAGE_KEY = 'vidi.volume.v1';
const MUTE_STORAGE_KEY = 'vidi.muted.v1';
const FALLBACK_MAX_BG_TEXTURE_SIZE = 4096;
const ASPECT_PRESETS: Record<AspectPreset, { ratio: number; width: number; height: number }> = {
  '16:9': { ratio: 16 / 9, width: 1920, height: 1080 },
  '4:3': { ratio: 4 / 3, width: 1440, height: 1080 },
  '1:1': { ratio: 1, width: 1080, height: 1080 },
  '9:16': { ratio: 9 / 16, width: 1080, height: 1920 },
};
const SHORT_EDGE_PRESETS: ShortEdgeResolution[] = [480, 720, 1080];
const EXPORT_BITRATE_PRESETS = [8, 14, 20] as const;
const EXPORT_FPS_PRESETS: ExportFps[] = [30, 60];
const EXPORT_QUALITY_LABELS = {
  8: 'LOW',
  14: 'MIDDLE',
  20: 'HIGH',
} as const;

type PresetKey =
  | 'default'
  | 'neon_pulse'
  | 'mystic_violet'
  | 'lofi_tape'
  | 'aurora_flow'
  | 'minimal_mono'
  | 'candy_orbit'
  | 'ink_drop'
  | 'morning_sky';
type PresetMenuKey = PresetKey | 'custom';
type PresetDef = {
  label: string;
  labelJa: string;
  options: Partial<PreviewRenderOptions>;
  palette?: number[];
  markerShape?: MarkerShape;
};

const PRESET_ORDER: PresetKey[] = [
  'default',
  'neon_pulse',
  'mystic_violet',
  'lofi_tape',
  'aurora_flow',
  'minimal_mono',
  'ink_drop',
  'morning_sky',
  'candy_orbit',
];

const PRESET_RESET_OPTIONS: Partial<PreviewRenderOptions> = {
  noteLineStyle: 'solid',
  noteRippleStyle: 'ring',
  noteAnimationStyle: 'sink',
  noteRoundness: 0,
  bloomEnabled: false,
  bloomIntensity: 0.5,
  bloomRadius: 25,
  ambientEnabled: false,
  ambientDirection: 'right_left',
  ambientParticleAmount: 120,
  ambientParticleSize: 1.5,
  ambientDriftSpeed: 0.6,
  ambientOpacity: 0.5,
  ambientParticleColor: 0xffffff,
  perspectiveAmount: 0.5,
  showPlayheadLine: false,
  playheadColor: 0xffffff,
};

const PRESET_DEFS: Record<PresetKey, PresetDef> = {
  default: {
    label: 'Default',
    labelJa: 'Default',
    options: {
      backgroundColor: 0x0c111d,
      noteLineStyle: 'solid',
      noteRippleStyle: 'ring',
      noteAnimationStyle: 'sink',
      noteRoundness: 0,
      bloomEnabled: false,
      bloomIntensity: 0.5,
      bloomRadius: 25,
      ambientEnabled: false,
      ambientDirection: 'right_left',
      ambientParticleAmount: 120,
      ambientParticleSize: 1.5,
      ambientDriftSpeed: 0.6,
      ambientOpacity: 0.5,
      ambientParticleColor: 0xffffff,
      perspectiveAmount: 0.5,
    },
    palette: TRACK_COLORS_UI,
    markerShape: 'diamond',
  },
  neon_pulse: {
    label: 'Neon Pulse',
    labelJa: 'Neon Pulse',
    options: {
      backgroundColor: 0x050a18,
      noteLineStyle: 'gradient',
      noteRippleStyle: 'ring',
      noteAnimationStyle: 'sink',
      noteRoundness: 1,
      bloomEnabled: true,
      bloomIntensity: 0.78,
      bloomRadius: 28,
      ambientEnabled: false,
      perspectiveAmount: 0.56,
    },
    palette: [0x22d3ee, 0x60a5fa, 0xe879f9, 0xf43f5e, 0x06b6d4, 0xa78bfa, 0xf472b6, 0xfb7185],
    markerShape: 'diamond',
  },
  mystic_violet: {
    label: 'Mystic Violet',
    labelJa: 'Mystic Violet',
    options: {
      backgroundColor: 0x10061a,
      noteLineStyle: 'outline',
      noteRippleStyle: 'spark',
      noteAnimationStyle: 'stretch',
      noteRoundness: 0.6,
      bloomEnabled: false,
      bloomIntensity: 0.34,
      bloomRadius: 16,
      ambientEnabled: false,
      perspectiveAmount: 0.62,
    },
    palette: [0xa78bfa, 0xc084fc, 0xe879f9, 0x9333ea, 0x8b5cf6, 0xd946ef, 0x7c3aed, 0xf0abfc],
    markerShape: 'heart',
  },
  lofi_tape: {
    label: 'Lo-Fi Tape',
    labelJa: 'Lo-Fi Tape',
    options: {
      backgroundColor: 0x1a1420,
      noteLineStyle: 'solid',
      noteRippleStyle: 'none',
      noteAnimationStyle: 'sink',
      noteRoundness: 0.85,
      bloomEnabled: false,
      bloomIntensity: 0.3,
      bloomRadius: 14,
      showPlayheadLine: true,
      playheadColor: 0xfde68a,
      ambientEnabled: false,
      perspectiveAmount: 0.3,
    },
    palette: [0xfbbf24, 0xf59e0b, 0xfb7185, 0xfda4af, 0xc084fc, 0xa78bfa, 0xfdba74, 0xe879f9],
    markerShape: 'heart',
  },
  aurora_flow: {
    label: 'Aurora Flow',
    labelJa: 'Aurora Flow',
    options: {
      backgroundColor: 0x041123,
      noteLineStyle: 'gradient',
      noteRippleStyle: 'flare',
      noteAnimationStyle: 'sink',
      noteRoundness: 1,
      bloomEnabled: false,
      bloomIntensity: 0.36,
      bloomRadius: 16,
      ambientEnabled: true,
      ambientDirection: 'right_left',
      ambientParticleAmount: 96,
      ambientParticleSize: 1.2,
      ambientDriftSpeed: 0.42,
      ambientOpacity: 0.5,
      ambientParticleColor: 0x9de8ff,
      perspectiveAmount: 0.8,
    },
    palette: [0x86efac, 0x22c55e, 0x16a34a, 0x4ade80, 0x84cc16, 0x10b981, 0xa7f3d0, 0x65a30d],
    markerShape: 'diamond',
  },
  minimal_mono: {
    label: 'Minimal Mono',
    labelJa: 'Minimal Mono',
    options: {
      backgroundColor: 0x0a0c12,
      noteLineStyle: 'solid',
      noteRippleStyle: 'none',
      noteAnimationStyle: 'sink',
      noteRoundness: 0.45,
      bloomEnabled: false,
      bloomIntensity: 0.2,
      bloomRadius: 10,
      ambientEnabled: false,
      perspectiveAmount: 0.46,
    },
    palette: [0xe5e7eb, 0xd1d5db, 0x9ca3af, 0x6b7280, 0xf3f4f6, 0x4b5563, 0xcbd5e1, 0x94a3b8],
    markerShape: 'none',
  },
  candy_orbit: {
    label: 'Candy Pop',
    labelJa: 'Candy Pop',
    options: {
      backgroundColor: 0xffe9f5,
      noteLineStyle: 'dashed',
      noteRippleStyle: 'none',
      noteAnimationStyle: 'sink',
      markerEmoji: '🍬',
      noteRoundness: 1,
      bloomEnabled: false,
      bloomIntensity: 0.25,
      bloomRadius: 12,
      ambientEnabled: false,
      perspectiveAmount: 0.48,
    },
    palette: [0xff5fa8, 0xff8ec8, 0xc39bff, 0x8aa6ff, 0x52d7c6, 0x82d667, 0xffbf69, 0xff8f8f],
    markerShape: 'emoji',
  },
  ink_drop: {
    label: 'Ink Drop',
    labelJa: 'Ink Drop',
    options: {
      backgroundColor: 0xffffff,
      noteLineStyle: 'solid',
      noteRippleStyle: 'none',
      noteAnimationStyle: 'stretch',
      noteRoundness: 0.2,
      bloomEnabled: false,
      bloomIntensity: 0.2,
      bloomRadius: 10,
      ambientEnabled: false,
      perspectiveAmount: 0,
      showPlayheadLine: true,
      playheadColor: 0x111111,
    },
    palette: [0x111111, 0x111111, 0x111111, 0x111111, 0x111111, 0x111111, 0x111111, 0x111111],
    markerShape: 'diamond',
  },
  morning_sky: {
    label: 'Morning Sky',
    labelJa: 'Morning Sky',
    options: {
      backgroundColor: 0xffffff,
      noteLineStyle: 'gradient',
      noteRippleStyle: 'ring',
      noteAnimationStyle: 'sink',
      noteRoundness: 0.92,
      bloomEnabled: false,
      bloomIntensity: 0.2,
      bloomRadius: 10,
      ambientEnabled: true,
      ambientDirection: 'right_left',
      ambientParticleAmount: 78,
      ambientParticleSize: 1.0,
      ambientDriftSpeed: 0.34,
      ambientOpacity: 0.38,
      ambientParticleColor: 0x93c5fd,
      perspectiveAmount: 0.46,
      showPlayheadLine: true,
      playheadColor: 0x60a5fa,
    },
    palette: [0x38bdf8, 0x60a5fa, 0x22d3ee, 0x0ea5e9, 0x818cf8, 0x93c5fd, 0x67e8f9, 0x2563eb],
    markerShape: 'diamond',
  },
};

const toEven = (n: number) => Math.max(2, Math.round(n / 2) * 2);
const getExportSize = (aspect: AspectPreset, shortEdge: ShortEdgeResolution) => {
  const ratio = ASPECT_PRESETS[aspect]?.ratio ?? (16 / 9);
  if (ratio >= 1) {
    const height = toEven(shortEdge);
    const width = toEven(height * ratio);
    return { width, height };
  }
  const width = toEven(shortEdge);
  const height = toEven(width / ratio);
  return { width, height };
};

let cachedMaxTextureSize: number | null = null;

const getMaxBackgroundTextureSize = () => {
  if (cachedMaxTextureSize !== null) return cachedMaxTextureSize;
  if (typeof document === 'undefined') return FALLBACK_MAX_BG_TEXTURE_SIZE;
  const canvas = document.createElement('canvas');
  const gl = (
    canvas.getContext('webgl2')
    || canvas.getContext('webgl')
    || canvas.getContext('experimental-webgl')
  ) as WebGL2RenderingContext | WebGLRenderingContext | null;
  const maxTextureSize = gl?.getParameter(gl.MAX_TEXTURE_SIZE);
  cachedMaxTextureSize = (
    typeof maxTextureSize === 'number'
    && Number.isFinite(maxTextureSize)
    && maxTextureSize > 0
  )
    ? maxTextureSize
    : FALLBACK_MAX_BG_TEXTURE_SIZE;
  return cachedMaxTextureSize;
};

const resizeBitmapForPreview = async (bitmap: ImageBitmap, maxTextureSize: number) => {
  if (bitmap.width <= maxTextureSize && bitmap.height <= maxTextureSize) return bitmap;

  const scale = Math.min(maxTextureSize / bitmap.width, maxTextureSize / bitmap.height);
  const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(targetWidth, targetHeight)
    : Object.assign(document.createElement('canvas'), { width: targetWidth, height: targetHeight });
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Failed to create a 2D canvas for background resize');
  }
  ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  bitmap.close();
  return createImageBitmap(canvas);
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

type NumberScrubberProps = {
  label: string;
  tooltip?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  digits?: number;
  defaultValue?: number;
  disabled?: boolean;
  compact?: boolean;
  onPreview: (next: number) => void;
  onCommit: (next: number) => void;
};

function NumberScrubber({
  label,
  tooltip,
  value,
  min,
  max,
  step,
  unit = '',
  digits = 2,
  defaultValue,
  disabled = false,
  compact = false,
  onPreview,
  onCommit,
}: NumberScrubberProps) {
  const [editing, setEditing] = useState(false);
  const [editingText, setEditingText] = useState('');
  const dragRef = useRef<{
    startX: number;
    startValue: number;
    latest: number;
    dragWidth: number;
    range: number;
  } | null>(null);

  const snap = (raw: number) => {
    const clamped = clamp(raw, min, max);
    const snapped = Math.round(clamped / step) * step;
    return clamp(+snapped.toFixed(6), min, max);
  };
  const fillPct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const gaugeStyle = {
    '--gauge-fill': `${clamp(fillPct, 0, 100)}%`,
  } as React.CSSProperties;

  const startDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const resetValue = defaultValue ?? value;
      onPreview(resetValue);
      onCommit(resetValue);
      return;
    }
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const dragWidth = Math.max(e.currentTarget.getBoundingClientRect().width, 1);
    dragRef.current = {
      startX: e.clientX,
      startValue: value,
      latest: value,
      dragWidth,
      range: Math.max(max - min, step),
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const deltaX = ev.clientX - dragRef.current.startX;
      const mul = ev.shiftKey ? 10 : 1;
      const delta = (deltaX / dragRef.current.dragWidth) * dragRef.current.range * mul;
      const next = snap(dragRef.current.startValue + delta);
      dragRef.current.latest = next;
      onPreview(next);
    };

    const onUp = () => {
      const latest = dragRef.current?.latest ?? value;
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onBlur);
      onCommit(latest);
    };
    const onCancel = () => {
      console.warn('[listener cleanup anomaly] scrubber drag finalized via pointercancel');
      onUp();
    };
    const onBlur = () => {
      console.warn('[listener cleanup anomaly] scrubber drag finalized via blur');
      onUp();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
    window.addEventListener('pointercancel', onCancel, { once: true });
    window.addEventListener('blur', onBlur, { once: true });
  };

  const startEdit = () => {
    if (disabled) return;
    setEditingText(String(value));
    setEditing(true);
  };

  const commitEdit = () => {
    const parsed = Number.parseFloat(editingText);
    const next = Number.isFinite(parsed) ? snap(parsed) : value;
    onPreview(next);
    onCommit(next);
    setEditing(false);
  };

  return (
    <div className={`inspector-field${compact ? ' inspector-field--row' : ''}`}>
      <span className="inspector-label" title={tooltip}>{label}</span>
      {editing ? (
        <input
          className="scrubber-input scrubber-gauge"
          style={gaugeStyle}
          disabled={disabled}
          autoFocus
          value={editingText}
          onChange={e => setEditingText(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={e => {
            if (e.key === 'Enter') commitEdit();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <button
          className="scrubber-display scrubber-gauge"
          style={gaugeStyle}
          disabled={disabled}
          onPointerDown={startDrag}
          onDoubleClick={startEdit}
          title={tooltip ?? "Drag to adjust value"}
        >
          {value.toFixed(digits)}{unit}
        </button>
      )}
    </div>
  );
}

const detectUiLang = (): UiLang => (
  typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('ja')
    ? 'ja'
    : 'en'
);

const UI_TEXT = {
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
    statusPreset: (name: string) => `Preset: ${name}`,
    statusSettingsImported: (name: string) => `Settings imported: ${name}`,
    statusSettingsImportError: (message: string) => `Settings import error: ${message}`,
    statusSettingsExportError: (message: string) => `Settings export error: ${message}`,
    toastUploaded: (name: string) => `${name} uploaded.`,
    infoSection: 'Info',
    infoDisclaimerTitle: 'Disclaimer',
    infoDisclaimerBody: 'This tool is provided as-is. The developer assumes no responsibility for any damages resulting from its use.',
    infoPrivacyTitle: 'Privacy Policy',
    infoPrivacyBody: 'Loaded materials (MIDI/Audio) are processed only in your browser and are not sent to or stored on any server.',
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
    statusPreset: (name: string) => `プリセット: ${name}`,
    statusSettingsImported: (name: string) => `設定を読み込みました: ${name}`,
    statusSettingsImportError: (message: string) => `設定読み込みエラー: ${message}`,
    statusSettingsExportError: (message: string) => `設定エクスポートエラー: ${message}`,
    toastUploaded: (name: string) => `${name}がアップロードされました`,
    infoSection: '情報',
    infoDisclaimerTitle: '免責事項',
    infoDisclaimerBody: '本ツールは現状有姿で提供されます。利用により生じた損害について、開発者は一切の責任を負いません。',
    infoPrivacyTitle: 'プライバシーポリシー',
    infoPrivacyBody: '読み込まれた素材（MIDI/Audio）はユーザーのブラウザ内でのみ処理され、サーバーに送信・保存されることはありません。',
  },
} as const;

function App() {
  const [uiLang] = useState<UiLang>(detectUiLang);
  const text = UI_TEXT[uiLang];
  const tip = useCallback((en: string, ja: string) => (uiLang === 'ja' ? ja : en), [uiLang]);
  const [options, setOptions] = useState<PreviewRenderOptions>({
    width: WORLD_WIDTH, height: WORLD_HEIGHT, fps: 60,
    backgroundColor: 0x0c111d,
    backgroundImageOpacity: 1,
    backgroundFrameAspect: PREVIEW_BASE_ASPECT,
    scrollSpeed: 1.0,
    introDelay: 0,
    trackColors: {},
    trackLineStyles: {},
    noteHeight: 20,
    perspectiveAmount: 0.5,
    pitchMin: 23,
    pitchMax: 105,
    showPlayheadLine: false,
    playheadColor: 0xffffff,
    noteLineStyle: 'solid',
    noteRoundness: 0,
    noteRippleStyle: 'ring',
    noteAnimationStyle: 'sink',
    bloomEnabled: false,
    bloomIntensity: 0.5,
    bloomRadius: 25,
    offsetTime: 0,
    cameraReactionEnabled: false,
    cameraReactionPunch: 0.5,
    cameraReactionShake: 0.5,
    cameraReactionSourceTrack: null,
    ambientEnabled: false,
    ambientDirection: 'right_left',
    ambientParticleAmount: 120,
    ambientParticleSize: 1.5,
    ambientDriftSpeed: 0.6,
    ambientOpacity: 0.5,
    ambientParticleColor: 0xffffff,
    defaultMarkerShape: 'diamond',
    trackMarkerShapes: {},
  });

  const [scrollSlider, setScrollSlider] = useState(0);
  const [pitchSlider, setPitchSlider] = useState(0.5);
  const [midiData, setMidiData] = useState<MidiData | null>(null);
  const [midiFileName, setMidiFileName] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [isMuted, setIsMuted] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>(() => UI_TEXT[detectUiLang()].waitingInput);
  const [uploadToast, setUploadToast] = useState<{ message: string; key: number } | null>(null);
  const [colorPickerTrack, setColorPickerTrack] = useState<number | null>(null);
  const [colorPickerPos, setColorPickerPos] = useState<{ x: number; y: number } | null>(null);
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [bgPickerAdvancedOpen, setBgPickerAdvancedOpen] = useState(false);
  const [trackSettings, setTrackSettings] = useState<Record<number, TrackSetting>>({});
  const [mutedTracks, setMutedTracks] = useState<Record<number, boolean>>({});
  const [soloTracks, setSoloTracks] = useState<Record<number, boolean>>({});
  const [defaultMarkerShape, setDefaultMarkerShape] = useState<MarkerShape>('diamond');
  const [midiPitchCenter, setMidiPitchCenter] = useState(64);
  const [repeatMode, setRepeatMode] = useState(false);
  const [trackOrder, setTrackOrder] = useState<number[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<number | null>(null);
  const [dragTrackId, setDragTrackId] = useState<number | null>(null);
  const [dropTrackId, setDropTrackId] = useState<number | null>(null);
  const [activePreset, setActivePreset] = useState<PresetMenuKey>('default');
  const [customPresetDef, setCustomPresetDef] = useState<PresetDef | null>(null);
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [seekHint, setSeekHint] = useState<{ dir: 'fwd' | 'bwd'; amount: number; key: number } | null>(null);
  const [playHint, setPlayHint] = useState<{ playing: boolean; key: number } | null>(null);
  const [volumeHint, setVolumeHint] = useState<{ percent: number; key: number } | null>(null);
  const [activeSettingsTab, setActiveSettingsTab] = useState<SettingsTab>('style');
  const [audioDropActive, setAudioDropActive] = useState(false);
  const [midiDropActive, setMidiDropActive] = useState(false);
  const [previewFileDropActive, setPreviewFileDropActive] = useState(false);
  const [allTrackColorPickerOpen, setAllTrackColorPickerOpen] = useState(false);
  const [allTrackColorAdvancedOpen, setAllTrackColorAdvancedOpen] = useState(false);
  const [trackColorAdvancedOpen, setTrackColorAdvancedOpen] = useState(false);
  const [playheadColorPickerOpen, setPlayheadColorPickerOpen] = useState(false);
  const [playheadColorAdvancedOpen, setPlayheadColorAdvancedOpen] = useState(false);
  const [particleColorPickerOpen, setParticleColorPickerOpen] = useState(false);
  const [particleColorAdvancedOpen, setParticleColorAdvancedOpen] = useState(false);
  const [markerEmojiPickerOpen, setMarkerEmojiPickerOpen] = useState(false);
  const [markerEmojiPickerPos, setMarkerEmojiPickerPos] = useState<{ x: number; y: number } | null>(null);
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>('16:9');
  const [shortEdgeResolution, setShortEdgeResolution] = useState<ShortEdgeResolution>(1080);
  const [exportBitrateMbps, setExportBitrateMbps] = useState<number>(20);
  const [exportFps, setExportFps] = useState<ExportFps>(60);
  const [isPreviewMaximized, setIsPreviewMaximized] = useState(false);
  const [isMaxControlBarVisible, setIsMaxControlBarVisible] = useState(true);
  const [leftPaneWidth, setLeftPaneWidth] = useState(228);
  const [rightPaneWidth, setRightPaneWidth] = useState(330);
  const [viewStartTime, setViewStartTime] = useState(0);
  const [viewDuration, setViewDuration] = useState(1);
  const [previewCanvasSize, setPreviewCanvasSize] = useState({ width: 1, height: 1 });
  const [safeAreaSize, setSafeAreaSize] = useState({ width: 1, height: 1 });
  const [sectionOpen, setSectionOpen] = useState<Record<InspectorSectionId, boolean>>({
    style_appearance: true,
    style_background: true,
    fx_camera: true,
    project_sync: true,
    project_screen: true,
    project_storage: false,
  });
  const [scrubPreview, setScrubPreview] = useState<ScrubPreview>({});

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<VidiRenderer | null>(null);
  const backgroundImageFileRef = useRef<File | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const midiDataRef = useRef<MidiData | null>(null);
  const optionsRef = useRef<PreviewRenderOptions>(options);
  const isInitializing = useRef(false);
  const rafIdRef = useRef(0);
  const playbackSeekRef = useRef<HTMLDivElement>(null);
  const verticalRangeRef = useRef<HTMLDivElement>(null);
  const audioUrlRef = useRef<string | null>(null);
  const introDelayRef = useRef(0);
  const videoTimeRef = useRef(0);
  const isIntroPhaseRef = useRef(false);
  const introStartWallRef = useRef(0);
  const isPlayingRef = useRef(false);
  const repeatModeRef = useRef(false);
  const audioDurationRef = useRef(0);
  const togglePlayRef = useRef<(() => void) | null>(null);
  const playHintTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const centerPaneRef = useRef<HTMLDivElement>(null);
  const appShellRef = useRef<HTMLDivElement>(null);
  const bgColorControlRef = useRef<HTMLDivElement>(null);
  const allTrackColorControlRef = useRef<HTMLDivElement>(null);
  const playheadColorControlRef = useRef<HTMLDivElement>(null);
  const particleColorControlRef = useRef<HTMLDivElement>(null);
  const markerControlRef = useRef<HTMLDivElement>(null);
  const presetControlRef = useRef<HTMLDivElement>(null);
  const markerEmojiPickerRef = useRef<HTMLDivElement>(null);
  const selectedTrackRef = useRef<number | null>(null);
  const volumeRef = useRef(DEFAULT_VOLUME);
  const isMutedRef = useRef(false);
  const scrollSliderRef = useRef(0);
  const viewDurationRef = useRef(1);
  const midiPitchCenterRef = useRef(64);
  const pitchSliderRef = useRef(0.5);
  const seekHintTimerRef = useRef<number | null>(null);
  const volumeHintTimerRef = useRef<number | null>(null);
  const uploadToastTimerRef = useRef<number | null>(null);
  const settingsImportRef = useRef<HTMLInputElement>(null);
  const hasLoadedPrefsRef = useRef(false);
  const hasHydratedVolumeRef = useRef(false);
  const previewRafRef = useRef<number | null>(null);
  const timelineBootstrappedRef = useRef(false);
  const previewResizeRafRef = useRef<number | null>(null);
  const previewLayoutRef = useRef<{ canvasW: number; canvasH: number; safeW: number; safeH: number } | null>(null);
  const applyPreviewViewportRef = useRef<() => void>(() => { });
  const isMountedRef = useRef(true);
  const isRecoveringRef = useRef(false);
  const loopRunningRef = useRef(false);
  const renderErrorStreakRef = useRef(0);
  const renderRecoveryAttemptsRef = useRef(0);
  const exportWorkerRef = useRef<Worker | null>(null);
  const viewportSizeRef = useRef({ width: 0, height: 0 });
  const maxControlBarHoverRef = useRef(false);
  const maxHideTimerRef = useRef<number | null>(null);
  const previewClickTimerRef = useRef<number | null>(null);
  const previewDropDepthRef = useRef(0);

  const truncateFileName = (name: string, max = 28) => (
    name.length <= max ? name : `${name.slice(0, max - 1)}…`
  );

  const showUploadToast = useCallback((message: string) => {
    if (uploadToastTimerRef.current) {
      window.clearTimeout(uploadToastTimerRef.current);
    }
    const key = Date.now();
    setUploadToast({ message, key });
    uploadToastTimerRef.current = window.setTimeout(() => {
      setUploadToast(prev => (prev?.key === key ? null : prev));
      uploadToastTimerRef.current = null;
    }, 1800);
  }, []);

  const isMidiFile = (file: File) => {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.mid') || lowerName.endsWith('.midi')) return true;
    const type = file.type.toLowerCase();
    return type === 'audio/midi'
      || type === 'audio/x-midi'
      || type === 'application/midi'
      || type === 'application/x-midi';
  };

  const getDroppedFile = (files: FileList, kind: 'audio' | 'midi') => {
    const candidates = Array.from(files);
    if (kind === 'audio') {
      return candidates.find(file => file.type.startsWith('audio/')) ?? candidates[0] ?? null;
    }
    return candidates.find(isMidiFile) ?? candidates[0] ?? null;
  };

  const safeCloseAudioContext = async (ctx: AudioContext | null) => {
    if (!ctx) return;
    try {
      if (ctx.state !== 'closed') {
        await ctx.close();
      }
    } catch (err) {
      console.warn('AudioContext close failed:', err);
    }
  };

  const setTrackColor = (trackId: number, color: number) => {
    setTrackSettings(prev => {
      const current = prev[trackId];
      return {
        ...prev,
        [trackId]: {
          color,
          markerShape: current?.markerShape,
          lineStyle: current?.lineStyle,
        },
      };
    });
  };

  const openTrackColorPicker = (e: React.MouseEvent<HTMLElement>, trackId: number) => {
    e.stopPropagation();
    if (colorPickerTrack === trackId) {
      setColorPickerTrack(null);
      setColorPickerPos(null);
      setTrackColorAdvancedOpen(false);
    } else {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      setColorPickerPos({ x: rect.left, y: rect.bottom + 6 });
      setColorPickerTrack(trackId);
      setTrackColorAdvancedOpen(false);
    }
    setBgPickerOpen(false);
    setBgPickerAdvancedOpen(false);
    setAllTrackColorPickerOpen(false);
    setAllTrackColorAdvancedOpen(false);
  };

  const hsvToRgbHex = (h: number, s: number, v: number) => {
    const c = v * s;
    const hh = (h % 360) / 60;
    const x = c * (1 - Math.abs((hh % 2) - 1));
    let r = 0;
    let g = 0;
    let b = 0;
    if (hh >= 0 && hh < 1) { r = c; g = x; b = 0; }
    else if (hh < 2) { r = x; g = c; b = 0; }
    else if (hh < 3) { r = 0; g = c; b = x; }
    else if (hh < 4) { r = 0; g = x; b = c; }
    else if (hh < 5) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    const m = v - c;
    const rr = Math.round((r + m) * 255);
    const gg = Math.round((g + m) * 255);
    const bb = Math.round((b + m) * 255);
    return (rr << 16) | (gg << 8) | bb;
  };

  const rgbHexToHsv = (color: number) => {
    const r = ((color >> 16) & 0xff) / 255;
    const g = ((color >> 8) & 0xff) / 255;
    const b = (color & 0xff) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let h = 0;
    if (delta > 0) {
      if (max === r) h = 60 * (((g - b) / delta) % 6);
      else if (max === g) h = 60 * ((b - r) / delta + 2);
      else h = 60 * ((r - g) / delta + 4);
    }
    if (h < 0) h += 360;
    const s = max === 0 ? 0 : delta / max;
    return { h, s, v: max };
  };

  const getWheelColorFromPointer = (e: React.PointerEvent<HTMLDivElement>, value = 1) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    const radius = rect.width / 2;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > radius) return null;
    // CSS conic-gradient starts hue 0 at top; align pointer hue with wheel rendering.
    const hue = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 360;
    const sat = Math.max(0, Math.min(1, dist / radius));
    return hsvToRgbHex(hue, sat, clamp(value, 0, 1));
  };

  const setColorBrightness = (color: number, brightness: number) => {
    const { h, s } = rgbHexToHsv(color);
    return hsvToRgbHex(h, s, clamp(brightness, 0, 1));
  };

  const renderAdvancedColorEditor = (
    currentColor: number,
    onChange: (next: number) => void,
    wheelLabel: string,
    brightnessLabel: string,
    wheelClassName = 'color-popup-wheel',
  ) => {
    const hsv = rgbHexToHsv(currentColor);
    return (
      <div className="color-popup-advanced">
        <div
          className={wheelClassName}
          role="slider"
          aria-label={wheelLabel}
          onPointerDown={e => {
            const color = getWheelColorFromPointer(e, hsv.v);
            if (color !== null) onChange(color);
          }}
          onPointerMove={e => {
            if ((e.buttons & 1) === 0) return;
            const color = getWheelColorFromPointer(e, hsv.v);
            if (color !== null) onChange(color);
          }}
        />
        <div className="color-popup-brightness">
          <span className="color-popup-brightness-label">{brightnessLabel}</span>
          <input
            className="color-popup-brightness-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(hsv.v * 100)}
            onChange={e => onChange(setColorBrightness(currentColor, Number(e.currentTarget.value) / 100))}
          />
        </div>
      </div>
    );
  };

  const toggleSection = (id: InspectorSectionId) => {
    setSectionOpen(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const H_MIN_RATIO = 0.01;
  const H_ZOOM_BASE_WIDTH_MULTIPLIER = 10;
  const DEFAULT_HORIZ_RATIO = clamp(1 / H_ZOOM_BASE_WIDTH_MULTIPLIER, H_MIN_RATIO, 1);
  const PITCH_MIN_SPAN = 36;
  const PITCH_MAX_SPAN = 127;
  const V_MIN_RATIO = PITCH_MIN_SPAN / PITCH_MAX_SPAN;
  const TOTAL_PITCH_RANGE = 127;

  // Horizontal zoom parameter: 0.1..10 (log scale, center=1).
  // Effective visible ratio uses an extra base-width multiplier to allow deeper zoom:
  // visibleRatio = 1 / (H_ZOOM_BASE_WIDTH_MULTIPLIER * zoomParam)
  // With multiplier=10, max zoom-in becomes ~10x deeper than the previous 0.1 min ratio behavior.
  const horizZoomParamFromSlider = (slider: number) => Math.pow(10, clamp(slider, -1, 1));
  const horizRatioFromSlider = (slider: number) => (
    clamp(1 / (H_ZOOM_BASE_WIDTH_MULTIPLIER * horizZoomParamFromSlider(slider)), H_MIN_RATIO, 1)
  );
  const sliderFromHorizRatio = (ratio: number) => {
    const r = clamp(ratio, H_MIN_RATIO, 1);
    const zoomParam = 1 / (H_ZOOM_BASE_WIDTH_MULTIPLIER * r);
    return clamp(Math.log10(zoomParam), -1, 1);
  };
  const sliderFromScrollSpeed = (speed: number) => (
    clamp(Math.log10(clamp(speed, 0.1, 10)), -1, 1)
  );

  const pitchSliderFromVerticalRatio = useCallback((ratio: number) => (
    clamp((clamp(ratio, V_MIN_RATIO, 1) * PITCH_MAX_SPAN - PITCH_MIN_SPAN) / (PITCH_MAX_SPAN - PITCH_MIN_SPAN), 0, 1)
  ), [V_MIN_RATIO]);

  const clampTimeWindow = useCallback((start: number, durationValue: number, total: number) => {
    if (total <= 0) {
      return { start: 0, duration: 1 };
    }
    const minDuration = Math.max(total * H_MIN_RATIO, 0.001);
    const nextDuration = clamp(durationValue, minDuration, total);
    const nextStart = clamp(start, 0, total - nextDuration);
    return { start: nextStart, duration: nextDuration };
  }, []);

  const applyHorizontalViewport = useCallback((start: number, durationValue: number, totalOverride?: number) => {
    const total = totalOverride ?? duration;
    const next = clampTimeWindow(start, durationValue, total);
    viewDurationRef.current = next.duration;
    setViewStartTime(next.start);
    setViewDuration(next.duration);
    const ratio = total > 0 ? next.duration / total : 1;
    const nextSlider = sliderFromHorizRatio(ratio);
    setScrollSlider(nextSlider);
    // Keep renderer zoom mathematically consistent with the timeline viewport:
    // visibleSeconds = logicalWidth / (270 * scrollSpeed)
    // => scrollSpeed = logicalWidth / (270 * visibleSeconds)
    const logicalWidth = Math.max(1, optionsRef.current.width || 1280);
    const nextScrollSpeed = Math.max(0.001, logicalWidth / (270 * Math.max(0.001, next.duration)));
    setOptions(prev => (
      Math.abs(prev.scrollSpeed - nextScrollSpeed) < 0.000001
        ? prev
        : { ...prev, scrollSpeed: nextScrollSpeed }
    ));
    return next;
  }, [clampTimeWindow, duration]);

  const applyPitchViewport = useCallback((start: number, durationValue: number) => {
    const minSpan = Math.max(PITCH_MIN_SPAN, TOTAL_PITCH_RANGE * V_MIN_RATIO);
    const nextDuration = clamp(durationValue, minSpan, TOTAL_PITCH_RANGE);
    const roundedSpan = clamp(Math.round(nextDuration), PITCH_MIN_SPAN, TOTAL_PITCH_RANGE);
    const unclampedCenter = start + nextDuration / 2;
    const clampedCenter = clamp(unclampedCenter, roundedSpan / 2, TOTAL_PITCH_RANGE - roundedSpan / 2);
    let nextMin = Math.round(clampedCenter - roundedSpan / 2);
    let nextMax = nextMin + roundedSpan;
    if (nextMin < 0) {
      nextMin = 0;
      nextMax = roundedSpan;
    }
    if (nextMax > TOTAL_PITCH_RANGE) {
      nextMax = TOTAL_PITCH_RANGE;
      nextMin = TOTAL_PITCH_RANGE - roundedSpan;
    }
    const ratio = (nextMax - nextMin) / TOTAL_PITCH_RANGE;
    const nextCenter = Math.round(nextMin + (nextMax - nextMin) / 2);
    midiPitchCenterRef.current = nextCenter;
    setOptions(prev => ({ ...prev, pitchMin: nextMin, pitchMax: nextMax }));
    setPitchSlider(pitchSliderFromVerticalRatio(ratio));
    setMidiPitchCenter(nextCenter);
  }, [pitchSliderFromVerticalRatio, V_MIN_RATIO]);

  const fitPitchViewportToMidi = useCallback((data: MidiData) => {
    if (!data.notes.length) return;
    let minP = 127;
    let maxP = 0;
    for (const note of data.notes) {
      if (note.pitch < minP) minP = note.pitch;
      if (note.pitch > maxP) maxP = note.pitch;
    }
    const noteSpan = Math.max(1, maxP - minP);
    // Keep a little headroom while adapting to dense/wide-register MIDI files.
    const pad = clamp(Math.max(4, Math.ceil(noteSpan * 0.08)), 4, 12);
    const start = minP - pad;
    const durationValue = (maxP + pad) - start;
    applyPitchViewport(start, durationValue);
  }, [applyPitchViewport]);

  const getDefaultTrackColor = useCallback((trackId: number, fallbackVisualIndex = 0) => {
    const stableIndex = Number.isFinite(trackId) ? Math.max(0, Math.trunc(trackId)) : Math.max(0, fallbackVisualIndex);
    return TRACK_COLORS_UI[stableIndex % TRACK_COLORS_UI.length];
  }, []);

  const getResolvedTrackSetting = useCallback((trackId: number, fallbackVisualIndex = 0) => {
    const setting = trackSettings[trackId];
    const defaultColor = getDefaultTrackColor(trackId, fallbackVisualIndex);
    return {
      color: setting?.color ?? defaultColor,
      markerShape: setting?.markerShape ?? defaultMarkerShape,
      lineStyle: setting?.lineStyle,
    };
  }, [trackSettings, defaultMarkerShape, getDefaultTrackColor]);

  const buildResolvedTrackVisualOptions = useCallback((order: number[]) => {
    const trackOrderMap: Record<number, number> = {};
    const colors: Record<number, number> = {};
    const markerShapes: Record<number, MarkerShape> = {};
    const lineStyles: Record<number, NoteLineStyle> = {};
    order.forEach((id, idx) => {
      trackOrderMap[id] = idx;
      const resolved = getResolvedTrackSetting(id, idx);
      colors[id] = resolved.color;
      markerShapes[id] = resolved.markerShape;
      if (resolved.lineStyle) lineStyles[id] = resolved.lineStyle;
    });
    return { trackOrderMap, colors, markerShapes, lineStyles };
  }, [getResolvedTrackSetting]);

  const buildCustomPresetDefFromPersisted = useCallback((persisted: PersistedSettingsV4): PresetDef => {
    const settings = persisted.trackSettings ?? {};
    const orderedTrackIds = Object.keys(settings)
      .map(id => Number(id))
      .filter(id => Number.isFinite(id))
      .sort((a, b) => a - b);
    const palette = orderedTrackIds
      .map((id) => settings[id]?.color)
      .filter((color): color is number => typeof color === 'number');
    return {
      label: 'Custom',
      labelJa: 'Custom',
      options: { ...persisted.options },
      palette: palette.length > 0 ? palette : undefined,
      markerShape: persisted.defaultMarkerShape ?? 'diamond',
    };
  }, []);

  const presetMenuKeys = useMemo<PresetMenuKey[]>(() => (
    customPresetDef ? [...PRESET_ORDER, 'custom'] : PRESET_ORDER
  ), [customPresetDef]);

  const getPresetDef = useCallback((key: PresetMenuKey): PresetDef => {
    if (key === 'custom') {
      return customPresetDef ?? {
        label: 'Custom',
        labelJa: 'Custom',
        options: {},
      };
    }
    return PRESET_DEFS[key];
  }, [customPresetDef]);

  const applyPersistedSettings = useCallback((persisted: PersistedSettingsV4) => {
    const restoredOptions = { ...persisted.options };
    const restoredSpeed = typeof restoredOptions.scrollSpeed === 'number' ? restoredOptions.scrollSpeed : 1;
    const restoredSliderRaw = typeof persisted.scrollSlider === 'number'
      ? clamp(persisted.scrollSlider, -1, 1)
      : sliderFromScrollSpeed(restoredSpeed);
    const speedFromSlider = Math.pow(10, restoredSliderRaw);
    const speedMismatch = Math.abs(speedFromSlider - restoredSpeed) > 0.2;
    const resolvedSlider = speedMismatch ? sliderFromScrollSpeed(restoredSpeed) : restoredSliderRaw;
    restoredOptions.scrollSpeed = Math.pow(10, resolvedSlider);
    restoredOptions.width = WORLD_WIDTH;
    restoredOptions.height = WORLD_HEIGHT;
    restoredOptions.backgroundFrameAspect = PREVIEW_BASE_ASPECT;
    setOptions(prev => ({ ...prev, ...restoredOptions }));
    setDefaultMarkerShape(persisted.defaultMarkerShape ?? 'diamond');
    setTrackSettings(persisted.trackSettings ?? {});
    setScrollSlider(resolvedSlider);
    setPitchSlider(persisted.pitchSlider ?? 0.5);
    setVolume(persisted.volume ?? DEFAULT_VOLUME);
    setIsMuted(!!persisted.isMuted);
    setRepeatMode(!!persisted.repeatMode);
    setActiveSettingsTab(persisted.activeSettingsTab ?? 'style');
    setAspectPreset(persisted.aspectPreset ?? '16:9');
    setShortEdgeResolution(persisted.shortEdgeResolution ?? 1080);
    setExportBitrateMbps(
      EXPORT_BITRATE_PRESETS.includes((persisted.exportBitrateMbps ?? 20) as typeof EXPORT_BITRATE_PRESETS[number])
        ? (persisted.exportBitrateMbps ?? 20)
        : 20
    );
    setExportFps(persisted.exportFps === 30 ? 30 : 60);
  }, []);

  const serializeCurrentSettings = useCallback(() => buildPersistedSettingsV4({
    options,
    aspectPreset,
    shortEdgeResolution,
    defaultMarkerShape,
    trackSettings,
    scrollSlider,
    pitchSlider,
    volume,
    isMuted,
    repeatMode,
    activeSettingsTab,
    exportBitrateMbps,
    exportFps,
  }), [options, aspectPreset, shortEdgeResolution, defaultMarkerShape, trackSettings, scrollSlider, pitchSlider, volume, isMuted, repeatMode, activeSettingsTab, exportBitrateMbps, exportFps]);

  const buildExportOptions = useCallback((backgroundImageBitmap: ImageBitmap | null) => {
    const exportSize = getExportSize(aspectPreset, shortEdgeResolution);
    const internalShortEdge: ShortEdgeResolution = exportBitrateMbps <= 8 ? 720 : 1080;
    const internalSize = getExportSize(aspectPreset, internalShortEdge);
    return {
      ...optionsRef.current,
      width: internalSize.width,
      height: internalSize.height,
      fps: exportFps,
      exportBitrateMbps,
      backgroundImageBitmap,
      exportWidth: exportSize.width,
      exportHeight: exportSize.height,
    };
  }, [aspectPreset, shortEdgeResolution, exportBitrateMbps, exportFps]);

  const computePreviewLayout = useCallback(() => {
    const host = previewRef.current;
    if (!host) return null;
    const rect = host.getBoundingClientRect();
    const maxW = Math.max(1, Math.round(rect.width));
    const maxH = Math.max(1, Math.round(rect.height));
    // Preview world keeps a stable 16:9 coordinate space.
    let w = maxW;
    let h = Math.round(w / PREVIEW_BASE_ASPECT);
    if (h > maxH) {
      h = maxH;
      w = Math.round(h * PREVIEW_BASE_ASPECT);
    }

    const preset = ASPECT_PRESETS[aspectPreset] ?? ASPECT_PRESETS['16:9'];
    const safeRatio = Number.isFinite(preset.ratio) && preset.ratio > 0 ? preset.ratio : PREVIEW_BASE_ASPECT;
    let safeW = w;
    let safeH = Math.round(safeW / safeRatio);
    if (safeH > h) {
      safeH = h;
      safeW = Math.round(safeH * safeRatio);
    }
    if (
      !Number.isFinite(w) || !Number.isFinite(h) || !Number.isFinite(safeW) || !Number.isFinite(safeH) ||
      w <= 0 || h <= 0 || safeW <= 0 || safeH <= 0
    ) {
      console.warn('[layout guard] non-finite preview layout detected; falling back to world aspect');
      return {
        canvasW: Math.max(1, WORLD_WIDTH),
        canvasH: Math.max(1, WORLD_HEIGHT),
        safeW: Math.max(1, WORLD_WIDTH),
        safeH: Math.max(1, WORLD_HEIGHT),
      };
    }
    return { canvasW: w, canvasH: h, safeW, safeH };
  }, [aspectPreset]);

  const applyPreviewViewport = useCallback(() => {
    const layout = computePreviewLayout();
    if (!layout) return;
    const { canvasW: w, canvasH: h, safeW, safeH } = layout;
    const prevLayout = previewLayoutRef.current;
    const layoutStable =
      !!prevLayout &&
      Math.abs(prevLayout.canvasW - w) < 2 &&
      Math.abs(prevLayout.canvasH - h) < 2 &&
      Math.abs(prevLayout.safeW - safeW) < 2 &&
      Math.abs(prevLayout.safeH - safeH) < 2;
    if (layoutStable) return;
    previewLayoutRef.current = { canvasW: w, canvasH: h, safeW, safeH };

    setPreviewCanvasSize(prev => {
      if (Math.abs(prev.width - w) < 2 && Math.abs(prev.height - h) < 2) return prev;
      return { width: w, height: h };
    });
    setSafeAreaSize(prev => {
      if (Math.abs(prev.width - safeW) < 2 && Math.abs(prev.height - safeH) < 2) return prev;
      return { width: safeW, height: safeH };
    });
    if (canvasRef.current) {
      canvasRef.current.style.width = `${w}px`;
      canvasRef.current.style.height = `${h}px`;
      // Avoid resetting the underlying WebGL canvas buffer after renderer init.
      if (!rendererRef.current && (canvasRef.current.width !== w || canvasRef.current.height !== h)) {
        canvasRef.current.width = w;
        canvasRef.current.height = h;
      }
    }
    if (rendererRef.current && (viewportSizeRef.current.width !== w || viewportSizeRef.current.height !== h)) {
      viewportSizeRef.current = { width: w, height: h };
      rendererRef.current.setViewportSize(w, h);
    }
  }, [computePreviewLayout]);

  useEffect(() => {
    applyPreviewViewportRef.current = applyPreviewViewport;
  }, [applyPreviewViewport]);

  const previewScrubOption = (patch: ScrubPreview) => {
    setScrubPreview(prev => {
      const next = { ...prev, ...patch };
      const previewOptions = { ...options, ...next } as PreviewRenderOptions;
      optionsRef.current = previewOptions;
      rendererRef.current?.updateOptions(previewOptions);
      return next;
    });
  };

  const commitScrubOption = (patch: ScrubPreview) => {
    setOptions(prev => ({ ...prev, ...patch }));
    setScrubPreview(prev => {
      const next = { ...prev };
      (Object.keys(patch) as (keyof ScrubPreview)[]).forEach(k => delete next[k]);
      return next;
    });
  };

  // Derive track list in user-specified visual order (closest first → farthest last)
  const trackList = useMemo(() => {
    if (!midiData || trackOrder.length === 0) return [];
    return trackOrder.map(i => ({
      index: i,
      name: (midiData.trackNames[i]?.trim()) ? midiData.trackNames[i].trim() : `Track ${i + 1}`,
      ...getResolvedTrackSetting(i),
    }));
  }, [midiData, trackOrder, getResolvedTrackSetting]);

  // Sync trackOrder → options as a map (MIDI track id → visual order index)
  useEffect(() => {
    const { trackOrderMap, colors, markerShapes, lineStyles } = buildResolvedTrackVisualOptions(trackOrder);
    setOptions(prev => ({
      ...prev,
      trackOrder: trackOrderMap,
      trackColors: colors,
      trackMarkerShapes: markerShapes,
      trackLineStyles: lineStyles,
      defaultMarkerShape,
    }));
  }, [trackOrder, defaultMarkerShape, buildResolvedTrackVisualOptions]);

  useEffect(() => {
    const current = optionsRef.current.cameraReactionSourceTrack;
    if (trackOrder.length === 0) {
      if (current === null || current === undefined) return;
      setOptions(prev => ({ ...prev, cameraReactionSourceTrack: null }));
      return;
    }
    if (typeof current === 'number' && trackOrder.includes(current)) return;
    setOptions(prev => ({ ...prev, cameraReactionSourceTrack: trackOrder[0] }));
  }, [trackOrder]);

  useEffect(() => { midiDataRef.current = midiData; }, [midiData]);

  useEffect(() => {
    optionsRef.current = options;
    introDelayRef.current = options.introDelay;
    if (rendererRef.current) rendererRef.current.updateOptions(options);
    applyPreviewViewport();
    // Duration display follows audio duration + intro delay
    if (audioDurationRef.current > 0) {
      setDuration(audioDurationRef.current + options.introDelay);
    }
  }, [options, applyPreviewViewport]);

  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);
  useEffect(() => { volumeRef.current = volume; }, [volume]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);

  // Restore persisted settings (without binary assets)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) {
        return;
      }
      applyPersistedSettings(migratePersistedSettings(JSON.parse(raw)));
    } catch (err) {
      console.warn('Failed to restore settings from localStorage:', err);
    } finally {
      const savedVolume = Number.parseFloat(localStorage.getItem(VOLUME_STORAGE_KEY) ?? '');
      if (Number.isFinite(savedVolume)) {
        setVolume(clamp(savedVolume, 0, 1));
      }
      const savedMuted = localStorage.getItem(MUTE_STORAGE_KEY);
      if (savedMuted === '1' || savedMuted === '0') {
        setIsMuted(savedMuted === '1');
      }
      queueMicrotask(() => {
        hasHydratedVolumeRef.current = true;
        hasLoadedPrefsRef.current = true;
      });
    }
  }, [applyPersistedSettings]);

  // Persist settings
  useEffect(() => {
    if (!hasLoadedPrefsRef.current || !hasHydratedVolumeRef.current) return;
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(serializeCurrentSettings()));
    } catch (err) {
      console.warn('Failed to persist settings:', err);
    }
  }, [serializeCurrentSettings]);

  useEffect(() => {
    if (!hasLoadedPrefsRef.current || !hasHydratedVolumeRef.current) return;
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamp(volume, 0, 1)));
      localStorage.setItem(MUTE_STORAGE_KEY, isMuted ? '1' : '0');
    } catch (err) {
      console.warn('Failed to persist volume settings:', err);
    }
  }, [volume, isMuted]);

  // Sync mutedTracks/soloTracks to options (solo wins if any track is soloed)
  useEffect(() => {
    const anySolo = Object.values(soloTracks).some(v => v);
    let effective: Record<number, boolean>;
    if (anySolo) {
      effective = {};
      // Mute everything not explicitly soloed
      trackList.forEach(t => {
        if (!soloTracks[t.index]) effective[t.index] = true;
      });
    } else {
      effective = mutedTracks;
    }
    setOptions(prev => ({ ...prev, mutedTracks: effective }));
  }, [mutedTracks, soloTracks, trackList]);

  // Sync default marker shape to options
  useEffect(() => {
    setOptions(prev => ({ ...prev, defaultMarkerShape }));
  }, [defaultMarkerShape]);

  // Close popups / menus when clicking outside their containers.
  useEffect(() => {
    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as Element | null;
      if (!target) return;

      if (bgPickerOpen && bgColorControlRef.current && !bgColorControlRef.current.contains(target)) {
        setBgPickerOpen(false);
        setBgPickerAdvancedOpen(false);
      }

      if (allTrackColorPickerOpen && allTrackColorControlRef.current && !allTrackColorControlRef.current.contains(target)) {
        setAllTrackColorPickerOpen(false);
        setAllTrackColorAdvancedOpen(false);
      }

      if (playheadColorPickerOpen && playheadColorControlRef.current && !playheadColorControlRef.current.contains(target)) {
        setPlayheadColorPickerOpen(false);
        setPlayheadColorAdvancedOpen(false);
      }

      if (particleColorPickerOpen && particleColorControlRef.current && !particleColorControlRef.current.contains(target)) {
        setParticleColorPickerOpen(false);
        setParticleColorAdvancedOpen(false);
      }

      if (markerEmojiPickerOpen) {
        const inMarkerTrigger = !!(markerControlRef.current && markerControlRef.current.contains(target));
        const inMarkerPicker = !!(markerEmojiPickerRef.current && markerEmojiPickerRef.current.contains(target));
        if (!inMarkerTrigger && !inMarkerPicker) {
          setMarkerEmojiPickerOpen(false);
          setMarkerEmojiPickerPos(null);
        }
      }

      if (presetMenuOpen && presetControlRef.current && !presetControlRef.current.contains(target)) {
        setPresetMenuOpen(false);
      }

      if (colorPickerTrack !== null) {
        const inFloatingPopup = !!target.closest('.color-popup--floating');
        const inTrackColorTrigger = !!target.closest('.track-color-trigger');
        if (!inFloatingPopup && !inTrackColorTrigger) {
          setColorPickerTrack(null);
          setColorPickerPos(null);
          setTrackColorAdvancedOpen(false);
        }
      }

    };

    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [bgPickerOpen, allTrackColorPickerOpen, playheadColorPickerOpen, particleColorPickerOpen, markerEmojiPickerOpen, colorPickerTrack, presetMenuOpen]);

  const clearMaxHideTimer = useCallback(() => {
    if (maxHideTimerRef.current !== null) {
      window.clearTimeout(maxHideTimerRef.current);
      maxHideTimerRef.current = null;
    }
  }, []);

  const scheduleMaxControlsHide = useCallback(() => {
    clearMaxHideTimer();
    maxHideTimerRef.current = window.setTimeout(() => {
      if (!maxControlBarHoverRef.current) {
        setIsMaxControlBarVisible(false);
      }
    }, MAX_CONTROL_HIDE_DELAY_MS);
  }, [clearMaxHideTimer]);

  const showMaxControls = useCallback(() => {
    setIsMaxControlBarVisible(true);
    scheduleMaxControlsHide();
  }, [scheduleMaxControlsHide]);

  const togglePreviewMaximize = useCallback(() => {
    setIsPreviewMaximized(prev => !prev);
  }, []);

  const clearPreviewClickTimer = useCallback(() => {
    if (previewClickTimerRef.current !== null) {
      window.clearTimeout(previewClickTimerRef.current);
      previewClickTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMaximized) {
      clearMaxHideTimer();
      setIsMaxControlBarVisible(true);
      return;
    }
    showMaxControls();
    const onMouseMove = () => {
      showMaxControls();
    };
    window.addEventListener('mousemove', onMouseMove);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      clearMaxHideTimer();
    };
  }, [clearMaxHideTimer, isPreviewMaximized, showMaxControls]);

  useEffect(() => {
    if (!isPreviewMaximized) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPreviewMaximized(false);
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [isPreviewMaximized]);

  useEffect(() => {
    const onVolumeKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      const target = e.target as HTMLElement | null;
      if (target && (
        target.tagName === 'INPUT'
        || target.tagName === 'TEXTAREA'
        || target.tagName === 'SELECT'
        || target.isContentEditable
      )) return;
      e.preventDefault();
      const delta = e.key === 'ArrowUp' ? 0.05 : -0.05;
      const baseVolume = isMutedRef.current ? 0 : volumeRef.current;
      const nextVolume = clamp(Math.round((baseVolume + delta) * 100) / 100, 0, 1);
      setVolume(nextVolume);
      setIsMuted(nextVolume <= 0);
      setVolumeHint({ percent: Math.round(nextVolume * 100), key: Date.now() });
      if (volumeHintTimerRef.current) window.clearTimeout(volumeHintTimerRef.current);
      volumeHintTimerRef.current = window.setTimeout(() => setVolumeHint(null), 650);
    };
    window.addEventListener('keydown', onVolumeKey, { passive: false });
    return () => {
      window.removeEventListener('keydown', onVolumeKey);
      if (volumeHintTimerRef.current) {
        window.clearTimeout(volumeHintTimerRef.current);
        volumeHintTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const host = previewRef.current;
    if (!host) return;
    const scheduleViewportApply = () => {
      if (previewResizeRafRef.current !== null) return;
      previewResizeRafRef.current = window.requestAnimationFrame(() => {
        previewResizeRafRef.current = null;
        applyPreviewViewport();
      });
    };
    scheduleViewportApply();
    const ro = new ResizeObserver(scheduleViewportApply);
    ro.observe(host);
    window.addEventListener('resize', scheduleViewportApply);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', scheduleViewportApply);
      if (previewResizeRafRef.current !== null) {
        window.cancelAnimationFrame(previewResizeRafRef.current);
        previewResizeRafRef.current = null;
      }
    };
  }, [applyPreviewViewport]);

  const stopPreviewLoop = useCallback(() => {
    loopRunningRef.current = false;
    cancelAnimationFrame(rafIdRef.current);
    if (previewRafRef.current !== null) {
      window.cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    if (previewResizeRafRef.current !== null) {
      window.cancelAnimationFrame(previewResizeRafRef.current);
      previewResizeRafRef.current = null;
    }
  }, []);

  const startPreviewLoop = useCallback(() => {
    if (loopRunningRef.current) return;
    loopRunningRef.current = true;
    const tick = () => {
      if (!loopRunningRef.current || !isMountedRef.current) return;
      try {
        if (rendererRef.current) {
          const delay = introDelayRef.current;
          let videoTime = videoTimeRef.current;

          if (isPlayingRef.current) {
            if (isIntroPhaseRef.current) {
              videoTime = (performance.now() - introStartWallRef.current) / 1000;
              if (videoTime >= delay) {
                // Transition into audio phase
                isIntroPhaseRef.current = false;
                if (audioRef.current) {
                  audioRef.current.currentTime = 0;
                  audioRef.current.play().catch(() => { });
                }
                videoTime = delay + (audioRef.current?.currentTime ?? 0);
              }
            } else if (audioRef.current && !audioRef.current.paused) {
              videoTime = delay + audioRef.current.currentTime;
            }
            videoTimeRef.current = videoTime;
            setCurrentTime(videoTime);
          }

          // Pass un-clamped song time so notes scroll in during the intro phase
          rendererRef.current.renderFrame(videoTime - delay + (optionsRef.current.offsetTime ?? 0), midiDataRef.current);
          renderErrorStreakRef.current = 0;
        }
      } catch (err) {
        renderErrorStreakRef.current += 1;
        console.error('[render exception]', err);
        if (renderErrorStreakRef.current >= 3 && !isRecoveringRef.current) {
          void (async () => {
            if (!isMountedRef.current || isRecoveringRef.current) return;
            isRecoveringRef.current = true;
            renderRecoveryAttemptsRef.current += 1;
            console.warn(`[recovery start] attempt=${renderRecoveryAttemptsRef.current}`);
            try {
              stopPreviewLoop();
              if (rendererRef.current) {
                rendererRef.current.destroy();
                rendererRef.current = null;
              }
              const canvas = canvasRef.current;
              if (!canvas) return;
              const renderer = new VidiRenderer(optionsRef.current);
              await renderer.init(canvas);
              if (!isMountedRef.current) {
                renderer.destroy();
                return;
              }
              rendererRef.current = renderer;
              viewportSizeRef.current = { width: 0, height: 0 };
              renderErrorStreakRef.current = 0;
              applyPreviewViewportRef.current();
              startPreviewLoop();
              console.warn('[recovery end] renderer reinitialized');
            } catch (recoveryErr) {
              console.error('[recovery end] failed to reinitialize renderer', recoveryErr);
            } finally {
              isRecoveringRef.current = false;
            }
          })();
        }
      }
      rafIdRef.current = requestAnimationFrame(tick);
    };
    rafIdRef.current = requestAnimationFrame(tick);
  }, [stopPreviewLoop]);

  useEffect(() => {
    isMountedRef.current = true;
    const bootRenderer = async () => {
      const canvas = canvasRef.current;
      if (!canvas || rendererRef.current || isInitializing.current) return;
      isInitializing.current = true;
      try {
        const renderer = new VidiRenderer(optionsRef.current);
        await renderer.init(canvas);
        if (!isMountedRef.current) {
          renderer.destroy();
          return;
        }
        rendererRef.current = renderer;
        viewportSizeRef.current = { width: 0, height: 0 };
        applyPreviewViewportRef.current();
        startPreviewLoop();
      } catch (err) {
        console.error('Renderer init failed:', err);
      } finally {
        isInitializing.current = false;
      }
    };
    void bootRenderer();
    return () => {
      isMountedRef.current = false;
      stopPreviewLoop();
      if (playHintTimerRef.current) window.clearTimeout(playHintTimerRef.current);
      if (seekHintTimerRef.current) window.clearTimeout(seekHintTimerRef.current);
      if (volumeHintTimerRef.current) window.clearTimeout(volumeHintTimerRef.current);
      if (uploadToastTimerRef.current) window.clearTimeout(uploadToastTimerRef.current);
      if (maxHideTimerRef.current !== null) {
        window.clearTimeout(maxHideTimerRef.current);
        maxHideTimerRef.current = null;
      }
      if (previewClickTimerRef.current !== null) {
        window.clearTimeout(previewClickTimerRef.current);
        previewClickTimerRef.current = null;
      }
      if (exportWorkerRef.current) {
        console.warn('[worker forced terminate] unmount cleanup');
        exportWorkerRef.current.terminate();
        exportWorkerRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onloadedmetadata = null;
        audioRef.current.src = '';
      }
      if (audioCtxRef.current) {
        void safeCloseAudioContext(audioCtxRef.current);
        audioCtxRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      optionsRef.current.backgroundImageBitmap?.close();
      backgroundImageFileRef.current = null;
      if (rendererRef.current) {
        rendererRef.current.destroy();
        rendererRef.current = null;
      }
      isInitializing.current = false;
    };
    // This lifecycle effect must run only on mount/unmount; callback refs provide latest handlers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const processAudioFile = (file: File) => {
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      setStatusMessage(text.statusInvalidAudio);
      return;
    }
    const hadAudio = !!audioFile;
    setAudioFile(file);
    if (audioRef.current) audioRef.current.pause();
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    if (audioCtxRef.current) {
      void safeCloseAudioContext(audioCtxRef.current);
      audioCtxRef.current = null;
    }

    const url = URL.createObjectURL(file);
    audioUrlRef.current = url;
    const audio = new Audio(url);
    audioRef.current = audio;

    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const source = ctx.createMediaElementSource(audio);
    const analyzer = ctx.createAnalyser();
    analyzer.fftSize = 512;
    source.connect(analyzer);
    analyzer.connect(ctx.destination);
    analyzerRef.current = analyzer;

    audio.loop = false;
    audio.preload = 'auto';
    audio.onended = () => {
      if (repeatModeRef.current) {
        // Loop: jump back to 0 and restart (re-plays intro as well)
        videoTimeRef.current = 0;
        setCurrentTime(0);
        const delay = introDelayRef.current;
        if (delay > 0) {
          isIntroPhaseRef.current = true;
          introStartWallRef.current = performance.now();
          audio.pause();
          audio.currentTime = 0;
        } else {
          isIntroPhaseRef.current = false;
          audio.currentTime = 0;
          audio.play().catch(() => { });
        }
      } else {
        const endTime = audioDurationRef.current + introDelayRef.current;
        videoTimeRef.current = endTime;
        setCurrentTime(endTime);
        setIsPlaying(false);
      }
    };
    audio.onloadedmetadata = () => {
      const totalDuration = audio.duration + introDelayRef.current;
      audioDurationRef.current = audio.duration;
      setDuration(totalDuration);
      if (midiDataRef.current) {
        const defaultDuration = totalDuration * DEFAULT_HORIZ_RATIO;
        applyHorizontalViewport(0, defaultDuration, totalDuration);
        timelineBootstrappedRef.current = true;
      }
    };
    audio.load();
    audio.volume = isMuted ? 0 : volume;
    setStatusMessage(text.statusAudioLoaded(file.name));
    if (hadAudio) showUploadToast(text.toastUploaded(file.name));
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processAudioFile(file);
    e.target.value = '';
  };

  const showPlayHint = (playing: boolean) => {
    if (playHintTimerRef.current) window.clearTimeout(playHintTimerRef.current);
    setPlayHint({ playing, key: Date.now() });
    playHintTimerRef.current = window.setTimeout(() => setPlayHint(null), 600);
  };

  const togglePlayInternal = useCallback((suppressHint = false) => {
    if (!audioRef.current) return;
    const audio = audioRef.current;
    if (isPlaying) {
      audio.pause();
      isIntroPhaseRef.current = false;
      setIsPlaying(false);
      if (!suppressHint) showPlayHint(false);
    } else {
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(err => {
          console.error('AudioContext resume failed:', err);
        });
      }
      const delay = introDelayRef.current;
      const vt = videoTimeRef.current;
      if (vt < delay) {
        // Start/resume in intro phase
        isIntroPhaseRef.current = true;
        introStartWallRef.current = performance.now() - vt * 1000;
        audio.pause();
        audio.currentTime = 0;
      } else {
        isIntroPhaseRef.current = false;
        audio.currentTime = Math.min(audio.duration || 0, vt - delay);
        audio.play().catch(err => {
          console.error('Playback error:', err);
          setStatusMessage(text.statusPlaybackBlocked);
        });
      }
      setIsPlaying(true);
      if (!suppressHint) showPlayHint(true);
    }
  }, [isPlaying, text.statusPlaybackBlocked]);

  const togglePlay = useCallback(() => {
    togglePlayInternal(false);
  }, [togglePlayInternal]);

  useEffect(() => { togglePlayRef.current = togglePlay; }, [togglePlay]);

  const handlePreviewClick = useCallback(() => {
    if (isExporting) return;
    clearPreviewClickTimer();
    showPlayHint(!isPlayingRef.current);
    previewClickTimerRef.current = window.setTimeout(() => {
      previewClickTimerRef.current = null;
      togglePlayInternal(true);
    }, PREVIEW_CLICK_DELAY_MS);
  }, [clearPreviewClickTimer, isExporting, togglePlayInternal]);

  const handlePreviewDoubleClick = useCallback(() => {
    clearPreviewClickTimer();
    if (playHintTimerRef.current) {
      window.clearTimeout(playHintTimerRef.current);
      playHintTimerRef.current = null;
    }
    setPlayHint(null);
    togglePreviewMaximize();
  }, [clearPreviewClickTimer, togglePreviewMaximize]);

  // Sync audio element volume with volume slider and mute state
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const seekToVideoTime = (target: number) => {
    if (!audioRef.current) return;
    const audio = audioRef.current;
    const delay = introDelayRef.current;
    // Prefer live audio.duration when available (audioDurationRef may lag)
    const liveAudioDur = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration
      : audioDurationRef.current;
    const totalDur = liveAudioDur + delay;
    const t = Math.max(0, Math.min(totalDur, target));
    videoTimeRef.current = t;
    setCurrentTime(t);
    if (t < delay) {
      audio.pause();
      audio.currentTime = 0;
      if (isPlayingRef.current) {
        isIntroPhaseRef.current = true;
        introStartWallRef.current = performance.now() - t * 1000;
      } else {
        isIntroPhaseRef.current = false;
      }
    } else {
      isIntroPhaseRef.current = false;
      // Back off from the very end by a tiny epsilon so setting currentTime doesn't
      // immediately fire 'ended' (which would stop playback mid-drag)
      const audioTarget = Math.max(0, Math.min(liveAudioDur - 0.01, t - delay));
      audio.currentTime = audioTarget;
      if (isPlayingRef.current) audio.play().catch(() => { });
    }
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    return `${m}:${Math.floor(s % 60).toString().padStart(2, '0')}`;
  };

  const processMidiFile = async (file: File) => {
    if (!file) return;
    if (!isMidiFile(file)) {
      setStatusMessage(text.statusInvalidMidi);
      return;
    }
    try {
      const hadMidi = !!midiDataRef.current;
      const data = await MidiParser.parse(file);
      midiDataRef.current = data;
      setMidiData(data);
      setMidiFileName(file.name);

      fitPitchViewportToMidi(data);

      // Reset track order to natural MIDI track order
      const ids = [...new Set(data.notes.map(n => n.track))].sort((a, b) => a - b);
      setTrackOrder(ids);
      setTrackSettings(prev => {
        const next: Record<number, TrackSetting> = {};
        ids.forEach((id) => {
          next[id] = {
            color: prev[id]?.color,
            markerShape: prev[id]?.markerShape,
          };
        });
        return next;
      });
      setMutedTracks({});
      setSoloTracks({});
      setSelectedTrack(null);
      // Start new projects from the default horizontal zoom (1x parameter, slider center).
      const audioTotal = Math.max(0, audioDurationRef.current + introDelayRef.current);
      const midiTotal = Math.max(0, data.duration + introDelayRef.current);
      const knownTotal = Math.max(duration, audioTotal, midiTotal);
      if (knownTotal > 0) {
        const defaultDuration = knownTotal * DEFAULT_HORIZ_RATIO;
        applyHorizontalViewport(0, defaultDuration, knownTotal);
        timelineBootstrappedRef.current = true;
      } else {
        timelineBootstrappedRef.current = false;
        setScrollSlider(0);
        setViewStartTime(0);
        setViewDuration(1);
      }
      setStatusMessage(text.statusMidiLoaded(file.name, data.notes.length));
      if (hadMidi) showUploadToast(text.toastUploaded(file.name));
    } catch (err) {
      console.error('MIDI parse error:', err);
      setStatusMessage(text.statusMidiParseError);
    }
  };

  const handleMidiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processMidiFile(file);
    e.target.value = '';
  };

  const handleGateDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleAudioDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setAudioDropActive(false);
    const file = getDroppedFile(e.dataTransfer.files, 'audio');
    if (!file) return;
    processAudioFile(file);
  };

  const handleMidiDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setMidiDropActive(false);
    const file = getDroppedFile(e.dataTransfer.files, 'midi');
    if (!file) return;
    void processMidiFile(file);
  };

  const handlePreviewFileDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    previewDropDepthRef.current += 1;
    setPreviewFileDropActive(true);
  };

  const handlePreviewFileDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handlePreviewFileDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    previewDropDepthRef.current = Math.max(0, previewDropDepthRef.current - 1);
    if (previewDropDepthRef.current === 0) setPreviewFileDropActive(false);
  };

  const handlePreviewFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    if (!Array.from(e.dataTransfer.types).includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    previewDropDepthRef.current = 0;
    setPreviewFileDropActive(false);
    const dropped = Array.from(e.dataTransfer.files);
    if (!dropped.length) return;
    const midi = dropped.find(isMidiFile) ?? null;
    const audio = dropped.find(file => !isMidiFile(file) && file.type.startsWith('audio/')) ?? null;
    if (audio) processAudioFile(audio);
    if (midi) void processMidiFile(midi);
    if (!audio && !midi) {
      setStatusMessage(text.statusInvalidAudio);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const decodedBitmap = await createImageBitmap(file);
      const bitmap = await resizeBitmapForPreview(decodedBitmap, getMaxBackgroundTextureSize());
      backgroundImageFileRef.current = file;
      setOptions(prev => {
        prev.backgroundImageBitmap?.close();
        return { ...prev, backgroundImageBitmap: bitmap };
      });
      setStatusMessage(text.statusBgLoaded(file.name));
    } catch (err) {
      console.error('BG load failed:', err);
      setStatusMessage(text.statusBgLoadFailed);
    } finally {
      e.target.value = '';
    }
  };

  const clearBackgroundImage = () => {
    backgroundImageFileRef.current = null;
    setOptions(prev => {
      prev.backgroundImageBitmap?.close();
      return { ...prev, backgroundImageBitmap: null };
    });
    setBgPickerOpen(false);
    setBgPickerAdvancedOpen(false);
  };

  // Recompute pitchMin/Max for a given center (keeps current span from slider).
  // Default sliderVal reads from ref so stale closures (wheel handler) get the live value.
  const applyPitchWindow = (center: number, sliderVal: number = pitchSliderRef.current) => {
    const minSpan = 36;
    const maxSpan = 127;
    const span = Math.round(minSpan + (maxSpan - minSpan) * sliderVal);
    const halfSpan = span / 2;
    let pMin = Math.round(center - halfSpan);
    let pMax = pMin + span;
    if (pMin < 0) { pMin = 0; pMax = span; }
    if (pMax > 127) { pMax = 127; pMin = 127 - span; }
    setOptions(prev => ({ ...prev, pitchMin: pMin, pitchMax: pMax }));
    // Keep center state in sync if clamping shifted it
    const actualCenter = Math.round((pMin + pMax) / 2);
    midiPitchCenterRef.current = actualCenter;
    if (actualCenter !== center) setMidiPitchCenter(actualCenter);
  };

  const handlePitchCenterScroll = (center: number) => {
    const clamped = Math.max(0, Math.min(127, center));
    midiPitchCenterRef.current = clamped;
    setMidiPitchCenter(clamped);
    applyPitchWindow(clamped);
  };

  // Toggle repeat: propagate to audio element
  useEffect(() => {
    if (audioRef.current) audioRef.current.loop = repeatMode;
  }, [repeatMode]);

  // Keep refs in sync for global listeners
  useEffect(() => { selectedTrackRef.current = selectedTrack; }, [selectedTrack]);
  useEffect(() => { scrollSliderRef.current = scrollSlider; }, [scrollSlider]);
  useEffect(() => { viewDurationRef.current = viewDuration; }, [viewDuration]);
  useEffect(() => { midiPitchCenterRef.current = midiPitchCenter; }, [midiPitchCenter]);
  useEffect(() => { pitchSliderRef.current = pitchSlider; }, [pitchSlider]);
  useEffect(() => { timelineBootstrappedRef.current = false; }, [audioFile, midiData]);

  useEffect(() => {
    if (!duration) return;
    if (timelineBootstrappedRef.current && viewDuration > 0 && viewDuration <= duration) return;
    timelineBootstrappedRef.current = true;
    const defaultDuration = duration * DEFAULT_HORIZ_RATIO;
    applyHorizontalViewport(0, defaultDuration, duration);
  }, [DEFAULT_HORIZ_RATIO, applyHorizontalViewport, duration, viewDuration]);

  useEffect(() => {
    if (!duration) return;
    const liveViewDuration = viewDurationRef.current;
    const centeredStart = currentTime - liveViewDuration / 2;
    applyHorizontalViewport(centeredStart, liveViewDuration);
  }, [applyHorizontalViewport, currentTime, duration]);

  useEffect(() => {
    if (options.backgroundImageBitmap && bgPickerOpen) {
      setBgPickerOpen(false);
      setBgPickerAdvancedOpen(false);
    }
  }, [options.backgroundImageBitmap, bgPickerOpen]);

  const seekBy = (delta: number) => {
    if (!audioRef.current) return;
    seekToVideoTime(videoTimeRef.current + delta);
  };

  const showSeekHint = (dir: 'fwd' | 'bwd', step: number) => {
    if (seekHintTimerRef.current) window.clearTimeout(seekHintTimerRef.current);
    setSeekHint(prev => {
      if (prev && prev.dir === dir) {
        return { dir, amount: prev.amount + step, key: prev.key + 1 };
      }
      return { dir, amount: step, key: Date.now() };
    });
    seekHintTimerRef.current = window.setTimeout(() => setSeekHint(null), 500);
  };

  const handleCenterPaneWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const accelKey = e.ctrlKey || e.metaKey;
    if (accelKey && e.shiftKey) {
      // V zoom (pitch range)
      const delta = -Math.sign(e.deltaY) * 0.05;
      handlePitchRange(pitchSliderRef.current + delta);
      return;
    }
    if (accelKey) {
      const delta = -Math.sign(e.deltaY) * 0.1;
      handleHorizZoom(scrollSliderRef.current + delta);
      return;
    }
    if (e.shiftKey) {
      seekBy(Math.sign(e.deltaY) * 0.5);
      return;
    }
    // Plain wheel → scroll pitch center vertically (up = higher pitch)
    const step = 2;
    handlePitchCenterScroll(midiPitchCenterRef.current + (e.deltaY < 0 ? step : -step));
  };

  useEffect(() => {
    const onWindowWheel = (e: WheelEvent) => {
      const accelKey = e.ctrlKey || e.metaKey;
      if (!accelKey) return;
      const target = e.target as Node | null;
      if (!target) return;
      if (!appShellRef.current?.contains(target)) return;
      e.preventDefault();
    };
    window.addEventListener('wheel', onWindowWheel, { passive: false, capture: true });
    return () => {
      window.removeEventListener('wheel', onWindowWheel, { capture: true });
    };
  }, []);

  useEffect(() => {
    const handlePageHide = () => {
      if (exportWorkerRef.current) {
        console.warn('[worker forced terminate] pagehide cleanup');
        exportWorkerRef.current.terminate();
        exportWorkerRef.current = null;
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    return () => window.removeEventListener('pagehide', handlePageHide);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Ignore text inputs / textareas / contentEditable
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayRef.current?.();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seekBy(-5);
        showSeekHint('bwd', 5);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seekBy(5);
        showSeekHint('fwd', 5);
      } else if (e.key === 'm' || e.key === 'M') {
        const t = selectedTrackRef.current;
        if (t !== null) {
          e.preventDefault();
          setMutedTracks(prev => {
            const next = !prev[t];
            if (next) setSoloTracks(s => ({ ...s, [t]: false }));
            return { ...prev, [t]: next };
          });
        }
      } else if (e.key === 's' || e.key === 'S') {
        const t = selectedTrackRef.current;
        if (t !== null) {
          e.preventDefault();
          setSoloTracks(prev => {
            const next = !prev[t];
            if (next) setMutedTracks(m => ({ ...m, [t]: false }));
            return { ...prev, [t]: next };
          });
        }
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setIsPreviewMaximized(prev => !prev);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePitchRange = (v: number) => {
    // v: 0 = min range (3 octaves = 36 semitones), 1 = max range (full 127)
    // Keep zoom anchored to the current viewport center to avoid directional drift.
    const clamped = clamp(v, 0, 1);
    const span = Math.round(PITCH_MIN_SPAN + (PITCH_MAX_SPAN - PITCH_MIN_SPAN) * clamped);
    const currentMin = optionsRef.current.pitchMin ?? 0;
    const currentMax = optionsRef.current.pitchMax ?? 127;
    const fallbackCenter = (currentMin + currentMax) / 2;
    const refCenter = midiPitchCenterRef.current;
    const currentCenter = Number.isFinite(refCenter) ? clamp(refCenter, 0, 127) : fallbackCenter;
    setPitchSlider(clamped);
    applyPitchViewport(currentCenter - span / 2, span);
  };

  // Ctrl/Cmd + Click on any slider to reset to its default value
  const resetOnCtrlClick = (reset: () => void) =>
    (e: React.MouseEvent<HTMLInputElement>) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        reset();
      }
    };

  const handleHorizZoom = (v: number) => {
    const clamped = Math.max(-1, Math.min(1, +v.toFixed(2)));
    if (duration > 0) {
      const centerTime = isPlayingRef.current ? currentTime : (viewStartTime + viewDuration / 2);
      const nextDuration = duration * horizRatioFromSlider(clamped);
      applyHorizontalViewport(centerTime - nextDuration / 2, nextDuration);
    }
  };

  const bindGlobalPointerDrag = (
    onMove: (ev: PointerEvent) => void,
    onFinalize: (reason: 'pointerup' | 'pointercancel' | 'blur') => void
  ) => {
    const finalize = (reason: 'pointerup' | 'pointercancel' | 'blur') => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', onBlur);
      if (reason !== 'pointerup') {
        console.warn(`[listener cleanup anomaly] drag finalized via ${reason}`);
      }
      onFinalize(reason);
    };
    const onPointerUp = () => finalize('pointerup');
    const onPointerCancel = () => finalize('pointercancel');
    const onBlur = () => finalize('blur');

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onPointerUp, { once: true });
    window.addEventListener('pointercancel', onPointerCancel, { once: true });
    window.addEventListener('blur', onBlur, { once: true });
  };

  const startPlaybackSeekEdit = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!playbackSeekRef.current || !duration) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = playbackSeekRef.current.getBoundingClientRect();
    const barWidth = Math.max(1, rect.width);

    const applyFromClientX = (clientX: number) => {
      const ratio = clamp((clientX - rect.left) / barWidth, 0, 1);
      seekToVideoTime(ratio * duration);
    };

    applyFromClientX(e.clientX);

    const onMove = (ev: PointerEvent) => {
      applyFromClientX(ev.clientX);
    };
    bindGlobalPointerDrag(onMove, () => { });
  };

  const startVerticalScrollEdit = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!verticalRangeRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = verticalRangeRef.current.getBoundingClientRect();
    const barHeight = Math.max(1, rect.height);
    const viewPitchStart = options.pitchMin ?? 0;
    const viewPitchDuration = Math.max((options.pitchMax ?? 127) - (options.pitchMin ?? 0), PITCH_MIN_SPAN);
    const thumbHeight = Math.max(16, (viewPitchDuration / TOTAL_PITCH_RANGE) * barHeight);
    const maxThumbTop = Math.max(0, barHeight - thumbHeight);
    const thumbTop = maxThumbTop > 0
      ? (1 - (viewPitchStart / Math.max(0.001, TOTAL_PITCH_RANGE - viewPitchDuration))) * maxThumbTop
      : 0;
    const downY = e.clientY - rect.top;
    const insideThumb = downY >= thumbTop && downY <= (thumbTop + thumbHeight);
    const dragOffset = insideThumb ? (downY - thumbTop) : (thumbHeight / 2);

    const onMove = (ev: PointerEvent) => {
      const y = ev.clientY - rect.top;
      const nextThumbTop = clamp(y - dragOffset, 0, maxThumbTop);
      const nextStartPitch = maxThumbTop > 0
        ? (1 - (nextThumbTop / maxThumbTop)) * Math.max(0, TOTAL_PITCH_RANGE - viewPitchDuration)
        : 0;
      applyPitchViewport(nextStartPitch, viewPitchDuration);
    };
    bindGlobalPointerDrag(onMove, () => { });
  };

  const handleVerticalZoom = (v: number) => {
    // Keep vertical slider behavior identical to Ctrl/Shift+wheel zoom path.
    // This avoids desync between two different zoom math implementations.
    handlePitchRange(v);
  };

  const startExport = async (type: 'mp4' | 'webm') => {
    if (!midiDataRef.current || !audioFile) {
      setStatusMessage(text.statusExportNeedsInputs);
      return;
    }
    setIsExporting(true);
    setProgress(0);
    setStatusMessage(text.statusDecodingAudio);
    try {
      const arrayBuffer = await audioFile.arrayBuffer();
      const audioCtx = new AudioContext();
      let audioBuffer: AudioBuffer;
      try {
        audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
      } finally {
        await safeCloseAudioContext(audioCtx);
      }
      const channels: Float32Array[] = [];
      for (let i = 0; i < audioBuffer.numberOfChannels; i++) channels.push(audioBuffer.getChannelData(i));
      const audioSamples = { sampleRate: audioBuffer.sampleRate, channels };

      // Re-decode from the original file when available so preview downscaling
      // does not reduce export detail.
      const bgBitmap: ImageBitmap | null = backgroundImageFileRef.current
        ? await createImageBitmap(backgroundImageFileRef.current)
        : optionsRef.current.backgroundImageBitmap
        ? await createImageBitmap(optionsRef.current.backgroundImageBitmap)
        : null;

      const sanitizedMidi = {
        ...midiDataRef.current,
        pitchBend: Object.fromEntries(midiDataRef.current.pitchBend || []),
        cc1: Object.fromEntries(midiDataRef.current.cc1 || []),
      };

      if (exportWorkerRef.current) {
        console.warn('[worker forced terminate] replacing active worker');
        exportWorkerRef.current.terminate();
        exportWorkerRef.current = null;
      }
      const worker = new Worker(new URL('./core/export/video-worker.ts', import.meta.url), { type: 'module' });
      exportWorkerRef.current = worker;
      worker.onerror = (e) => {
        if (!isMountedRef.current) return;
        setStatusMessage(text.statusExportError(e.message || 'Worker runtime error'));
        setIsExporting(false);
        worker.terminate();
        if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
      };
      worker.onmessage = (e) => {
        if (!isMountedRef.current) return;
        if (e.data.progress !== undefined) {
          setProgress(e.data.progress);
        } else if (e.data.status === 'complete') {
          const url = URL.createObjectURL(e.data.blob);
          const a = document.createElement('a');
          a.href = url; a.download = `vidi-export-${Date.now()}.${type}`; a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 2000);
          setIsExporting(false);
          setStatusMessage(text.statusExportComplete);
          worker.terminate();
          if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
        } else if (e.data.error) {
          setStatusMessage(text.statusExportError(e.data.error));
          setIsExporting(false);
          worker.terminate();
          if (exportWorkerRef.current === worker) exportWorkerRef.current = null;
        }
      };

      const workerData = {
        options: buildExportOptions(bgBitmap),
        midiData: sanitizedMidi, audioData: audioSamples, type,
      };
      const transferables: Transferable[] = [];
      if (bgBitmap) transferables.push(bgBitmap);
      audioSamples.channels.forEach(ch => transferables.push(ch.buffer));
      worker.postMessage(workerData, transferables);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatusMessage(text.statusExportError(message));
      setIsExporting(false);
      if (exportWorkerRef.current) {
        console.warn('[worker forced terminate] export exception');
        exportWorkerRef.current.terminate();
        exportWorkerRef.current = null;
      }
    }
  };

  const isExportReady = !!audioFile && !!midiData;
  const hasRequiredInputs = !!audioFile && !!midiData;
  const playbackSeekPct = duration > 0 ? clamp((currentTime / duration) * 100, 0, 100) : 0;
  const liveIntroDelay = scrubPreview.introDelay ?? options.introDelay;
  const liveOffset = scrubPreview.offsetTime ?? (options.offsetTime ?? 0);
  const livePerspective = scrubPreview.perspectiveAmount ?? (options.perspectiveAmount ?? 0.5);
  const liveRoundness = scrubPreview.noteRoundness ?? (options.noteRoundness ?? 0);
  const liveBgImageOpacity = scrubPreview.backgroundImageOpacity ?? (options.backgroundImageOpacity ?? 1);
  const liveCameraReactionPunch = scrubPreview.cameraReactionPunch ?? (options.cameraReactionPunch ?? 0.5);
  const liveCameraReactionShake = scrubPreview.cameraReactionShake ?? (options.cameraReactionShake ?? 0.5);
  const liveAmbientParticleAmount = scrubPreview.ambientParticleAmount ?? (options.ambientParticleAmount ?? 120);
  const liveAmbientParticleSize = scrubPreview.ambientParticleSize ?? (options.ambientParticleSize ?? 1.5);
  const liveAmbientDriftSpeed = scrubPreview.ambientDriftSpeed ?? (options.ambientDriftSpeed ?? 0.6);
  const liveAmbientOpacity = scrubPreview.ambientOpacity ?? (options.ambientOpacity ?? 0.5);
  const liveAmbientDirection = options.ambientDirection === 'top_down' ? 'top_down' : 'right_left';
  const liveCameraReactionSourceTrack = (
    typeof options.cameraReactionSourceTrack === 'number' && trackOrder.includes(options.cameraReactionSourceTrack)
      ? options.cameraReactionSourceTrack
      : null
  );
  const liveBloomIntensity = scrubPreview.bloomIntensity ?? (options.bloomIntensity ?? 0.5);
  const liveBloomRadius = scrubPreview.bloomRadius ?? (options.bloomRadius ?? 25);
  const selectedTrackId = selectedTrack !== null && trackOrder.includes(selectedTrack) ? selectedTrack : null;
  const selectedTrackVisualIndex = selectedTrackId !== null ? Math.max(0, trackOrder.indexOf(selectedTrackId)) : 0;
  const selectedTrackResolved = selectedTrackId !== null
    ? getResolvedTrackSetting(selectedTrackId, selectedTrackVisualIndex)
    : null;
  const allTrackColorSwatch = selectedTrackResolved?.color ?? trackList[0]?.color ?? TRACK_COLORS_UI[0];
  const hasBackgroundImage = !!options.backgroundImageBitmap;
  const pitchSpan = Math.max((options.pitchMax ?? 127) - (options.pitchMin ?? 0), PITCH_MIN_SPAN);
  const verticalVisibleRatio = Math.max(pitchSpan / TOTAL_PITCH_RANGE, V_MIN_RATIO);
  const maxPitchStart = Math.max(0, TOTAL_PITCH_RANGE - pitchSpan);
  const verticalStartRatio = maxPitchStart > 0
    ? clamp((options.pitchMin ?? 0) / maxPitchStart, 0, 1)
    : 0;
  const verticalTopPct = (1 - verticalStartRatio) * (1 - verticalVisibleRatio);
  const cropPadX = Math.max(0, Math.round((previewCanvasSize.width - safeAreaSize.width) / 2));
  const cropPadY = Math.max(0, Math.round((previewCanvasSize.height - safeAreaSize.height) / 2));

  const exportSettingsJson = () => {
    try {
      const blob = new Blob([JSON.stringify(serializeCurrentSettings(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vidi-settings-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMessage(text.statusSettingsExported);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatusMessage(text.statusSettingsExportError(message));
    }
  };

  const importSettingsJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const jsonText = await file.text();
      const migrated = migratePersistedSettings(JSON.parse(jsonText));
      applyPersistedSettings(migrated);
      setCustomPresetDef(buildCustomPresetDefFromPersisted(migrated));
      setActivePreset('custom');
      setPresetMenuOpen(false);
      setStatusMessage(text.statusSettingsImported(file.name));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setStatusMessage(text.statusSettingsImportError(message));
    } finally {
      e.target.value = '';
    }
  };

  const applyGlobalTrackColor = (forcedColor?: number) => {
    if (trackOrder.length === 0) return;
    const sourceTrack = selectedTrack !== null && trackOrder.includes(selectedTrack)
      ? selectedTrack
      : trackOrder[0];
    const sourceIndex = Math.max(0, trackOrder.indexOf(sourceTrack));
    const sourceColor = forcedColor ?? getResolvedTrackSetting(sourceTrack, sourceIndex).color;
    setTrackSettings(prev => {
      const next: Record<number, TrackSetting> = { ...prev };
      trackOrder.forEach((id) => {
        next[id] = {
          color: sourceColor,
          markerShape: prev[id]?.markerShape ?? defaultMarkerShape,
          lineStyle: prev[id]?.lineStyle,
        };
      });
      return next;
    });
    setStatusMessage(text.statusAppliedColorAll);
  };

  const applyGlobalTrackMarker = (forcedShape?: MarkerShape) => {
    if (trackOrder.length === 0) return;
    const sourceTrack = selectedTrack !== null && trackOrder.includes(selectedTrack)
      ? selectedTrack
      : trackOrder[0];
    const sourceShape = forcedShape ?? getResolvedTrackSetting(sourceTrack).markerShape;
    setTrackSettings(prev => {
      const next: Record<number, TrackSetting> = { ...prev };
      trackOrder.forEach((id, idx) => {
        next[id] = {
          color: prev[id]?.color ?? getDefaultTrackColor(id, idx),
          markerShape: sourceShape,
          lineStyle: prev[id]?.lineStyle,
        };
      });
      return next;
    });
    setDefaultMarkerShape(sourceShape);
    setOptions(prev => ({ ...prev, defaultMarkerShape: sourceShape }));
    setStatusMessage(text.statusAppliedMarkerAll);
  };

  const applyVisualPreset = useCallback((key: PresetMenuKey) => {
    const def = getPresetDef(key);
    const presetMarker = def.markerShape ?? defaultMarkerShape;
    setPresetMenuOpen(false);
    setActivePreset(key);
    setDefaultMarkerShape(presetMarker);
    setOptions(prev => ({
      ...prev,
      ...PRESET_RESET_OPTIONS,
      ...def.options,
      defaultMarkerShape: presetMarker,
    }));
    if ((def.palette || def.markerShape) && trackOrder.length > 0) {
      setTrackSettings(prev => {
        const next: Record<number, TrackSetting> = { ...prev };
        trackOrder.forEach((id, idx) => {
          next[id] = {
            color: def.palette
              ? def.palette[idx % def.palette.length]
              : (prev[id]?.color ?? getDefaultTrackColor(id, idx)),
            markerShape: def.markerShape ?? (prev[id]?.markerShape ?? defaultMarkerShape),
            lineStyle: prev[id]?.lineStyle,
          };
        });
        return next;
      });
    }
    setStatusMessage(text.statusPreset(uiLang === 'ja' ? def.labelJa : def.label));
  }, [defaultMarkerShape, getDefaultTrackColor, getPresetDef, text, trackOrder, uiLang]);

  const selectEmojiMarker = (emoji: string) => {
    const nextEmoji = emoji.trim();
    if (!nextEmoji) return;
    setOptions(prev => ({ ...prev, markerEmoji: nextEmoji, defaultMarkerShape: 'emoji' }));
    applyGlobalTrackMarker('emoji');
    setDefaultMarkerShape('emoji');
    setMarkerEmojiPickerOpen(false);
    setMarkerEmojiPickerPos(null);
  };

  const toggleEmojiMarkerPicker = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pickerW = 332;
    const pickerH = 372;
    const x = Math.max(8, Math.min(rect.right - pickerW, window.innerWidth - pickerW - 8));
    const downY = rect.bottom + 6;
    const upY = rect.top - pickerH - 6;
    const y = (downY + pickerH <= window.innerHeight - 8) ? downY : Math.max(8, upY);
    setMarkerEmojiPickerPos({ x, y });
    setMarkerEmojiPickerOpen(prev => !prev);
  };

  const handleMarkerEmojiClick = (emojiData: EmojiClickData) => {
    selectEmojiMarker(emojiData.emoji);
  };

  const startPaneResize = (mode: 'left' | 'right') => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startLeft = leftPaneWidth;
    const startRight = rightPaneWidth;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (mode === 'left') {
        const next = clamp(startLeft + dx, 188, 420);
        setLeftPaneWidth(next);
        return;
      }
      const next = clamp(startRight - dx, 280, 460);
      setRightPaneWidth(next);
    };

    bindGlobalPointerDrag(onMove, () => { });
  };

  const shellStyle = {
    '--left-pane-width': `${leftPaneWidth}px`,
    '--right-pane-width': `${rightPaneWidth}px`,
    '--left-splitter-width': '1px',
    '--right-splitter-width': '1px',
  } as React.CSSProperties;
  const currentYear = new Date().getFullYear();

  return (
    <div className={`app-shell${isPreviewMaximized ? ' preview-maximized' : ''}`} ref={appShellRef} style={shellStyle} onClick={() => {
      setColorPickerTrack(null);
      setColorPickerPos(null);
      setTrackColorAdvancedOpen(false);
      setBgPickerOpen(false);
      setBgPickerAdvancedOpen(false);
      setAllTrackColorPickerOpen(false);
      setAllTrackColorAdvancedOpen(false);
      setPresetMenuOpen(false);
    }}>
      {!isPreviewMaximized && (
        <header className="app-header" onClick={e => e.stopPropagation()}>
          <h1 className="app-logo">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="6" cy="6" r="4" fill="#06b6d4" />
              <circle cx="18" cy="6" r="3" fill="#22d3ee" />
              <circle cx="12" cy="18" r="5" fill="#0891b2" />
            </svg>
            VIDI STUDIO
          </h1>
          <div className="header-preset-wrap" onClick={e => e.stopPropagation()} ref={presetControlRef}>
            <div className="header-preset-group">
              <button
                type="button"
                className={`header-preset-btn${presetMenuOpen ? ' open' : ''}`}
                title={tip('Project preset', 'プロジェクトプリセット')}
                onClick={() => setPresetMenuOpen(v => !v)}
              >
                <span className="header-preset-label">Preset</span>
                <span className="header-preset-value">{uiLang === 'ja' ? getPresetDef(activePreset).labelJa : getPresetDef(activePreset).label}</span>
                <span className="header-preset-caret">▼</span>
              </button>
              {presetMenuOpen && (
                <div className="header-preset-menu">
                  {presetMenuKeys.map((key) => {
                    const preset = getPresetDef(key);
                    const label = uiLang === 'ja' ? preset.labelJa : preset.label;
                    return (
                      <button
                        key={key}
                        type="button"
                        className={`header-preset-item${activePreset === key ? ' active' : ''}`}
                        onClick={() => applyVisualPreset(key)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="header-preset-actions">
                <button
                  className="header-action-btn"
                  type="button"
                  title={tip('Export settings file', '設定ファイルをエクスポート')}
                  aria-label={tip('Export settings file', '設定ファイルをエクスポート')}
                  onClick={exportSettingsJson}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 4v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M8 10l4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M5 19h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
                <button
                  className="header-action-btn"
                  type="button"
                  title={tip('Import settings file', '設定ファイルをインポート')}
                  aria-label={tip('Import settings file', '設定ファイルをインポート')}
                  onClick={() => settingsImportRef.current?.click()}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 20V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    <path d="M16 14l-4-4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M5 5h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </div>
            <input
              ref={settingsImportRef}
              type="file"
              hidden
              accept=".json,application/json"
              onChange={importSettingsJson}
            />
          </div>
        </header>
      )}

      <div className="workspace-main">
        {!isPreviewMaximized && (
          <aside
            className="tracks-panel"
            style={{ width: leftPaneWidth, flexBasis: leftPaneWidth }}
            onClick={e => e.stopPropagation()}
            onDragOver={(e) => {
              if (dragTrackId === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragTrackId === null || dropTrackId === null) return;
              setTrackOrder(prev => {
                const from = prev.indexOf(dragTrackId);
                const to = prev.indexOf(dropTrackId);
                if (from < 0 || to < 0 || from === to) return prev;
                const next = [...prev];
                const [moved] = next.splice(from, 1);
                next.splice(to, 0, moved);
                return next;
              });
              setDragTrackId(null);
              setDropTrackId(null);
            }}
          >
            <div className="tracks-header">
              <span>Tracks</span>
              <div className="track-ms-group tracks-header-ms">
                <button
                  className="track-reset-btn"
                  onClick={() => {
                    setMutedTracks({});
                    setSoloTracks({});
                  }}
                  title={text.tooltipResetTrackState}
                >
                  Reset
                </button>
              </div>
            </div>
            {trackList.length === 0 ? (
              <div className="tracks-empty">{text.tracksEmpty}</div>
            ) : trackList.map((track, visualIdx) => {
              const hex = toHexColor(track.color);
              const isSelected = selectedTrack === track.index;
              const isDragging = dragTrackId === track.index;
              const isDropTarget = dragTrackId !== null && !isDragging && dropTrackId === track.index;
              return (
                <div
                  className={`track-item${isSelected ? ' selected' : ''}${isDragging ? ' dragging' : ''}${isDropTarget ? ' drop-target' : ''}`}
                  key={track.index}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', String(track.index));
                    e.dataTransfer.effectAllowed = 'move';
                    setDragTrackId(track.index);
                    setDropTrackId(track.index);
                  }}
                  onDragOver={e => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragTrackId === null) return;
                    if (dropTrackId !== track.index) setDropTrackId(track.index);
                  }}
                  onDrop={e => {
                    e.preventDefault();
                    if (dragTrackId === null || dropTrackId === null) return;
                    setTrackOrder(prev => {
                      const from = prev.indexOf(dragTrackId);
                      const to = prev.indexOf(dropTrackId);
                      if (from < 0 || to < 0 || from === to) return prev;
                      const next = [...prev];
                      const [moved] = next.splice(from, 1);
                      next.splice(to, 0, moved);
                      return next;
                    });
                    setDragTrackId(null);
                    setDropTrackId(null);
                  }}
                  onDragEnd={() => {
                    setDragTrackId(null);
                    setDropTrackId(null);
                  }}
                  onClick={() => {
                    setSelectedTrack(track.index);
                    setActiveSettingsTab('style');
                  }}
                >
                  <div
                    className="track-color-bar track-color-trigger"
                    style={{ background: hex }}
                    onClick={(e) => openTrackColorPicker(e, track.index)}
                  >
                    <span className="track-number">{visualIdx + 1}</span>
                    <svg className="track-palette-icon" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M12 3C7 3 3 6.8 3 11.5c0 2.8 2.1 5 4.7 5h1.7c.8 0 1.4.6 1.4 1.4 0 1.7 1.4 3.1 3.1 3.1 4.2 0 7.1-3.3 7.1-7.4C21 7.8 17.1 3 12 3Z"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <circle cx="7.8" cy="10.5" r="1.1" fill="currentColor" />
                      <circle cx="10.9" cy="8.4" r="1.1" fill="currentColor" />
                      <circle cx="14.6" cy="8.9" r="1.1" fill="currentColor" />
                    </svg>
                  </div>
                  <div className="track-content">
                    <div className="track-row">
                      <div className="track-ms-group" onClick={e => e.stopPropagation()}>
                        <button
                          className={`track-mute-btn${mutedTracks[track.index] ? ' muted' : ''}`}
                          onClick={() => {
                            const next = !mutedTracks[track.index];
                            setMutedTracks(prev => ({ ...prev, [track.index]: next }));
                            if (next) setSoloTracks(prev => ({ ...prev, [track.index]: false }));
                          }}
                          title={tip('Mute (M)', 'ミュート (M)')}
                        >M</button>
                        <button
                          className={`track-solo-btn${soloTracks[track.index] ? ' soloed' : ''}`}
                          onClick={() => {
                            const next = !soloTracks[track.index];
                            setSoloTracks(prev => ({ ...prev, [track.index]: next }));
                            if (next) setMutedTracks(prev => ({ ...prev, [track.index]: false }));
                          }}
                          title={tip('Solo (S)', 'ソロ (S)')}
                        >S</button>
                      </div>
                      <span className="track-name">{track.name}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </aside>
        )}
        {!isPreviewMaximized && (
          <div
            className="pane-resizer pane-resizer--left"
            role="separator"
            aria-label={tip('Resize tracks panel', 'トラックパネルの幅を変更')}
            onPointerDown={startPaneResize('left')}
          />
        )}

        <div className="center-pane" ref={centerPaneRef} onWheel={handleCenterPaneWheel}>
          <div className="preview-stage">
            <div
              className={`preview-section${previewFileDropActive ? ' drop-file-over' : ''}`}
              ref={previewRef}
              onClick={handlePreviewClick}
              onDoubleClick={handlePreviewDoubleClick}
              onDragEnter={handlePreviewFileDragEnter}
              onDragOver={handlePreviewFileDragOver}
              onDragLeave={handlePreviewFileDragLeave}
              onDrop={handlePreviewFileDrop}
              style={{ cursor: 'pointer' }}
            >
              {!hasRequiredInputs && (
                <div className="input-gate" onClick={e => e.stopPropagation()}>
                  <div className="input-gate-card">
                    <div className="input-gate-title">{text.startProject}</div>
                    <div className="input-gate-subtitle">{text.gateSubtitle}</div>
                    <div className="input-gate-grid">
                      <label
                        className={`input-gate-upload${audioFile ? ' done' : ''}${audioDropActive ? ' drag-over' : ''}`}
                        onDragOver={handleGateDragOver}
                        onDragEnter={() => setAudioDropActive(true)}
                        onDragLeave={() => setAudioDropActive(false)}
                        onDrop={handleAudioDrop}
                      >
                        <input type="file" hidden accept="audio/*" onChange={handleAudioUpload} />
                        <span className="input-gate-icon">{audioFile ? '✓' : '♪'}</span>
                        <span>{audioFile ? 'AUDIO LOADED' : 'LOAD AUDIO'}</span>
                        <span className="input-gate-upload-hint">
                          {tip('Click to upload or drag & drop', 'クリックしてアップロード または ドラッグ&ドロップ')}
                        </span>
                        {audioFile && <span className="input-gate-file" title={audioFile.name}>{truncateFileName(audioFile.name)}</span>}
                      </label>
                      <label
                        className={`input-gate-upload${midiData ? ' done' : ''}${midiDropActive ? ' drag-over' : ''}`}
                        onDragOver={handleGateDragOver}
                        onDragEnter={() => setMidiDropActive(true)}
                        onDragLeave={() => setMidiDropActive(false)}
                        onDrop={handleMidiDrop}
                      >
                        <input type="file" hidden accept=".mid,.midi" onChange={handleMidiUpload} />
                        <span className="input-gate-icon">{midiData ? '✓' : '♩'}</span>
                        <span>{midiData ? 'MIDI LOADED' : 'LOAD MIDI'}</span>
                        <span className="input-gate-upload-hint">
                          {tip('Click to upload or drag & drop', 'クリックしてアップロード または ドラッグ&ドロップ')}
                        </span>
                        {midiData && midiFileName && <span className="input-gate-file" title={midiFileName}>{truncateFileName(midiFileName)}</span>}
                      </label>
                    </div>
                  </div>
                </div>
              )}
              <div className="preview-safe-wrap">
                <div
                  className="preview-safe-area"
                  style={{ width: `${previewCanvasSize.width}px`, height: `${previewCanvasSize.height}px` }}
                >
                  <canvas ref={canvasRef} className="preview-canvas" />
                  <div className="preview-crop-mask preview-crop-mask--top" style={{ height: `${cropPadY}px` }} />
                  <div className="preview-crop-mask preview-crop-mask--bottom" style={{ height: `${cropPadY}px` }} />
                  <div
                    className="preview-crop-mask preview-crop-mask--left"
                    style={{ width: `${cropPadX}px`, top: `${cropPadY}px`, bottom: `${cropPadY}px` }}
                  />
                  <div
                    className="preview-crop-mask preview-crop-mask--right"
                    style={{ width: `${cropPadX}px`, top: `${cropPadY}px`, bottom: `${cropPadY}px` }}
                  />
                  <div
                    className="preview-crop-overlay"
                    style={{
                      left: `${cropPadX}px`,
                      top: `${cropPadY}px`,
                      width: `${safeAreaSize.width}px`,
                      height: `${safeAreaSize.height}px`,
                    }}
                  />
                </div>
              </div>
              {playHint && (
                <div key={playHint.key} className="play-hint">
                  {playHint.playing
                    ? <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21" /></svg>
                    : <svg width="36" height="36" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>}
                </div>
              )}
              {seekHint && (
                <div key={seekHint.key} className={`seek-hint seek-hint--${seekHint.dir}`}>
                  {seekHint.dir === 'bwd'
                    ? <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><polygon points="11,5 4,12 11,19" /><polygon points="20,5 13,12 20,19" /></svg>
                    : <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><polygon points="4,5 11,12 4,19" /><polygon points="13,5 20,12 13,19" /></svg>}
                  <span>{seekHint.amount}s</span>
                </div>
              )}
              {volumeHint && (
                <div key={volumeHint.key} className="volume-hint">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </svg>
                  <span>{volumeHint.percent}%</span>
                </div>
              )}
              {uploadToast && (
                <div key={uploadToast.key} className="upload-toast">
                  {uploadToast.message}
                </div>
              )}
              {isExporting && (
                <div className="overlay">
                  <div className="loader" />
                  <p>Exporting… {Math.round(progress * 100)}%</p>
                </div>
              )}
            </div>
            <div className="timeline-v-controls">
              <div
                ref={verticalRangeRef}
                className="timeline-vrangebar"
                title={tip('Preview vertical move bar (Wheel)', 'プレビューの縦方向移動バー (Wheel)')}
                aria-label={tip('Preview vertical move bar (Wheel)', 'プレビューの縦方向移動バー (Wheel)')}
                onPointerDown={startVerticalScrollEdit}
              >
                <div
                  className="timeline-vrange-window"
                  style={{
                    top: `${verticalTopPct * 100}%`,
                    height: `${verticalVisibleRatio * 100}%`,
                  }}
                />
              </div>
              <div className="timeline-vzoom">
                <button
                  className="timeline-zoom-btn"
                  title={tip('Zoom out vertically', '縦方向に縮小します')}
                  aria-label={tip('Zoom out vertically', '縦方向に縮小')}
                  onClick={() => handleVerticalZoom(pitchSlider + 0.05)}
                >−</button>
                <div className="timeline-vzoom-slider-wrap">
                  <input
                    className="timeline-zoom-slider timeline-zoom-slider--v"
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={pitchSlider}
                    title={tip('Vertical zoom bar (Ctrl + Shift + Wheel)', '縦方向の拡大縮小バー (Ctrl + Shift + Wheel)')}
                    aria-label={tip('Vertical zoom bar (Ctrl + Shift + Wheel)', '縦方向の拡大縮小バー (Ctrl + Shift + Wheel)')}
                    onChange={e => handleVerticalZoom(parseFloat(e.target.value))}
                    onClick={resetOnCtrlClick(() => handleVerticalZoom(0.5))}
                  />
                </div>
                <button
                  className="timeline-zoom-btn"
                  title={tip('Zoom in vertically', '縦方向に拡大します')}
                  aria-label={tip('Zoom in vertically', '縦方向に拡大')}
                  onClick={() => handleVerticalZoom(pitchSlider - 0.05)}
                >+</button>
              </div>
            </div>
          </div>

          <div
            className={`control-bar${isPreviewMaximized ? ' control-bar--overlay' : ''}${isPreviewMaximized && !isMaxControlBarVisible ? ' control-bar--hidden' : ''}`}
            onClick={e => e.stopPropagation()}
            onMouseEnter={() => {
              maxControlBarHoverRef.current = true;
              if (isPreviewMaximized) {
                setIsMaxControlBarVisible(true);
              }
            }}
            onMouseLeave={() => {
              maxControlBarHoverRef.current = false;
              if (isPreviewMaximized) {
                scheduleMaxControlsHide();
              }
            }}
          >
            <div className="control-top-row">
              <div
                ref={playbackSeekRef}
                className="playback-seekbar"
                title={tip('Preview seek bar (Shift + Wheel)', 'プレビューのシークバー (Shift + Wheel)')}
                aria-label={tip('Preview seek bar (Shift + Wheel)', 'プレビューのシークバー (Shift + Wheel)')}
                onPointerDown={startPlaybackSeekEdit}
              >
                <div className="playback-seekbar-fill" style={{ width: `${playbackSeekPct}%` }}>
                  <span className="playback-seekbar-thumb" />
                </div>
              </div>
              <div className="timeline-hzoom">
                <button
                  className="timeline-zoom-btn"
                  title={tip('Zoom out horizontally', '横方向に縮小します')}
                  aria-label={tip('Zoom out horizontally', '横方向に縮小')}
                  onClick={() => handleHorizZoom(scrollSlider - 0.05)}
                >−</button>
                <input
                  className="timeline-zoom-slider timeline-zoom-slider--h"
                  type="range"
                  min="-1"
                  max="1"
                  step="0.01"
                  value={scrollSlider}
                  title={tip('Horizontal zoom bar (Ctrl + Wheel)', '横方向の拡大縮小バー (Ctrl + Wheel)')}
                  aria-label={tip('Horizontal zoom bar (Ctrl + Wheel)', '横方向の拡大縮小バー (Ctrl + Wheel)')}
                  onChange={e => handleHorizZoom(parseFloat(e.target.value))}
                  onClick={resetOnCtrlClick(() => handleHorizZoom(0))}
                />
                <button
                  className="timeline-zoom-btn"
                  title={tip('Zoom in horizontally', '横方向に拡大します')}
                  aria-label={tip('Zoom in horizontally', '横方向に拡大')}
                  onClick={() => handleHorizZoom(scrollSlider + 0.05)}
                >+</button>
              </div>
            </div>
            <div className="transport-bar">
              <div className="transport-left">
                <button className={`transport-btn${repeatMode ? ' active' : ''}`} onClick={() => setRepeatMode(m => !m)} title={text.tooltipRepeat}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
                  </svg>
                </button>
                <button className="transport-btn transport-btn--play" onClick={togglePlay} title={isPlaying ? tip('Pause (Space)', '一時停止 (Space)') : tip('Play (Space)', '再生 (Space)')}>
                  {isPlaying
                    ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
                    : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5,3 19,12 5,21" /></svg>}
                </button>
                <span className="time-display">{formatTime(currentTime)} / {formatTime(duration)}</span>
                <div className="volume-group">
                  <button className="transport-btn" onClick={() => setIsMuted(!isMuted)} title={isMuted ? text.tooltipUnmuteAudio : text.tooltipMuteAudio}>
                    {isMuted
                      ? <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M11 5L6 9H2v6h4l5 4V5z" /><line x1="23" y1="9" x2="17" y2="15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /><line x1="17" y1="9" x2="23" y2="15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
                      : <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M11 5L6 9H2v6h4l5 4V5z" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>}
                  </button>
                  <input
                    className="volume-slider" type="range" min="0" max="1" step="0.05"
                    value={isMuted ? 0 : volume}
                    onClick={resetOnCtrlClick(() => { setVolume(DEFAULT_VOLUME); setIsMuted(false); })}
                    onChange={e => {
                      const v = parseFloat(e.target.value);
                      setVolume(v);
                      if (v === 0) setIsMuted(true);
                      else if (isMuted) setIsMuted(false);
                    }}
                  />
                </div>
              </div>
              <div className="transport-right">
                <div className="bpm-display">
                  <span className="bpm-label">BPM</span>
                  <span className="bpm-value">{midiData?.bpm ?? '—'}</span>
                </div>
                <button
                  className="transport-btn"
                  onClick={togglePreviewMaximize}
                  title={isPreviewMaximized ? tip('Exit maximized preview (F)', '最大化表示を終了 (F)') : tip('Maximize preview (F)', 'プレビューを最大化 (F)')}
                >
                  {isPreviewMaximized ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M9 9L3 3M3 8V3h5M15 15l6 6M16 21h5v-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M8 8L3 3M3 3v4M3 3h4M16 16l5 5M21 21v-4M21 21h-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {!isPreviewMaximized && (
          <>
            <div
              className="pane-resizer pane-resizer--right"
              role="separator"
              aria-label={tip('Resize inspector panel', 'インスペクターパネルの幅を変更')}
              onPointerDown={startPaneResize('right')}
            />
            <aside
              className="inspector-panel"
              style={{ width: rightPaneWidth, flexBasis: rightPaneWidth }}
              onClick={e => e.stopPropagation()}
            >
              <div className="inspector-tabs">
                {([
                  ['style', 'Style'],
                  ['fx', 'FX'],
                  ['project', 'Export'],
                ] as const).map(([tab, label]) => (
                  <button
                    key={tab}
                    className={`inspector-tab-btn${activeSettingsTab === tab ? ' active' : ''}`}
                    onClick={() => setActiveSettingsTab(tab)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="inspector-scroll">
                {activeSettingsTab === 'style' && (
                  <>
                    <section className="inspector-section">
                      <button className="inspector-section-head" title={tip('Note style settings', 'ノートスタイルを設定します')} onClick={() => toggleSection('style_appearance')}>
                        <span>Note</span><span>{sectionOpen.style_appearance ? '−' : '+'}</span>
                      </button>
                      {sectionOpen.style_appearance && (
                        <div className="inspector-section-body">
                          <div className="inspector-field inspector-field--row">
                            <span className="inspector-label" title={tip('Applies marker shape to all tracks.', '全トラックのマーカー形状を設定します。')}>Marker</span>
                            <div className="marker-shape-group" ref={markerControlRef}>
                              {([
                                ['diamond', '◆', 'Diamond', 'ひし形'],
                                ['heart', '♥', 'Heart', 'ハート'],
                              ] as const).map(([shape, icon, enLabel, jaLabel]) => (
                                <button
                                  key={shape}
                                  className={`marker-shape-btn${(options.defaultMarkerShape ?? defaultMarkerShape) === shape ? ' active' : ''}`}
                                  onClick={() => applyGlobalTrackMarker(shape)}
                                  title={tip(enLabel, jaLabel)}
                                  aria-label={tip(enLabel, jaLabel)}
                                  aria-pressed={(options.defaultMarkerShape ?? defaultMarkerShape) === shape}
                                >{icon}</button>
                              ))}
                              <button
                                className={`marker-shape-btn marker-shape-btn--plus${(options.defaultMarkerShape ?? defaultMarkerShape) === 'emoji' ? ' active' : ''}`}
                                onClick={toggleEmojiMarkerPicker}
                                title={tip('Pick marker emoji', 'マーカー絵文字を選択')}
                                aria-label={tip('Pick marker emoji', 'マーカー絵文字を選択')}
                                aria-pressed={(options.defaultMarkerShape ?? defaultMarkerShape) === 'emoji'}
                              >
                                🙂
                              </button>
                              <button
                                className={`marker-shape-btn${(options.defaultMarkerShape ?? defaultMarkerShape) === 'none' ? ' active' : ''}`}
                                onClick={() => applyGlobalTrackMarker('none')}
                                title={tip('None', 'なし')}
                                aria-label={tip('None', 'なし')}
                                aria-pressed={(options.defaultMarkerShape ?? defaultMarkerShape) === 'none'}
                              >∅</button>
                            </div>
                          </div>
                          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
                            <span className="inspector-label" title={tip('Sets the note line shape.', 'ノートの線の形状を設定します。')}>Line</span>
                            <div className="line-style-group">
                              {([
                                ['solid', 'Solid', '実線'],
                                ['gradient', 'Gradient', 'グラデーション'],
                                ['outline', 'Outline', 'アウトライン'],
                                ['dashed', 'Dashed', '点線'],
                              ] as const).map(([mode, enLabel, jaLabel]) => (
                                <button
                                  key={mode}
                                  className={`line-style-btn line-style-btn--icon-only${(options.noteLineStyle ?? 'solid') === mode ? ' active' : ''}`}
                                  onClick={() => setOptions(prev => ({ ...prev, noteLineStyle: mode }))}
                                  title={tip(enLabel, jaLabel)}
                                  aria-label={tip(enLabel, jaLabel)}
                                  aria-pressed={(options.noteLineStyle ?? 'solid') === mode}
                                >
                                  <span className={`line-style-icon line-style-icon--${mode}`} />
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
                            <span className="inspector-label" title={tip('Sets how the hit effect spreads when a note plays.', '音が出る瞬間のエフェクトの広がりを設定します。')}>Ripple</span>
                            <div className="ripple-style-group">
                              {([
                                ['ring', 'Ring', 'リング'],
                                ['flare', 'Flare', 'フレア'],
                                ['spark', 'Spark', 'スパーク'],
                                ['none', 'None', 'なし'],
                              ] as const).map(([mode, enLabel, jaLabel]) => (
                                <button
                                  key={mode}
                                  className={`ripple-style-btn${(options.noteRippleStyle ?? 'ring') === mode ? ' active' : ''}`}
                                  onClick={() => setOptions(prev => ({ ...prev, noteRippleStyle: mode }))}
                                  title={tip(enLabel, jaLabel)}
                                  aria-label={tip(enLabel, jaLabel)}
                                  aria-pressed={(options.noteRippleStyle ?? 'ring') === mode}
                                >
                                  <span className={`ripple-style-icon ripple-style-icon--${mode}`} />
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
                            <span className="inspector-label" title={tip('Sets the line animation when a note plays.', '音が出る瞬間の線のアニメーションを設定します。')}>Animation</span>
                            <div className="animation-style-group">
                              {([
                                ['sink', 'Sink', '沈む'],
                                ['stretch', 'Pluck', '弾く'],
                              ] as const satisfies readonly [NoteAnimationStyle, string, string][]).map(([mode, enLabel, jaLabel]) => (
                                <button
                                  key={mode}
                                  className={`animation-style-btn${(options.noteAnimationStyle ?? 'sink') === mode ? ' active' : ''}`}
                                  onClick={() => setOptions(prev => ({ ...prev, noteAnimationStyle: mode }))}
                                  title={tip(enLabel, jaLabel)}
                                  aria-label={tip(enLabel, jaLabel)}
                                  aria-pressed={(options.noteAnimationStyle ?? 'sink') === mode}
                                >
                                  <span className={`animation-style-icon animation-style-icon--${mode}`} />
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="inspector-field inspector-field--row">
                            <span className="inspector-label" title={tip('Switches between square and rounded note corners.', 'ノートの角の丸みを切り替えます。')}>Rounded</span>
                            <button
                              className={`ui-switch${liveRoundness >= 0.5 ? ' on' : ''}`}
                              onClick={() => {
                                const next = liveRoundness >= 0.5 ? 0 : 1;
                                previewScrubOption({ noteRoundness: next });
                                commitScrubOption({ noteRoundness: next });
                              }}
                              aria-label="Toggle roundness"
                              aria-pressed={liveRoundness >= 0.5}
                            >
                              <span className="ui-switch-track" />
                              <span className="ui-switch-thumb" />
                            </button>
                          </div>
                          <div className="inspector-field inspector-field--row">
                            <span className="inspector-label" title={tip('Apply color to all tracks', '全トラックに色を適用します。')}>All Track Color</span>
                            <div className="all-track-color-wrap" ref={allTrackColorControlRef}>
                              <button
                                className="track-color-circle"
                                style={{ background: toHexColor(allTrackColorSwatch) }}
                                onClick={() => setAllTrackColorPickerOpen(v => {
                                  const next = !v;
                                  if (!next) setAllTrackColorAdvancedOpen(false);
                                  return next;
                                })}
                              />
                              {allTrackColorPickerOpen && (
                                <div className="all-track-color-popup">
                                  <div className="all-track-color-palette">
                                    {COLOR_PICKER_PALETTE.map(c => (
                                      <button
                                        key={c}
                                        className="color-swatch"
                                        style={{ background: toHexColor(c) }}
                                        onClick={() => applyGlobalTrackColor(c)}
                                      />
                                    ))}
                                  </div>
                                  <button
                                    className={`color-popup-toggle${allTrackColorAdvancedOpen ? ' open' : ''}`}
                                    onClick={() => setAllTrackColorAdvancedOpen(v => !v)}
                                  >
                                    <span>{allTrackColorAdvancedOpen ? '−' : '+'}</span>
                                    <span>Custom Color</span>
                                  </button>
                                  {allTrackColorAdvancedOpen && (
                                    renderAdvancedColorEditor(
                                      options.trackColors?.[selectedTrackRef.current ?? 0] ?? COLOR_PICKER_PALETTE[0],
                                      applyGlobalTrackColor,
                                      'All track color wheel',
                                      'Brightness',
                                      'all-track-color-wheel',
                                    )
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </section>

                    <section className="inspector-section">
                      <button className="inspector-section-head" title={tip('Background settings', '背景を設定します')} onClick={() => toggleSection('style_background')}>
                        <span>Background</span><span>{sectionOpen.style_background ? '−' : '+'}</span>
                      </button>
                      {sectionOpen.style_background && (
                        <div className="inspector-section-body">
                          <div className="inspector-field inspector-field--row">
                            <span className="inspector-label" title={tip('Background color', '背景色を設定します。')}>Color</span>
                            <div className="setting-ctrl" ref={bgColorControlRef}>
                              <button
                                className={`bg-tile bg-tile--round${hasBackgroundImage ? ' disabled' : ''}`}
                                style={{ background: toHexColor(options.backgroundColor) }}
                                disabled={hasBackgroundImage}
                                onClick={e => {
                                  e.stopPropagation();
                                  if (hasBackgroundImage) return;
                                  setBgPickerOpen(o => {
                                    const next = !o;
                                    if (!next) setBgPickerAdvancedOpen(false);
                                    return next;
                                  });
                                }}
                              />
                              {bgPickerOpen && (
                                <div className="color-popup color-popup--down-out-left" onClick={e => e.stopPropagation()}>
                                  <div className="color-popup-palette">
                                    {BG_PALETTE.map(c => (
                                      <button
                                        key={c}
                                        className={`color-swatch${options.backgroundColor === c ? ' active' : ''}`}
                                        style={{ background: toHexColor(c) }}
                                        onClick={() => { setOptions(prev => ({ ...prev, backgroundColor: c })); }}
                                      />
                                    ))}
                                  </div>
                                  <button
                                    className={`color-popup-toggle${bgPickerAdvancedOpen ? ' open' : ''}`}
                                    onClick={() => setBgPickerAdvancedOpen(v => !v)}
                                  >
                                    <span>{bgPickerAdvancedOpen ? '−' : '+'}</span>
                                    <span>Custom Color</span>
                                  </button>
                                  {bgPickerAdvancedOpen && (
                                    renderAdvancedColorEditor(
                                      options.backgroundColor,
                                      color => setOptions(prev => ({ ...prev, backgroundColor: color })),
                                      'Background color wheel',
                                      'Brightness',
                                    )
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="inspector-field inspector-field--row">
                            <span className="inspector-label" title={tip('Sets the background image.', '背景画像を設定します。')}>Image</span>
                            <div className="settings-inline-actions">
                              <label className="settings-mini-btn">
                                <input type="file" hidden accept="image/*" onChange={handleImageUpload} />
                                Upload
                              </label>
                              {hasBackgroundImage && (
                                <button
                                  className="settings-mini-btn settings-mini-btn--danger"
                                  onClick={clearBackgroundImage}
                                  title={tip('Remove background image', '背景画像を削除します。')}
                                >
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                    <path d="M3 6h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                    <path d="M8 6V4h8v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                    <path d="M6 6l1 14h10l1-14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                  </svg>
                                </button>
                              )}
                            </div>
                          </div>
                          {hasBackgroundImage && (
                            <div className="inspector-subgroup inspector-subgroup--tight">
                              <NumberScrubber
                                label="Opacity"
                                tooltip={tip('Controls how visible the background image is.', '背景画像の表示の濃さを調整します。')}
                                value={liveBgImageOpacity}
                                min={0}
                                max={1}
                                step={0.01}
                                digits={2}
                                defaultValue={1}
                                compact
                                onPreview={next => previewScrubOption({ backgroundImageOpacity: next })}
                                onCommit={next => commitScrubOption({ backgroundImageOpacity: next })}
                              />
                            </div>
                          )}
                          <NumberScrubber
                            label="Perspective"
                            tooltip={tip('Increases or decreases the scene depth feel.', 'シーンの奥行き感を調整します。')}
                            value={livePerspective}
                            min={0}
                            max={1}
                            step={0.01}
                            digits={2}
                            defaultValue={0.5}
                            compact
                            onPreview={next => previewScrubOption({ perspectiveAmount: next })}
                            onCommit={next => commitScrubOption({ perspectiveAmount: next })}
                          />
                          <div className="inspector-field inspector-field--row">
                            <span className="inspector-label" title={tip('Show or hide playhead line', 'プレイヘッド線の表示を切り替えます。')}>Playhead</span>
                            <button
                              className={`ui-switch${options.showPlayheadLine ? ' on' : ''}`}
                              onClick={() => setOptions(prev => ({ ...prev, showPlayheadLine: !prev.showPlayheadLine }))}
                              aria-label="Toggle playhead"
                              aria-pressed={options.showPlayheadLine}
                            >
                              <span className="ui-switch-track" />
                              <span className="ui-switch-thumb" />
                            </button>
                          </div>
                          {options.showPlayheadLine && (
                            <div className="inspector-subgroup">
                              <div className="inspector-field inspector-field--row">
                                <span className="inspector-label" title={tip('Changes the playhead line color.', 'プレイヘッド線の色を変更します。')}>Color</span>
                                <div className="setting-ctrl" ref={playheadColorControlRef}>
                                  <button
                                    className={`settings-color-dot-btn${playheadColorPickerOpen ? ' active' : ''}`}
                                    style={{ background: toHexColor(options.playheadColor ?? 0xffffff) }}
                                    onClick={e => {
                                      e.stopPropagation();
                                      setPlayheadColorPickerOpen(v => {
                                        const next = !v;
                                        if (!next) setPlayheadColorAdvancedOpen(false);
                                        return next;
                                      });
                                    }}
                                  />
                                  {playheadColorPickerOpen && (
                                    <div className="color-popup color-popup--down-out-left" onClick={e => e.stopPropagation()}>
                                      <div className="color-popup-palette">
                                        {COLOR_PICKER_PALETTE.map(c => (
                                          <button
                                            key={c}
                                            className={`color-swatch${(options.playheadColor ?? 0xffffff) === c ? ' active' : ''}`}
                                            style={{ background: toHexColor(c) }}
                                            onClick={() => setOptions(prev => ({ ...prev, playheadColor: c }))}
                                          />
                                        ))}
                                      </div>
                                      <button
                                        className={`color-popup-toggle${playheadColorAdvancedOpen ? ' open' : ''}`}
                                        onClick={() => setPlayheadColorAdvancedOpen(v => !v)}
                                      >
                                        <span>{playheadColorAdvancedOpen ? '−' : '+'}</span>
                                        <span>Custom Color</span>
                                      </button>
                                      {playheadColorAdvancedOpen && (
                                        renderAdvancedColorEditor(
                                          options.playheadColor ?? 0xffffff,
                                          color => setOptions(prev => ({ ...prev, playheadColor: color })),
                                          'Playhead color wheel',
                                          'Brightness',
                                        )
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </section>

                  </>
                )}

                {activeSettingsTab === 'fx' && (
                  <section className="inspector-section">
                    <button className="inspector-section-head" title={tip('Effect settings', 'エフェクトを設定します')} onClick={() => toggleSection('fx_camera')}>
                      <span>FX</span><span>{sectionOpen.fx_camera ? '−' : '+'}</span>
                    </button>
                    {sectionOpen.fx_camera && (
                      <div className="inspector-section-body">
                        <div className="inspector-field inspector-field--row">
                          <span className="inspector-label" title={tip('Global glow effect', '画面全体の発光エフェクトを追加します。')}>Bloom</span>
                          <button
                            className={`ui-switch${options.bloomEnabled ? ' on' : ''}`}
                            onClick={() => setOptions(prev => ({ ...prev, bloomEnabled: !prev.bloomEnabled }))}
                            aria-label="Toggle bloom"
                            aria-pressed={options.bloomEnabled}
                          >
                            <span className="ui-switch-track" />
                            <span className="ui-switch-thumb" />
                          </button>
                        </div>
                        {options.bloomEnabled && (
                          <div className="inspector-subgroup">
                            <NumberScrubber
                              label="Intensity"
                              tooltip={tip('Makes bright areas glow more strongly.', '明るい部分の光り方を強くします。')}
                              value={liveBloomIntensity}
                              min={0}
                              max={1}
                              step={0.01}
                              digits={2}
                              defaultValue={0.5}
                              compact
                              onPreview={next => previewScrubOption({ bloomIntensity: next })}
                              onCommit={next => commitScrubOption({ bloomIntensity: next })}
                            />
                            <NumberScrubber
                              label="Radius"
                              tooltip={tip('Widens or narrows the glow spread.', '発光が広がる範囲を調整します。')}
                              value={liveBloomRadius}
                              min={0}
                              max={50}
                              step={1}
                              digits={0}
                              defaultValue={25}
                              compact
                              onPreview={next => previewScrubOption({ bloomRadius: next })}
                              onCommit={next => commitScrubOption({ bloomRadius: next })}
                            />
                          </div>
                        )}
                        <div className="inspector-field inspector-field--row">
                          <span className="inspector-label" title={tip('Camera shake and zoom reaction from note hits.', '音に合わせてカメラの揺れやズームを追加します。')}>Camera Shake</span>
                          <button
                            className={`ui-switch${options.cameraReactionEnabled ? ' on' : ''}`}
                            onClick={() => setOptions(prev => ({
                              ...prev,
                              cameraReactionEnabled: !prev.cameraReactionEnabled,
                              cameraReactionSourceTrack: (!prev.cameraReactionEnabled && trackOrder.length > 0)
                                ? (typeof prev.cameraReactionSourceTrack === 'number' && trackOrder.includes(prev.cameraReactionSourceTrack)
                                  ? prev.cameraReactionSourceTrack
                                  : trackOrder[0])
                                : prev.cameraReactionSourceTrack,
                            }))}
                            aria-label="Toggle camera shake"
                            aria-pressed={options.cameraReactionEnabled}
                          >
                            <span className="ui-switch-track" />
                            <span className="ui-switch-thumb" />
                          </button>
                        </div>
                        {options.cameraReactionEnabled && (
                          <div className="inspector-subgroup">
                            <div className="inspector-field inspector-field--row">
                              <span className="inspector-label" title={tip('Uses this track to trigger camera movement.', 'このトラックの音でカメラを動かします。')}>Source Track</span>
                              <select
                                className="inspector-select"
                                value={liveCameraReactionSourceTrack ?? trackOrder[0] ?? -1}
                                disabled={trackList.length === 0}
                                onChange={e => {
                                  const next = Number.parseInt(e.target.value, 10);
                                  if (Number.isFinite(next)) {
                                    setOptions(prev => ({ ...prev, cameraReactionSourceTrack: next }));
                                  }
                                }}
                              >
                                {trackList.map(track => (
                                  <option key={track.index} value={track.index}>
                                    #{track.index + 1} {track.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <NumberScrubber
                              label="Zoom Intensity"
                              tooltip={tip('Controls how strongly the camera zooms on hits.', '音が出るときのズームの強さを調整します。')}
                              value={liveCameraReactionPunch}
                              min={0}
                              max={1}
                              step={0.01}
                              digits={2}
                              defaultValue={0.5}
                              compact
                              onPreview={next => previewScrubOption({ cameraReactionPunch: next })}
                              onCommit={next => commitScrubOption({ cameraReactionPunch: next })}
                            />
                            <NumberScrubber
                              label="Shake intensity"
                              tooltip={tip('Controls how strongly the camera shakes on hits.', '音が出るときのカメラ揺れの強さを調整します。')}
                              value={liveCameraReactionShake}
                              min={0}
                              max={1}
                              step={0.01}
                              digits={2}
                              defaultValue={0.5}
                              compact
                              onPreview={next => previewScrubOption({ cameraReactionShake: next })}
                              onCommit={next => commitScrubOption({ cameraReactionShake: next })}
                            />
                          </div>
                        )}
                        <div className="inspector-field inspector-field--row">
                          <span className="inspector-label inspector-label--nowrap" title={tip('Ambient particle effect', '背景に流れるパーティクルを追加します。')}>Particles</span>
                          <button
                            className={`ui-switch${options.ambientEnabled ? ' on' : ''}`}
                            onClick={() => setOptions(prev => ({ ...prev, ambientEnabled: !prev.ambientEnabled }))}
                            aria-label="Toggle ambient particles"
                            aria-pressed={options.ambientEnabled}
                          >
                            <span className="ui-switch-track" />
                            <span className="ui-switch-thumb" />
                          </button>
                        </div>
                        {options.ambientEnabled && (
                          <div className="inspector-subgroup">
                            <div className="inspector-field inspector-field--row">
                              <span className="inspector-label" title={tip('Changes particle movement direction.', 'パーティクルが流れる方向を変更します。')}>Direction</span>
                              <select
                                className="inspector-select"
                                value={liveAmbientDirection}
                                onChange={e => {
                                  const next = e.target.value === 'right_left' ? 'right_left' : 'top_down';
                                  setOptions(prev => ({ ...prev, ambientDirection: next }));
                                }}
                              >
                                <option value="top_down">Top to Bottom</option>
                                <option value="right_left">Right to Left</option>
                              </select>
                            </div>
                            <NumberScrubber
                              label="Amount"
                              tooltip={tip('Changes how many particles are visible.', '表示するパーティクルの数を調整します。')}
                              value={liveAmbientParticleAmount}
                              min={0}
                              max={500}
                              step={1}
                              digits={0}
                              defaultValue={120}
                              compact
                              onPreview={next => previewScrubOption({ ambientParticleAmount: Math.round(next) })}
                              onCommit={next => commitScrubOption({ ambientParticleAmount: Math.round(next) })}
                            />
                            <NumberScrubber
                              label="Size"
                              tooltip={tip('Changes particle size.', 'パーティクルの大きさを調整します。')}
                              value={liveAmbientParticleSize}
                              min={0.5}
                              max={3}
                              step={0.01}
                              digits={2}
                              defaultValue={1.5}
                              compact
                              onPreview={next => previewScrubOption({ ambientParticleSize: next })}
                              onCommit={next => commitScrubOption({ ambientParticleSize: next })}
                            />
                            <NumberScrubber
                              label="Speed"
                              tooltip={tip('Changes how fast particles drift.', 'パーティクルが流れる速さを調整します。')}
                              value={liveAmbientDriftSpeed}
                              min={0}
                              max={2}
                              step={0.01}
                              digits={2}
                              defaultValue={0.6}
                              compact
                              onPreview={next => previewScrubOption({ ambientDriftSpeed: next })}
                              onCommit={next => commitScrubOption({ ambientDriftSpeed: next })}
                            />
                            <NumberScrubber
                              label="Opacity"
                              tooltip={tip('Changes particle visibility strength.', 'パーティクルの見え方の強さを調整します。')}
                              value={liveAmbientOpacity}
                              min={0}
                              max={1}
                              step={0.01}
                              digits={2}
                              defaultValue={0.5}
                              compact
                              onPreview={next => previewScrubOption({ ambientOpacity: next })}
                              onCommit={next => commitScrubOption({ ambientOpacity: next })}
                            />
                            <div className="inspector-field inspector-field--row">
                              <span className="inspector-label" title={tip('Changes particle color.', 'パーティクルの色を変更します。')}>Color</span>
                              <div className="setting-ctrl" ref={particleColorControlRef}>
                                <button
                                  className={`settings-color-dot-btn${particleColorPickerOpen ? ' active' : ''}`}
                                  style={{ background: toHexColor(options.ambientParticleColor ?? 0xffffff) }}
                                  onClick={e => {
                                    e.stopPropagation();
                                    setParticleColorPickerOpen(v => {
                                      const next = !v;
                                      if (!next) setParticleColorAdvancedOpen(false);
                                      return next;
                                    });
                                  }}
                                />
                                {particleColorPickerOpen && (
                                  <div className="color-popup color-popup--down-out-left" onClick={e => e.stopPropagation()}>
                                    <div className="color-popup-palette">
                                      {COLOR_PICKER_PALETTE.map(c => (
                                        <button
                                          key={c}
                                          className={`color-swatch${(options.ambientParticleColor ?? 0xffffff) === c ? ' active' : ''}`}
                                          style={{ background: toHexColor(c) }}
                                          onClick={() => setOptions(prev => ({ ...prev, ambientParticleColor: c }))}
                                        />
                                      ))}
                                    </div>
                                    <button
                                      className={`color-popup-toggle${particleColorAdvancedOpen ? ' open' : ''}`}
                                      onClick={() => setParticleColorAdvancedOpen(v => !v)}
                                    >
                                      <span>{particleColorAdvancedOpen ? '−' : '+'}</span>
                                      <span>Custom Color</span>
                                    </button>
                                    {particleColorAdvancedOpen && (
                                      renderAdvancedColorEditor(
                                        options.ambientParticleColor ?? 0xffffff,
                                        color => setOptions(prev => ({ ...prev, ambientParticleColor: color })),
                                        'Particle color wheel',
                                        'Brightness',
                                      )
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}

                {activeSettingsTab === 'project' && (
                  <>
                    <section className="inspector-section">
                      <button className="inspector-section-head" title={tip('Video and export settings', '動画サイズと書き出しを設定します')} onClick={() => toggleSection('project_screen')}>
                        <span>Video</span><span>{sectionOpen.project_screen ? '−' : '+'}</span>
                      </button>
                      {sectionOpen.project_screen && (
                        <div className="inspector-section-body">
                          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
                            <span className="inspector-label" title={tip('Changes output frame shape.', '出力画面の縦横比を変更します。')}>Aspect</span>
                            <div className="settings-pill-group">
                              {([
                                '16:9',
                                '4:3',
                                '1:1',
                                '9:16',
                              ] as const).map((label) => (
                                <button
                                  key={label}
                                  className={`settings-pill-btn${aspectPreset === label ? ' active' : ''}`}
                                  onClick={() => setAspectPreset(label)}
                                >{label}</button>
                              ))}
                            </div>
                          </div>
                          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
                            <span className="inspector-label" title={tip('Sets the output short-edge resolution.', '出力の短辺解像度を設定します。')}>Resolution</span>
                            <div className="settings-pill-group">
                              {SHORT_EDGE_PRESETS.map((value) => (
                                <button
                                  key={value}
                                  className={`settings-pill-btn${shortEdgeResolution === value ? ' active' : ''}`}
                                  onClick={() => setShortEdgeResolution(value)}
                                >{value}p</button>
                              ))}
                            </div>
                          </div>
                          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
                            <span className="inspector-label" title={tip('Sets export frame rate.', '書き出しのフレームレートを設定します。')}>FPS</span>
                            <div className="settings-pill-group">
                              {EXPORT_FPS_PRESETS.map((value) => (
                                <button
                                  key={value}
                                  className={`settings-pill-btn${exportFps === value ? ' active' : ''}`}
                                  onClick={() => setExportFps(value)}
                                >{value}</button>
                              ))}
                            </div>
                          </div>
                          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
                            <span className="inspector-label" title={tip('Adjusts export quality and file size.', '書き出し品質とファイルサイズを調整します。')}>Quality</span>
                            <div className="settings-pill-group">
                              {EXPORT_BITRATE_PRESETS.map((value) => (
                                <button
                                  key={value}
                                  className={`settings-pill-btn${exportBitrateMbps === value ? ' active' : ''}`}
                                  onClick={() => setExportBitrateMbps(value)}
                                >{EXPORT_QUALITY_LABELS[value] === 'LOW' ? 'Low' : EXPORT_QUALITY_LABELS[value] === 'MIDDLE' ? 'Middle' : 'High'}</button>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}
                    </section>
                    <section className="inspector-section">
                      <button className="inspector-section-head" title={tip('Timing settings', '再生タイミングを設定します')} onClick={() => toggleSection('project_sync')}>
                        <span>Timing</span><span>{sectionOpen.project_sync ? '−' : '+'}</span>
                      </button>
                      {sectionOpen.project_sync && (
                        <div className="inspector-section-body">
                          <NumberScrubber
                            label="Intro"
                            tooltip={tip('Adds silence before playback starts.', '再生前の待機時間を調整します。')}
                            value={liveIntroDelay}
                            min={-2}
                            max={2}
                            step={0.1}
                            unit="s"
                            digits={1}
                            defaultValue={0}
                            compact
                            onPreview={next => previewScrubOption({ introDelay: next })}
                            onCommit={next => commitScrubOption({ introDelay: next })}
                          />
                          <NumberScrubber
                            label="Offset"
                            tooltip={tip('Adjusts audio timing forward/backward against MIDI.', 'MIDIに対する音声のタイミングを前後に調整します。')}
                            value={liveOffset}
                            min={-2}
                            max={2}
                            step={0.05}
                            unit="s"
                            digits={2}
                            defaultValue={0}
                            compact
                            onPreview={next => previewScrubOption({ offsetTime: next })}
                            onCommit={next => commitScrubOption({ offsetTime: next })}
                          />
                        </div>
                      )}
                    </section>
                    <section className="inspector-section">
                      <button className="inspector-section-head" onClick={() => toggleSection('project_storage')}>
                        <span>{text.infoSection}</span><span>{sectionOpen.project_storage ? '−' : '+'}</span>
                      </button>
                      {sectionOpen.project_storage && (
                        <div className="inspector-section-body">
                          <p className="info-copy">VIDI STUDIO v{APP_VERSION}</p>
                          <p className="info-note">{text.infoDisclaimerTitle}</p>
                          <p className="info-note">{text.infoDisclaimerBody}</p>
                          <p className="info-note">{text.infoPrivacyTitle}</p>
                          <p className="info-note">{text.infoPrivacyBody}</p>
                          <p className="info-copy">© {currentYear} <a href="https://www.dozingwhale.net/" target="_blank" rel="noreferrer">DOZING WHALE</a></p>
                        </div>
                      )}
                    </section>
                  </>
                )}
              </div>
              <div className="inspector-footer">
                <button className="export-btn inspector-export-btn" onClick={() => startExport('mp4')} disabled={!isExportReady || isExporting}>
                  Export MP4
                </button>
              </div>
            </aside>
          </>
        )}
      </div>

      {/* Floating track color picker (escapes tracks-panel overflow) */}
      {colorPickerTrack !== null && colorPickerPos && (
        <div
          className="color-popup color-popup--floating"
          style={{ left: colorPickerPos.x, top: colorPickerPos.y }}
          onClick={e => e.stopPropagation()}
        >
          <div className="color-popup-palette">
            {COLOR_PICKER_PALETTE.map(c => (
              <button
                key={c}
                className={`color-swatch${trackSettings[colorPickerTrack]?.color === c ? ' active' : ''}`}
                style={{ background: toHexColor(c) }}
                onClick={() => {
                  setTrackColor(colorPickerTrack, c);
                  setColorPickerTrack(null);
                  setColorPickerPos(null);
                  setTrackColorAdvancedOpen(false);
                }}
              />
            ))}
          </div>
          <button
            className={`color-popup-toggle${trackColorAdvancedOpen ? ' open' : ''}`}
            onClick={() => setTrackColorAdvancedOpen(v => !v)}
          >
            <span>{trackColorAdvancedOpen ? '−' : '+'}</span>
            <span>Custom Color</span>
          </button>
          {trackColorAdvancedOpen && (
            renderAdvancedColorEditor(
              colorPickerTrack === null ? COLOR_PICKER_PALETTE[0] : getResolvedTrackSetting(colorPickerTrack).color,
              color => setTrackColor(colorPickerTrack, color),
              'Track color wheel',
              'Brightness',
            )
          )}
        </div>
      )}
      {markerEmojiPickerOpen && markerEmojiPickerPos && (
        <div
          className="marker-emoji-picker marker-emoji-picker--floating"
          style={{ left: markerEmojiPickerPos.x, top: markerEmojiPickerPos.y }}
          ref={markerEmojiPickerRef}
          role="menu"
          aria-label={tip('Marker emoji picker', 'マーカー絵文字ピッカー')}
          onClick={e => e.stopPropagation()}
        >
          <EmojiPicker
            onEmojiClick={handleMarkerEmojiClick}
            emojiStyle={EmojiStyle.NATIVE}
            theme={Theme.DARK}
            autoFocusSearch
            lazyLoadEmojis
            searchPlaceholder={tip('Search emoji...', '絵文字を検索')}
            previewConfig={{ showPreview: false }}
            skinTonesDisabled
            width={320}
            height={360}
          />
        </div>
      )}
      <span className="status-hidden" aria-live="polite">{statusMessage}</span>
    </div>
  );
}

export default App
