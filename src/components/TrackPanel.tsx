import { useState, type ReactNode, type DragEvent, type MouseEvent } from 'react';

type ElementKey = 'chord' | 'title' | 'author';

const ELEMENTS: Array<{ key: ElementKey; label: string; icon: string }> = [
  { key: 'chord', label: 'Chord Track', icon: '♪' },
  { key: 'title', label: 'Title', icon: 'T' },
  { key: 'author', label: 'Author', icon: 'A' },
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
  children,
}: TrackPanelProps) {
  const [selectedElement, setSelectedElement] = useState<ElementKey>('chord');
  const [chordSource, setChordSource] = useState('all');
  const [titleText, setTitleText] = useState('');
  const [authorText, setAuthorText] = useState('');

  if (!visible) return null;
  return (
    <aside
      className="tracks-panel"
      style={{ width, flexBasis: width }}
      onClick={onPanelClick}
      onDragOver={onPanelDragOver}
      onDrop={onPanelDrop}
    >
      <div className="elements-panel">
        <div className="elements-header">
          <span>Elements</span>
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

      <div className="tracks-header">
        <span>{tracksLabel}</span>
      </div>
      <div className="tracks-list-scroll">
        {hasTracks ? children : <div className="tracks-empty">{emptyLabel}</div>}
      </div>

      <div className="element-properties">
        <div className="element-properties-header">
          <span>Properties</span>
          <span className="element-properties-name">{ELEMENTS.find(element => element.key === selectedElement)?.label}</span>
        </div>
        {selectedElement === 'chord' && (
          <label className="element-property-row">
            <span>Source</span>
            <select value={chordSource} onChange={e => setChordSource(e.target.value)}>
              <option value="all">All tracks</option>
              <option value="selected">Selected tracks</option>
            </select>
          </label>
        )}
        {selectedElement === 'title' && (
          <label className="element-property-row">
            <span>Text</span>
            <input value={titleText} onChange={e => setTitleText(e.target.value)} placeholder="Title" />
          </label>
        )}
        {selectedElement === 'author' && (
          <label className="element-property-row">
            <span>Name</span>
            <input value={authorText} onChange={e => setAuthorText(e.target.value)} placeholder="Author" />
          </label>
        )}
      </div>
    </aside>
  );
}
