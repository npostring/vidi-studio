import { flushSync } from 'react-dom';
import { useRef, useState, type ReactNode, type DragEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { ELEMENT_ENTRANCE_OPTIONS } from '../core/engine/elementAnimation';
import { FontPicker } from './FontPicker';
import { NumberScrubber } from './NumberScrubber';
import { AnchoredColorPopup } from './AnchoredColorPopup';
import { ColorPalette } from './ColorPalette';

type ElementKey = 'chord' | 'title';

type PanelHeadingIconName = 'tracks' | 'elements' | 'properties';

function PanelHeadingIcon({ name }: { name: PanelHeadingIconName }) {
  if (name === 'tracks') {
    return (
      <svg className="panel-heading-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 4v16M12 4v16M19 4v16M3 8h4M10 15h4M17 10h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === 'elements') {
    return (
      <svg className="panel-heading-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="m12 3 1.7 7.3L21 12l-7.3 1.7L12 21l-1.7-7.3L3 12l7.3-1.7L12 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="panel-heading-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9.8 3.8 10.3 2h3.4l.5 1.8a8.8 8.8 0 0 1 2.1 1.2l1.8-.5 1.7 3-1.4 1.2a8.8 8.8 0 0 1 0 2.4l1.4 1.2-1.7 3-1.8-.5a8.8 8.8 0 0 1-2.1 1.2l-.5 1.8h-3.4l-.5-1.8a8.8 8.8 0 0 1-2.1-1.2l-1.8.5-1.7-3 1.4-1.2a8.8 8.8 0 0 1 0-2.4L4.2 7.5l1.7-3 1.8.5a8.8 8.8 0 0 1 2.1-1.2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="12" cy="10.7" r="2.4" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

const ELEMENTS: Array<{ key: ElementKey; label: string; icon: string }> = [
  { key: 'title', label: 'Title', icon: 'T' },
  { key: 'chord', label: 'Chord Name', icon: '♪' },
];

const POSITION_OPTIONS: Array<{ value: NonNullable<PreviewRenderOptions['titlePosition']>; label: string }> = [
  { value: 'top-left', label: '↖ Top left' },
  { value: 'top-center', label: '↑ Top center' },
  { value: 'top-right', label: '↗ Top right' },
  { value: 'bottom-left', label: '↙ Bottom left' },
  { value: 'bottom-center', label: '↓ Bottom center' },
  { value: 'bottom-right', label: '↘ Bottom right' },
];

type TrackPanelProps = {
  visible: boolean;
  width: number;
  onPanelClick: (e: MouseEvent<HTMLElement>) => void;
  onPanelDragOver: (e: DragEvent<HTMLElement>) => void;
  onPanelDrop: (e: DragEvent<HTMLElement>) => void;
  tracksLabel: string;
  emptyLabel: string;
  hasTracks: boolean;
  trackList: Array<{ index: number; name: string }>;
  toHexColor: (n: number) => string;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    colorLabel: string,
    valueLabel: string,
    onClose?: () => void,
  ) => ReactNode;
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
  hasTracks,
  trackList,
  toHexColor,
  colorPickerPalette,
  customColorSlots,
  saveCustomColor,
  renderAdvancedColorEditor,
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
  const visibleChordSlots: Array<number | null> = selectedChordTracks.length + pendingChordSlots > 0
    ? [...selectedChordTracks, ...Array.from({ length: pendingChordSlots }, () => null)]
    : [null];
  const startTracksResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    const list = tracksListRef.current;
    if (!list) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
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
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    resizeStartRef.current = null;
  };
  const renderElementColor = (element: ElementKey, color: number, label: string) => (
    <div className="element-color-control" ref={elementColorControlRef}>
      <button
        type="button"
        className={`track-color-bar element-color-trigger${elementColorPicker === element ? ' active' : ''}`}
        style={{ background: toHexColor(color) }}
        aria-label={`Change ${label}`}
        onClick={event => {
          event.stopPropagation();
          const next = elementColorPicker === element ? null : element;
          setElementColorPicker(next);
          setElementColorAdvancedOpen(false);
        }}
      />
      {elementColorPicker === element && (
        <AnchoredColorPopup anchorRef={elementColorControlRef} className="color-popup" placement="right">
          <ColorPalette
            palette={colorPickerPalette}
            currentColor={color}
            customColorSlots={customColorSlots}
            toHexColor={toHexColor}
            onSelectColor={next => {
              setOptions(prev => ({ ...prev, [element === 'title' ? 'titleColor' : 'chordColor']: next }));
              setElementColorPicker(null);
              setElementColorAdvancedOpen(false);
            }}
            saveCustomColor={saveCustomColor}
            customColorAdvancedOpen={elementColorAdvancedOpen}
            setCustomColorAdvancedOpen={setElementColorAdvancedOpen}
            renderAdvancedColorEditor={renderAdvancedColorEditor}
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
      <div className="tracks-header">
        <span className="panel-heading-label"><PanelHeadingIcon name="tracks" />{tracksLabel}</span>
      </div>
      <div ref={tracksListRef} className="tracks-list-scroll" style={tracksListHeight === null ? undefined : { flex: `0 0 ${tracksListHeight}px` }}>
        {hasTracks ? children : <div className="tracks-empty">{emptyLabel}</div>}
      </div>
      <div
        className="tracks-elements-resizer"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize tracks and elements"
        onPointerDown={startTracksResize}
        onPointerMove={moveTracksResize}
        onPointerUp={endTracksResize}
        onPointerCancel={endTracksResize}
      />

      <div ref={elementsPanelRef} className="elements-panel">
        <div className="elements-header">
          <span className="panel-heading-label"><PanelHeadingIcon name="elements" />Overlays</span>
        </div>
        <div className="elements-list">
          {ELEMENTS.map(element => (
            <button
              key={element.key}
              className={`element-row${selectedElement === element.key ? ' active' : ''}`}
              type="button"
              onClick={() => setSelectedElement(element.key)}
              aria-pressed={selectedElement === element.key}
            >
              <span className="element-icon" aria-hidden="true">{element.icon}</span>
              <span className="element-name">{element.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="element-properties">
        <div className="element-properties-header">
          <span className="panel-heading-label"><PanelHeadingIcon name="properties" />Properties</span>
        </div>
        {selectedElement === 'chord' && (
          <>
            {visibleChordSlots.map((slot, slotIndex) => (
              <label className="element-property-row" key={slotIndex}>
                <span>{slotIndex === 0 ? 'Track' : `Track ${slotIndex + 1}`}</span>
                <select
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
                    } else if (nextId !== null) {
                      setOptions(prev => ({ ...prev, chordTrackIds: [...selectedChordTracks, nextId] }));
                      setPendingChordSlots(prev => Math.max(0, prev - 1));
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
                      {track.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {selectedChordTracks.length > 0 && (
              <button
                className="element-add-button"
                type="button"
                aria-label="Add track"
                title="Add track"
                onMouseDown={e => {
                  e.preventDefault();
                  flushSync(() => setPendingChordSlots(prev => prev + 1));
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
              <span>Position</span>
              <select value={options.chordPosition ?? 'bottom-center'} onChange={e => setOptions(prev => ({ ...prev, chordPosition: e.target.value as PreviewRenderOptions['chordPosition'] }))}>
                {POSITION_OPTIONS.map(position => <option key={position.value} value={position.value}>{position.label}</option>)}
              </select>
            </label>
            <div className="element-property-row">
              <span>Color</span>
              {renderElementColor('chord', options.chordColor ?? 0x67e8f9, 'Chord Name')}
            </div>
            <div className="element-property-row">
              <NumberScrubber
                label="Size"
                value={options.chordSize ?? 50}
                min={20}
                max={80}
                step={1}
                digits={0}
                defaultValue={50}
                compact
                onPreview={next => setOptions(prev => ({ ...prev, chordSize: next }))}
                onCommit={next => setOptions(prev => ({ ...prev, chordSize: next }))}
              />
            </div>
            <div className="element-property-row">
              <span>Font</span>
              <FontPicker value={options.chordFontFamily ?? 'mono'} onChange={font => setOptions(prev => ({ ...prev, chordFontFamily: font }))} />
            </div>
          </>
        )}
        {selectedElement === 'title' && (
          <>
            <label className="element-property-row">
              <span>Text</span>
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
              <span>Position</span>
              <select value={options.titlePosition ?? 'top-center'} onChange={e => setOptions(prev => ({ ...prev, titlePosition: e.target.value as PreviewRenderOptions['titlePosition'] }))}>
                {POSITION_OPTIONS.map(position => <option key={position.value} value={position.value}>{position.label}</option>)}
              </select>
            </label>
            <div className="element-property-row">
              <span>Color</span>
              {renderElementColor('title', options.titleColor ?? 0xffffff, 'Title')}
            </div>
            <div className="element-property-row">
              <NumberScrubber
                label="Size"
                value={options.titleSize ?? 50}
                min={20}
                max={80}
                step={1}
                digits={0}
                defaultValue={50}
                compact
                onPreview={next => setOptions(prev => ({ ...prev, titleSize: next }))}
                onCommit={next => setOptions(prev => ({ ...prev, titleSize: next }))}
              />
            </div>
            <div className="element-property-row">
              <span>Font</span>
              <FontPicker value={options.titleFontFamily ?? 'clean'} onChange={font => setOptions(prev => ({ ...prev, titleFontFamily: font }))} />
            </div>
            <label className="element-property-row">
              <span>Animation</span>
              <select value={options.titleEntrance ?? 'fade'} onChange={e => setOptions(prev => ({ ...prev, titleEntrance: e.target.value as PreviewRenderOptions['titleEntrance'] }))}>
                {ELEMENT_ENTRANCE_OPTIONS.map(animation => <option key={animation.value} value={animation.value}>{animation.label}</option>)}
              </select>
            </label>
          </>
        )}
      </div>
    </aside>
  );
}
