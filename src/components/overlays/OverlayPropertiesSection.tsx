import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ELEMENT_ENTRANCE_OPTIONS } from '../../core/engine/elementAnimation';
import type { PreviewRenderOptions } from '../../core/engine/renderOptions';
import { useOutsideDismiss } from '../../hooks/useOutsideDismiss';
import { AnchoredColorPopup } from '../AnchoredColorPopup';
import { ColorPalette } from '../ColorPalette';
import { FontPicker } from '../FontPicker';
import { NumberScrubber } from '../NumberScrubber';

export type OverlayElementKey = 'chord' | 'title';

const POSITION_OPTIONS: Array<{ value: NonNullable<PreviewRenderOptions['titlePosition']>; label: string }> = [
  { value: 'top-left', label: '↖ Top left' },
  { value: 'top-center', label: '↑ Top center' },
  { value: 'top-right', label: '↗ Top right' },
  { value: 'bottom-right', label: '↘ Bottom right' },
  { value: 'bottom-center', label: '↓ Bottom center' },
  { value: 'bottom-left', label: '↙ Bottom left' },
];

/**
 * Titles are capped at 2 lines; if 3+ lines are pasted, join extra lines with spaces instead of dropping line 2.
 */
const normalizeTwoLineTitle = (raw: string): string => {
  const lines = raw.split(/\r?\n/);
  if (lines.length <= 2) return lines.join('\n').slice(0, 200);
  return `${lines[0]}\n${lines.slice(1).join(' ')}`.slice(0, 200);
};

type OverlayPropertiesSectionProps = {
  selectedElement: OverlayElementKey;
  titleEnabled: boolean;
  chordEnabled: boolean;
  trackList: Array<{ index: number; name: string }>;
  tip: (en: string, ja: string) => string;
  toHexColor: (n: number) => string;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
};

export function OverlayPropertiesSection(props: OverlayPropertiesSectionProps) {
  const {
    selectedElement, titleEnabled, chordEnabled, trackList, tip, toHexColor,
    colorPickerPalette, customColorSlots, saveCustomColor, options, setOptions,
  } = props;
  const [pendingChordSlots, setPendingChordSlots] = useState(0);
  const [elementColorPicker, setElementColorPicker] = useState<OverlayElementKey | null>(null);
  const [elementColorAdvancedOpen, setElementColorAdvancedOpen] = useState(false);
  const pendingChordSelectRef = useRef<HTMLSelectElement | null>(null);
  const elementColorControlRef = useRef<HTMLDivElement | null>(null);

  const selectedChordTracks = options.chordTrackIds ?? [];
  const canAddMoreChordTracks = selectedChordTracks.length > 0 && selectedChordTracks.length < trackList.length;
  const effectivePendingChordSlots = canAddMoreChordTracks ? Math.min(1, pendingChordSlots) : 0;
  const visibleChordSlots: Array<number | null> = selectedChordTracks.length + effectivePendingChordSlots > 0
    ? [...selectedChordTracks, ...Array.from({ length: effectivePendingChordSlots }, () => null)]
    : [null];

  const activeColorPicker = elementColorPicker === selectedElement
    && (selectedElement === 'title' ? titleEnabled : chordEnabled)
    ? elementColorPicker
    : null;

  useOutsideDismiss({
    enabled: activeColorPicker !== null,
    refs: [elementColorControlRef],
    ignoreSelectors: ['.color-popup--fixed-anchor'],
    onDismiss: () => {
      setElementColorPicker(null);
      setElementColorAdvancedOpen(false);
    },
    onEscape: () => {
      if (elementColorAdvancedOpen) {
        setElementColorAdvancedOpen(false);
        return;
      }
      setElementColorPicker(null);
    },
    closeOnEscape: true,
  });

  const renderElementColor = (element: OverlayElementKey, color: number, label: string) => (
    <div className="element-color-control" ref={elementColorControlRef}>
      <button
        type="button"
        className={`track-color-bar element-color-trigger${activeColorPicker === element ? ' active' : ''}`}
        style={{ background: toHexColor(color) }}
        title={tip(`Change ${label} color`, `${label}の色を変更`)}
        aria-label={tip(`Change ${label}`, `${label}の色を変更`)}
        onClick={event => {
          event.stopPropagation();
          const next = activeColorPicker === element ? null : element;
          setElementColorPicker(next);
          setElementColorAdvancedOpen(false);
        }}
      />
      {activeColorPicker === element && (
        <AnchoredColorPopup anchorRef={elementColorControlRef} className="color-popup" placement="right">
          <ColorPalette
            tip={tip}
            palette={colorPickerPalette}
            currentColor={color}
            customColorSlots={customColorSlots}
            onSelectColor={next => {
              setOptions(prev => ({ ...prev, [element === 'title' ? 'titleColor' : 'chordColor']: next }));
              setElementColorPicker(null);
              setElementColorAdvancedOpen(false);
            }}
            saveCustomColor={saveCustomColor}
            customColorAdvancedOpen={elementColorAdvancedOpen}
            setCustomColorAdvancedOpen={setElementColorAdvancedOpen}
            colorLabel={`${label} color`}
          />
        </AnchoredColorPopup>
      )}
    </div>
  );

  const isSectionEnabled = selectedElement === 'title' ? titleEnabled : chordEnabled;

  return (
    <fieldset
      className={`overlay-properties${isSectionEnabled ? '' : ' disabled'}`}
      disabled={!isSectionEnabled}
      aria-disabled={!isSectionEnabled}
    >
      {selectedElement === 'chord' && (
        <>
          {visibleChordSlots.map((slot, slotIndex) => (
            <label className="element-property-row" key={slotIndex}>
              <span title={tip('Select a track for chord detection.', 'コード検出に使うトラックを選択します。')}>
                {slotIndex === 0 ? 'Track' : `Track ${slotIndex + 1}`}
              </span>
              <select
                className="track-source-select"
                ref={slotIndex === selectedChordTracks.length ? pendingChordSelectRef : undefined}
                value={slot ?? ''}
                onChange={e => {
                  const value = e.target.value === '' ? null : Number.parseInt(e.target.value, 10);
                  const nextId = typeof value === 'number' && Number.isFinite(value) ? value : null;
                  if (slotIndex < selectedChordTracks.length) {
                    const next = [...selectedChordTracks];
                    if (nextId !== null) next[slotIndex] = nextId;
                    else next.splice(slotIndex, 1);
                    setOptions(prev => ({ ...prev, chordTrackIds: next }));
                    if (next.length === 0) setPendingChordSlots(0);
                  } else if (nextId !== null) {
                    setOptions(prev => ({ ...prev, chordTrackIds: [...selectedChordTracks, nextId] }));
                    setPendingChordSlots(0);
                  }
                }}
              >
                <option value="">-</option>
                {trackList.map(track => (
                  <option
                    key={track.index}
                    value={track.index}
                    disabled={visibleChordSlots.some((other, index) => index !== slotIndex && other === track.index)}
                  >
                    #{track.index + 1} {track.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {canAddMoreChordTracks && effectivePendingChordSlots === 0 && (
            <button
              className="element-add-button"
              type="button"
              aria-label={tip('Add track', 'トラックを追加')}
              title={tip('Add track', 'トラックを追加')}
              onClick={() => {
                flushSync(() => setPendingChordSlots(1));
                const select = pendingChordSelectRef.current as (HTMLSelectElement & { showPicker?: () => void }) | null;
                select?.focus();
                try {
                  select?.showPicker?.();
                } catch {
                  // Fall back to focus only in environments that reject programmatic showPicker()
                }
              }}
            >
              +
            </button>
          )}
          <label className="element-property-row">
            <span title={tip('Sets the chord display position.', 'コード表示の位置を設定します。')}>Position</span>
            <select
              value={options.chordPosition ?? 'top-center'}
              onChange={e => setOptions(prev => ({ ...prev, chordPosition: e.target.value as PreviewRenderOptions['chordPosition'] }))}
            >
              {POSITION_OPTIONS.map(position => <option key={position.value} value={position.value}>{position.label}</option>)}
            </select>
          </label>
          <div className="element-property-row">
            <span title={tip('Sets the chord display color.', 'コード表示の色を設定します。')}>Color</span>
            {renderElementColor('chord', options.chordColor ?? 0x67e8f9, 'Chord Display')}
          </div>
          <div className="element-property-row">
            <NumberScrubber
              label="Size" value={options.chordSize ?? 40} min={16} max={80} step={1} digits={0} defaultValue={40} compact
              tooltip={tip('Drag to adjust chord display size.', 'ドラッグしてコード表示サイズを調整')}
              onPreview={next => setOptions(prev => ({ ...prev, chordSize: next }))}
              onCommit={next => setOptions(prev => ({ ...prev, chordSize: next }))}
            />
          </div>
          <div className="element-property-row">
            <span title={tip('Selects the chord display font.', 'コード表示のフォントを選択します。')}>Font</span>
            <FontPicker tip={tip} value={options.chordFontFamily ?? 'Arial'} enabled={chordEnabled} onChange={font => setOptions(prev => ({ ...prev, chordFontFamily: font }))} />
          </div>
        </>
      )}
      {selectedElement === 'title' && (
        <>
          <label className="element-property-row">
            <span title={tip('Sets the title text.', 'タイトルの文字を設定します。')}>Text</span>
            <textarea
              value={options.titleText ?? ''}
              rows={options.titleText?.includes('\n') ? 2 : 1}
              className={options.titleText?.includes('\n') ? 'multiline' : undefined}
              maxLength={200}
              onKeyDown={e => {
                if (e.key !== 'Enter') return;
                const current = options.titleText ?? '';
                const newlineIdx = current.indexOf('\n');
                if (newlineIdx < 0) return;
                const selStart = e.currentTarget.selectionStart ?? current.length;
                const selEnd = e.currentTarget.selectionEnd ?? current.length;
                const replacesExistingNewline = selStart <= newlineIdx && selEnd > newlineIdx;
                if (!replacesExistingNewline) {
                  // Prevent an existing second line from being truncated when pressing Enter while 2 lines already exist
                  e.preventDefault();
                }
              }}
              onChange={e => setOptions(prev => ({
                ...prev,
                titleText: normalizeTwoLineTitle(e.target.value),
              }))}
              placeholder="Title"
            />
          </label>
          <label className="element-property-row">
            <span title={tip('Sets the title position.', 'タイトルの位置を設定します。')}>Position</span>
            <select
              value={options.titlePosition ?? 'bottom-center'}
              onChange={e => setOptions(prev => ({ ...prev, titlePosition: e.target.value as PreviewRenderOptions['titlePosition'] }))}
            >
              {POSITION_OPTIONS.map(position => <option key={position.value} value={position.value}>{position.label}</option>)}
            </select>
          </label>
          <div className="element-property-row">
            <span title={tip('Sets the title color.', 'タイトルの色を設定します。')}>Color</span>
            {renderElementColor('title', options.titleColor ?? 0xffffff, 'Title')}
          </div>
          <div className="element-property-row">
            <NumberScrubber
              label="Size" value={options.titleSize ?? 40} min={16} max={80} step={1} digits={0} defaultValue={40} compact
              tooltip={tip('Drag to adjust title size.', 'ドラッグしてタイトルサイズを調整')}
              onPreview={next => setOptions(prev => ({ ...prev, titleSize: next }))}
              onCommit={next => setOptions(prev => ({ ...prev, titleSize: next }))}
            />
          </div>
          <div className="element-property-row">
            <span title={tip('Selects the title font.', 'タイトルのフォントを選択します。')}>Font</span>
            <FontPicker tip={tip} value={options.titleFontFamily ?? 'Arial'} enabled={titleEnabled} onChange={font => setOptions(prev => ({ ...prev, titleFontFamily: font }))} />
          </div>
          <label className="element-property-row">
            <span title={tip('Sets the title entrance animation.', 'タイトルの開始アニメーションを設定します。')}>Animation</span>
            <select
              value={options.titleEntrance ?? 'none'}
              onChange={e => setOptions(prev => ({ ...prev, titleEntrance: e.target.value as PreviewRenderOptions['titleEntrance'] }))}
            >
              {ELEMENT_ENTRANCE_OPTIONS.map(animation => <option key={animation.value} value={animation.value}>{animation.label}</option>)}
            </select>
          </label>
        </>
      )}
    </fieldset>
  );
}
