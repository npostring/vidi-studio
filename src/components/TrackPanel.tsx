import { useEffect, useRef, useState, type DragEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import { safeReleasePointerCapture, safeSetPointerCapture } from '../utils/pointer';
import { OverlayPropertiesSection, type OverlayElementKey } from './overlays/OverlayPropertiesSection';
import { SectionIcon } from './SectionIcon';

const ELEMENTS: Array<{ key: OverlayElementKey; label: string }> = [
  { key: 'title', label: 'Title' },
  { key: 'chord', label: 'Chord Display' },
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
  const [selectedElement, setSelectedElement] = useState<OverlayElementKey>('title');
  const [tracksListHeight, setTracksListHeight] = useState<number | null>(null);
  const [isResizingTracks, setIsResizingTracks] = useState(false);
  const tracksListRef = useRef<HTMLDivElement | null>(null);
  const elementsPanelRef = useRef<HTMLDivElement | null>(null);
  const resizeStartRef = useRef<{ pointerId: number; y: number; height: number } | null>(null);
  const titleEnabled = options.titleEnabled ?? false;
  const chordEnabled = options.chordEnabled ?? false;

  useEffect(() => {
    if (!isResizingTracks) return;
    const clearResize = () => {
      resizeStartRef.current = null;
      setIsResizingTracks(false);
    };
    window.addEventListener('blur', clearResize);
    window.addEventListener('pointerup', clearResize);
    window.addEventListener('pointercancel', clearResize);
    return () => {
      window.removeEventListener('blur', clearResize);
      window.removeEventListener('pointerup', clearResize);
      window.removeEventListener('pointercancel', clearResize);
    };
  }, [isResizingTracks]);

  const toggleElement = (element: OverlayElementKey) => {
    if (element === 'title') {
      const nextEnabled = !titleEnabled;
      setOptions(prev => ({
        ...prev,
        titleEnabled: nextEnabled,
        titleText: nextEnabled && !(prev.titleText ?? '').trim() ? 'Title' : prev.titleText,
      }));
      setSelectedElement('title');
      return;
    }
    const nextEnabled = !chordEnabled;
    setOptions(prev => ({
      ...prev,
      chordEnabled: nextEnabled,
      chordTrackIds: nextEnabled && !(prev.chordTrackIds ?? []).length
        ? (trackList[0] ? [trackList[0].index] : [])
        : prev.chordTrackIds,
    }));
    setSelectedElement('chord');
  };

  const startTracksResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const list = tracksListRef.current;
    if (!list) return;
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    resizeStartRef.current = {
      pointerId: e.pointerId,
      y: e.clientY,
      height: list.getBoundingClientRect().height,
    };
    setIsResizingTracks(true);
  };

  const moveTracksResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = resizeStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const panel = e.currentTarget.parentElement;
    const elements = elementsPanelRef.current;
    if (!panel || !elements) return;
    const minTrackHeight = 80;
    const maxTrackHeight = Math.max(
      minTrackHeight,
      panel.clientHeight - elements.getBoundingClientRect().height - 6 - 140,
    );
    const nextHeight = Math.max(minTrackHeight, Math.min(maxTrackHeight, start.height + e.clientY - start.y));
    setTracksListHeight(nextHeight);
  };

  const endTracksResize = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = resizeStartRef.current;
    if (start && start.pointerId === e.pointerId) {
      safeReleasePointerCapture(e.currentTarget, e.pointerId);
      resizeStartRef.current = null;
      setIsResizingTracks(false);
    }
  };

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
        onLostPointerCapture={() => {
          resizeStartRef.current = null;
          setIsResizingTracks(false);
        }}
      />

      <div ref={elementsPanelRef} className="elements-panel">
        <div className="elements-header" title={tip('Displays song information over the video.', '動画上に曲の情報を表示します。')}>
          <span className="panel-heading-label"><SectionIcon name="overlays" />Overlays</span>
        </div>
        <div className="elements-list">
          {ELEMENTS.map(element => {
            const isSelected = selectedElement === element.key;
            const isEnabled = element.key === 'title' ? titleEnabled : chordEnabled;
            return (
              <div
                key={element.key}
                className={`element-row${isSelected ? ' active' : ''}`}
                onClick={() => setSelectedElement(element.key)}
              >
                <button
                  type="button"
                  className="element-name-btn"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedElement(element.key)}
                  title={element.key === 'title'
                    ? tip('Displays the song title over the video.', '動画上に曲名を表示します。')
                    : tip('Displays the current chord name and its notes over the video.', '動画上に現在のコード名と構成音を表示します。')}
                >
                  <span className="element-name">{element.label}</span>
                </button>
                <button
                  className={`ui-switch${isEnabled ? ' on' : ''}`}
                  type="button"
                  disabled={element.key === 'chord' && trackList.length === 0}
                  aria-label={tip(`Toggle ${element.label}`, `${element.label}のオン／オフ`)}
                  aria-pressed={isEnabled}
                  onClick={event => {
                    event.stopPropagation();
                    toggleElement(element.key);
                  }}
                >
                  <span className="ui-switch-track" />
                  <span className="ui-switch-thumb" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <OverlayPropertiesSection
        selectedElement={selectedElement}
        titleEnabled={titleEnabled}
        chordEnabled={chordEnabled}
        trackList={trackList}
        tip={tip}
        toHexColor={toHexColor}
        colorPickerPalette={colorPickerPalette}
        customColorSlots={customColorSlots}
        saveCustomColor={saveCustomColor}
        options={options}
        setOptions={setOptions}
      />
    </aside>
  );
}
