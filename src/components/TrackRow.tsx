import { memo, type DragEvent, type MouseEvent } from 'react';

type TrackRowProps = {
  index: number;
  trackName: string;
  colorHex: string;
  foregroundColor: string;
  isSelected: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  isMuted: boolean;
  isSolo: boolean;
  muteTitle: string;
  soloTitle: string;
  dragTitle: string;
  onTrackClick: () => void;
  onDragStart: (e: DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: DragEvent<HTMLDivElement>) => void;
  onDrop: (e: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onMuteToggle: () => void;
  onSoloToggle: () => void;
  onColorClick: (e: MouseEvent<HTMLElement>) => void;
};

export const TrackRow = memo(function TrackRow({
  index,
  trackName,
  colorHex,
  foregroundColor,
  isSelected,
  isDragging,
  isDropTarget,
  isMuted,
  isSolo,
  muteTitle,
  soloTitle,
  dragTitle,
  onTrackClick,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMuteToggle,
  onSoloToggle,
  onColorClick,
}: TrackRowProps) {
  return (
    <div
      className={`track-item${isSelected ? ' selected' : ''}${isDragging ? ' dragging' : ''}${isDropTarget ? ' drop-target' : ''}`}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onTrackClick}
    >
      <div
        className="track-drag-handle"
        draggable
        onClick={e => e.stopPropagation()}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        title={dragTitle}
        aria-label={dragTitle}
      >
        <svg width="12" height="16" viewBox="0 0 12 16" fill="none" aria-hidden="true">
          {[3, 8].flatMap(x => [3, 8, 13].map(y => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.25" fill="currentColor" />))}
        </svg>
      </div>
      <div
        className="track-color-bar track-color-trigger"
        style={{ background: colorHex, color: foregroundColor }}
        role="button"
        tabIndex={0}
        aria-label={`Change track ${index + 1} color`}
        onClick={onColorClick}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onColorClick(e as unknown as MouseEvent<HTMLElement>);
          }
        }}
      >
        <span className="track-number">{index + 1}</span>
        <svg className="track-palette-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 3C7 3 3 6.8 3 11.5c0 2.8 2.1 5 4.7 5h1.7c.8 0 1.4.6 1.4 1.4 0 1.7 1.4 3.1 3.1 3.1 4.2 0 7.1-3.3 7.1-7.4C21 7.8 17.1 3 12 3Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="8.2" cy="8.6" r="1.1" fill="currentColor" />
          <circle cx="11.6" cy="6.9" r="1.1" fill="currentColor" />
          <circle cx="14.9" cy="7.1" r="1.1" fill="currentColor" />
          <circle cx="14.6" cy="8.9" r="1.1" fill="currentColor" />
        </svg>
      </div>
      <div className="track-content">
        <div className="track-row">
          <div className="track-ms-group" onClick={e => e.stopPropagation()}>
            <button
              type="button"
              className={`track-mute-btn${isMuted ? ' muted' : ''}`}
              aria-pressed={isMuted}
              aria-label={muteTitle}
              onClick={onMuteToggle}
              title={muteTitle}
            >M</button>
            <button
              type="button"
              className={`track-solo-btn${isSolo ? ' soloed' : ''}`}
              aria-pressed={isSolo}
              aria-label={soloTitle}
              onClick={onSoloToggle}
              title={soloTitle}
            >S</button>
          </div>
          <span className="track-name">{trackName}</span>
        </div>
      </div>
    </div>
  );
});
