import type { ReactNode, DragEvent, MouseEvent } from 'react';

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
      </div>
      <div className="tracks-list-scroll">
        {hasTracks ? children : <div className="tracks-empty">{emptyLabel}</div>}
      </div>
    </aside>
  );
}
