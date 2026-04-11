import { TrackPanel } from './TrackPanel';
import { TrackListView } from './TrackListView';
import type { MarkerShape, NoteLineStyle } from '../core/engine/renderOptions';

type TrackItem = { index: number; name: string; color: number; markerShape: MarkerShape; lineStyle?: NoteLineStyle };

type TrackWorkspaceProps = {
  visible: boolean;
  width: number;
  dragTrackId: number | null;
  dropTrackId: number | null;
  trackList: TrackItem[];
  selectedTrack: number | null;
  mutedTracks: Record<number, boolean>;
  soloTracks: Record<number, boolean>;
  tip: (en: string, ja: string) => string;
  text: {
    tooltipResetTrackState: string;
    tracksEmpty: string;
  };
  toHexColor: (n: number) => string;
  onPanelDropFinalize: (targetTrackId: number) => void;
  onResetTrackState: () => void;
  onTrackClick: (trackId: number) => void;
  onDragStart: (trackId: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (trackId: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDrop: (trackId: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onMuteToggle: (trackId: number) => void;
  onSoloToggle: (trackId: number) => void;
  onColorClick: (trackId: number, e: React.MouseEvent<HTMLElement>) => void;
  startPaneResizeLeft: (e: React.PointerEvent<HTMLDivElement>) => void;
};

export function TrackWorkspace({
  visible,
  width,
  dragTrackId,
  dropTrackId,
  trackList,
  selectedTrack,
  mutedTracks,
  soloTracks,
  tip,
  text,
  toHexColor,
  onPanelDropFinalize,
  onResetTrackState,
  onTrackClick,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMuteToggle,
  onSoloToggle,
  onColorClick,
  startPaneResizeLeft,
}: TrackWorkspaceProps) {
  return (
    <>
      <TrackPanel
        visible={visible}
        width={width}
        onPanelClick={(e) => e.stopPropagation()}
        onPanelDragOver={(e) => {
          if (dragTrackId === null) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
        }}
        onPanelDrop={(e) => {
          e.preventDefault();
          if (dropTrackId === null) return;
          onPanelDropFinalize(dropTrackId);
        }}
        tracksLabel="Tracks"
        onReset={onResetTrackState}
        resetTooltip={text.tooltipResetTrackState}
        emptyLabel={text.tracksEmpty}
        hasTracks={trackList.length > 0}
      >
        <TrackListView
          trackList={trackList}
          selectedTrack={selectedTrack}
          dragTrackId={dragTrackId}
          dropTrackId={dropTrackId}
          mutedTracks={mutedTracks}
          soloTracks={soloTracks}
          toHexColor={toHexColor}
          tip={tip}
          onTrackClick={onTrackClick}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDrop={onDrop}
          onDragEnd={onDragEnd}
          onMuteToggle={onMuteToggle}
          onSoloToggle={onSoloToggle}
          onColorClick={onColorClick}
        />
      </TrackPanel>
      {visible && (
        <div
          className="pane-resizer pane-resizer--left"
          role="separator"
          aria-label={tip('Resize tracks panel', 'トラックパネルの幅を変更')}
          onPointerDown={startPaneResizeLeft}
        />
      )}
    </>
  );
}
