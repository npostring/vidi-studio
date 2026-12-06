import { flushSync } from 'react-dom';
import { useRef, useState, type ReactNode, type DragEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { useOutsideDismiss } from '../hooks/useOutsideDismiss';
import { safeReleasePointerCapture, safeSetPointerCapture } from '../utils/pointer';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { ELEMENT_ENTRANCE_OPTIONS } from '../core/engine/elementAnimation';
import { FontPicker } from './FontPicker';
import { NumberScrubber } from './NumberScrubber';
import { AnchoredColorPopup } from './AnchoredColorPopup';
import { ColorPalette } from './ColorPalette';
import { SectionIcon } from './SectionIcon';

type ElementKey = 'chord' | 'title';

const ELEMENTS: Array<{ key: ElementKey; label: string }> = [
  { key: 'title', label: 'Title' },
  { key: 'chord', label: 'Chord Display' },
];

const POSITION_OPTIONS: Array<{ value: NonNullable<PreviewRenderOptions['titlePosition']>; label: string }> = [
  { value: 'top-left', label: '↖ Top left' },
  { value: 'top-center', label: '↑ Top center' },
  { value: 'top-right', label: '↗ Top right' },
  { value: 'bottom-right', label: '↘ Bottom right' },
  { value: 'bottom-center', label: '↓ Bottom center' },
  { value: 'bottom-left', label: '↙ Bottom left' },
];

type TrackPanelProps = {
  visible: boolean;
  width: number;
  onPanelClick: (e: MouseEvent<HTMLElement>) => void;
  onPanelDragOver: (e: DragEvent<HTMLElement>) => void;
  onPanelDrop: (e: DragEvent<HTMLElement>) => void;
  tracksLabel: string;
  emptyLabel: string;
  tip: (en: string, ja: string) => string;
  hasTracks: boolean;
  trackList: Array<{ index: number; name: string }>;
  toHexColor: (n: number) => string;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  children: ReactNode;
};

export function TrackPanel({
  visible,
  width,
  onPanelClick,
  onPanelDragOver,
  onPanelDrop,
  tracksLabel,
  emptyLabel,
  tip,
  hasTracks,
  trackList,
  toHexColor,
  colorPickerPalette,
  customColorSlots,
  saveCustomColor,
  options,
  setOptions,
  children,
}: TrackPanelProps) {
  const [selectedElement, setSelectedElement] = useState<ElementKey>('title');
  const [pendingChordSlots, setPendingChordSlots] = useState(0);
  const [tracksListHeight, setTracksListHeight] = useState<number | null>(null);
  const [elementColorPicker, setElementColorPicker] = useState<ElementKey | null>(null);
  const [elementColorAdvancedOpen, setElementColorAdvancedOpen] = useState(false);
  const pendingChordSelectRef = useRef<HTMLSelectElement | null>(null);
  const tracksListRef = useRef<HTMLDivElement | null>(null);
  const elementsPanelRef = useRef<HTMLDivElement | null>(null);
  const elementColorControlRef = useRef<HTMLDivElement | null>(null);
  const resizeStartRef = useRef<{ y: number; height: number } | null>(null);
  const selectedChordTracks = options.chordTrackIds ?? [];
  const titleEnabled = options.titleEnabled ?? false;
  const chordEnabled = options.chordEnabled ?? false;
  const effectivePendingChordSlots = selectedChordTracks.length > 0 ? Math.min(1, pendingChordSlots) : 0;
  const visibleChordSlots: Array<number | null> = selectedChordTracks.length + effectivePendingChordSlots > 0
    ? [...selectedChordTracks, ...Array.from({ length: effectivePendingChordSlots }, () => null)]
    : [null];

  const closeElementColorPicker = () => {
    setElementColorPicker(null);
    setElementColorAdvancedOpen(false);
  };

  useOutsideDismiss({
    enabled: elementColorPicker !== null,
    refs: [elementColorControlRef],
    ignoreSelectors: ['.color-popup--fixed-anchor'],
    onDismiss: closeElementColorPicker,
    closeOnEscape: true,
  });

  const selectElement = (element: ElementKey) => {
    if (selectedElement !== element) closeElementColorPicker();
    setSelectedElement(element);
  };

  const toggleElement = (element: ElementKey) => {
    if (element === 'title') {
      const nextEnabled = !titleEnabled;
      if (!nextEnabled) closeElementColorPicker();
      setOptions(prev => ({
        ...prev,
        titleEnabled: nextEnabled,
        titleText: nextEnabled && !(prev.titleText ?? '').trim() ? 'Title' : prev.titleText,
      }));
      selectElement('title');
      return;
    }
    const nextEnabled = !chordEnabled;
    if (!nextEnabled) closeElementColorPicker();
    setOptions(prev => ({
      ...prev,
      chordEnabled: nextEnabled,
      chordTrackIds: nextEnabled && !(prev.chordTrackIds ?? []).length
        ? (trackList[0] ? [trackList[0].index] : [])
        : prev.chordTrackIds,
    }));
    selectElement('chord');
  };
  const startTracksResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    const list = tracksListRef.current;
    if (!list) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    resizeStartRef.current = { y: e.clientY, height: list.getBoundingClientRect().height };
  };
  const moveTracksResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = resizeStartRef.current;
    const panel = e.currentTarget.parentElement;
    const elements = elementsPanelRef.current;
    if (!start || !panel || !elements) return;
    const minTrackHeight = 80;
    const maxTrackHeight = Math.max(
      minTrackHeight,
      panel.clientHeight - elements.getBoundingClientRect().height - 6 - 140,
    );
    const nextHeight = Math.max(minTrackHeight, Math.min(maxTrackHeight, start.height + e.clientY - start.y));
    setTracksListHeight(nextHeight);
  };
  const endTracksResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    safeReleasePointerCapture(e.currentTarget, e.pointerId);
    resizeStartRef.current = null;
  };
  const renderElementColor = (element: ElementKey, color: number, label: string) => (
    <div className="element-color-control" ref={elementColorControlRef}>
      <button
        type="button"
        className={`track-color-bar element-color-trigger${elementColorPicker === element ? ' active' : ''}`}
        style={{ background: toHexColor(color) }}
        title={tip(`Change ${label} color`, `${label}の色を変更`)}
        aria-label={tip(`Change ${label}`, `${label}の色を変更`)}
        onClick={event => {
          event.stopPropagation();
          const next = elementColorPicker === element ? null : element;
          setElementColorPicker(next);
          setElementColorAdvancedOpen(false);
        }}
      />
      {elementColorPicker === element && (element === 'title' ? titleEnabled : chordEnabled) && (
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

  if (!visible) return null;
  return (
    <aside
      className="tracks-panel"
      style={{ width, flexBasis: width }}
      onClick={onPanelClick}
      onDragOver={onPanelDragOver}
      onDrop={onPanelDrop}
    >
      <div className="tracks-header" title={tip('Displays and controls the MIDI tracks.', 'MIDIトラックを表示・操作します。')}>
        <span className="panel-heading-label"><SectionIcon name="tracks" />{tracksLabel}</span>
      </div>
      <div ref={tracksListRef} className="tracks-list-scroll" style={tracksListHeight === null ? undefined : { flex: `0 0 ${tracksListHeight}px` }}>
        {hasTracks ? children : <div className="tracks-empty">{emptyLabel}</div>}
      </div>
      <div
        className="tracks-elements-resizer"
        role="separator"
        aria-orientation="horizontal"
        aria-label={tip('Resize tracks and elements', 'トラックとオーバーレイの境界を変更')}
        onPointerDown={startTracksResize}
        onPointerMove={moveTracksResize}
        onPointerUp={endTracksResize}
        onPointerCancel={endTracksResize}
      />

      <div ref={elementsPanelRef} className="elements-panel">
        <div className="elements-header" title={tip('Displays song information over the video.', '動画上に曲の情報を表示します。')}>
          <span className="panel-heading-label"><SectionIcon name="overlays" />Overlays</span>
        </div>
        <div className="elements-list">
          {ELEMENTS.map(element => (
            <div
              key={element.key}
              className={`element-row${selectedElement === element.key ? ' active' : ''}`}
              role="button"
              tabIndex={0}
              onClick={() => selectElement(element.key)}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  selectElement(element.key);
                }
              }}
              aria-pressed={selectedElement === element.key}
            >
              <span
                className="element-name"
                title={element.key === 'title'
                  ? tip('Displays the song title over the video.', '動画上に曲名を表示します。')
                  : tip('Displays the current chord name and its notes over the video.', '動画上に現在のコード名と構成音を表示します。')}
              >
                {element.label}
              </span>
              <button
                className={`ui-switch${(element.key === 'title' ? titleEnabled : chordEnabled) ? ' on' : ''}`}
                type="button"
                disabled={element.key === 'chord' && trackList.length === 0}
                aria-label={tip(`Toggle ${element.label}`, `${element.label}のオン／オフ`)}
                aria-pressed={element.key === 'title' ? titleEnabled : chordEnabled}
                onClick={event => {
                  event.stopPropagation();
                  toggleElement(element.key);
                }}
              >
                <span className="ui-switch-track" />
                <span className="ui-switch-thumb" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <fieldset
        className={`overlay-properties${(selectedElement === 'title' ? titleEnabled : chordEnabled) ? '' : ' disabled'}`}
        disabled={!(selectedElement === 'title' ? titleEnabled : chordEnabled)}
        aria-disabled={!(selectedElement === 'title' ? titleEnabled : chordEnabled)}
      >
          {selectedElement === 'chord' && (
            <>
            {visibleChordSlots.map((slot, slotIndex) => (
              <label className="element-property-row" key={slotIndex}>
                <span title={tip('Select a track for chord detection.', 'コード検出に使うトラックを選択します。')}>{slotIndex === 0 ? 'Track' : `Track ${slotIndex + 1}`}</span>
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
            {selectedChordTracks.length > 0 && (
              <button
                className="element-add-button"
                type="button"
                aria-label={tip('Add track', 'トラックを追加')}
                title={tip('Add track', 'トラックを追加')}
                onMouseDown={e => {
                  e.preventDefault();
                  if (effectivePendingChordSlots === 0) {
                    flushSync(() => setPendingChordSlots(1));
                  }
                  const select = pendingChordSelectRef.current as (HTMLSelectElement & { showPicker?: () => void }) | null;
                  select?.focus();
                  try {
                    select?.showPicker?.();
                  } catch {
                    // Focusing the select is the fallback for browsers that block programmatic pickers.
                  }
                }}
              >
                +
              </button>
            )}
            <label className="element-property-row">
              <span title={tip('Sets the chord display position.', 'コード表示の位置を設定します。')}>Position</span>
              <select value={options.chordPosition ?? 'top-center'} onChange={e => setOptions(prev => ({ ...prev, chordPosition: e.target.value as PreviewRenderOptions['chordPosition'] }))}>
                {POSITION_OPTIONS.map(position => <option key={position.value} value={position.value}>{position.label}</option>)}
              </select>
            </label>
            <div className="element-property-row">
              <span title={tip('Sets the chord display color.', 'コード表示の色を設定します。')}>Color</span>
              {renderElementColor('chord', options.chordColor ?? 0x67e8f9, 'Chord Display')}
            </div>
            <div className="element-property-row">
              <NumberScrubber
                label="Size"
                value={options.chordSize ?? 40}
                min={16}
                max={80}
                step={1}
                digits={0}
                defaultValue={40}
                compact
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
                onChange={e => setOptions(prev => ({
                  ...prev,
                  titleText: e.target.value.split(/\r?\n/).slice(0, 2).join('\n'),
                }))}
                placeholder="Title"
              />
            </label>
            <label className="element-property-row">
              <span title={tip('Sets the title position.', 'タイトルの位置を設定します。')}>Position</span>
              <select value={options.titlePosition ?? 'bottom-center'} onChange={e => setOptions(prev => ({ ...prev, titlePosition: e.target.value as PreviewRenderOptions['titlePosition'] }))}>
                {POSITION_OPTIONS.map(position => <option key={position.value} value={position.value}>{position.label}</option>)}
              </select>
            </label>
            <div className="element-property-row">
              <span title={tip('Sets the title color.', 'タイトルの色を設定します。')}>Color</span>
              {renderElementColor('title', options.titleColor ?? 0xffffff, 'Title')}
            </div>
            <div className="element-property-row">
              <NumberScrubber
                label="Size"
                value={options.titleSize ?? 40}
                min={16}
                max={80}
                step={1}
                digits={0}
                defaultValue={40}
                compact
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
              <select value={options.titleEntrance ?? 'none'} onChange={e => setOptions(prev => ({ ...prev, titleEntrance: e.target.value as PreviewRenderOptions['titleEntrance'] }))}>
                {ELEMENT_ENTRANCE_OPTIONS.map(animation => <option key={animation.value} value={animation.value}>{animation.label}</option>)}
              </select>
            </label>
            </>
          )}
      </fieldset>
    </aside>
  );
}
