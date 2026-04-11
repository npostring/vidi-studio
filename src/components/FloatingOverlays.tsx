import { lazy, Suspense } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { TrackSetting } from '../core/settings/settingsSchema';

const EmojiPicker = lazy(async () => {
  const mod = await import('emoji-picker-react');
  return { default: mod.default };
});

type FloatingOverlaysProps = {
  colorPickerTrack: number | null;
  colorPickerPos: { x: number; y: number } | null;
  trackSettings: Record<number, TrackSetting>;
  colorPickerPalette: number[];
  toHexColor: (n: number) => string;
  setTrackColor: (trackId: number, color: number) => void;
  setColorPickerTrack: (value: number | null) => void;
  setColorPickerPos: (value: { x: number; y: number } | null) => void;
  trackColorAdvancedOpen: boolean;
  setTrackColorAdvancedOpen: (value: boolean | ((prev: boolean) => boolean)) => void;
  getResolvedTrackSetting: (trackId: number, fallbackVisualIndex?: number) => { color: number };
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    wheelLabel: string,
    brightnessLabel: string,
    wheelClassName?: string,
  ) => ReactNode;
  markerEmojiPickerOpen: boolean;
  markerEmojiPickerPos: { x: number; y: number } | null;
  markerEmojiPickerRef: RefObject<HTMLDivElement | null>;
  tip: (en: string, ja: string) => string;
  onSelectEmoji: (emoji: string) => void;
  statusMessage: string;
};

export function FloatingOverlays({
  colorPickerTrack,
  colorPickerPos,
  trackSettings,
  colorPickerPalette,
  toHexColor,
  setTrackColor,
  setColorPickerTrack,
  setColorPickerPos,
  trackColorAdvancedOpen,
  setTrackColorAdvancedOpen,
  getResolvedTrackSetting,
  renderAdvancedColorEditor,
  markerEmojiPickerOpen,
  markerEmojiPickerPos,
  markerEmojiPickerRef,
  tip,
  onSelectEmoji,
  statusMessage,
}: FloatingOverlaysProps) {
  return (
    <>
      {colorPickerTrack !== null && colorPickerPos && (
        <div
          className="color-popup color-popup--floating"
          style={{ left: colorPickerPos.x, top: colorPickerPos.y }}
          onClick={e => e.stopPropagation()}
        >
          <div className="color-popup-palette">
            {colorPickerPalette.map(c => (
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
              colorPickerTrack === null ? colorPickerPalette[0] : getResolvedTrackSetting(colorPickerTrack).color,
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
          <Suspense fallback={<div className="emoji-picker-loading">{tip('Loading emoji picker...', '絵文字ピッカーを読み込み中...')}</div>}>
            <EmojiPicker
              onEmojiClick={(emojiData) => onSelectEmoji(emojiData.emoji)}
              autoFocusSearch
              lazyLoadEmojis
              searchPlaceholder={tip('Search emoji...', '絵文字を検索')}
              previewConfig={{ showPreview: false }}
              skinTonesDisabled
              width={320}
              height={360}
            />
          </Suspense>
        </div>
      )}
      <span className="status-hidden" aria-live="polite">{statusMessage}</span>
    </>
  );
}
