import type { ReactNode, DragEvent, MouseEvent } from 'react';

type TrackPanelProps = {
  visible: boolean;
  width: number;
  onPanelClick: (e: MouseEvent<HTMLElement>) => void;
  onPanelDragOver: (e: DragEvent<HTMLElement>) => void;
  onPanelDrop: (e: DragEvent<HTMLElement>) => void;
  tracksLabel: string;
  onReset: () => void;
  resetTooltip: string;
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
  onReset,
  resetTooltip,
  emptyLabel,
  hasTracks,
  children,
}: TrackPanelProps) {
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
        <span>{tracksLabel}</span>
        <div className="track-ms-group tracks-header-ms">
          <button
            className="track-reset-btn"
            onClick={onReset}
            title={resetTooltip}
          >
            Reset
          </button>
        </div>
      </div>
      {hasTracks ? children : <div className="tracks-empty">{emptyLabel}</div>}
    </aside>
  );
}

