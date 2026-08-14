import { TrackRow } from './TrackRow';
import { getContrastColor } from '../app/formatters';

type TrackListItem = {
  index: number;
  name: string;
  color: number;
};

type TrackListViewProps = {
  trackList: TrackListItem[];
  selectedTrack: number | null;
  dragTrackId: number | null;
  dropTrackId: number | null;
  mutedTracks: Record<number, boolean>;
  soloTracks: Record<number, boolean>;
  toHexColor: (n: number) => string;
  tip: (en: string, ja: string) => string;
  onTrackClick: (trackId: number) => void;
  onDragStart: (trackId: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (trackId: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDrop: (trackId: number, e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onMuteToggle: (trackId: number) => void;
  onSoloToggle: (trackId: number) => void;
  onColorClick: (trackId: number, e: React.MouseEvent<HTMLElement>) => void;
};

export function TrackListView({
  trackList,
  selectedTrack,
  dragTrackId,
  dropTrackId,
  mutedTracks,
  soloTracks,
  toHexColor,
  tip,
  onTrackClick,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onMuteToggle,
  onSoloToggle,
  onColorClick,
}: TrackListViewProps) {
  return (
    <>
      {trackList.map((track, visualIdx) => {
        const hex = toHexColor(track.color);
        const isSelected = selectedTrack === track.index;
        const isDragging = dragTrackId === track.index;
        const isDropTarget = dragTrackId !== null && !isDragging && dropTrackId === track.index;
        return (
          <TrackRow
            key={track.index}
            index={visualIdx}
            trackName={track.name}
            colorHex={hex}
            foregroundColor={getContrastColor(track.color)}
            isSelected={isSelected}
            isDragging={isDragging}
            isDropTarget={isDropTarget}
            isMuted={!!mutedTracks[track.index]}
            isSolo={!!soloTracks[track.index]}
            muteTitle={tip('Mute (M)', 'ミュート (M)')}
            soloTitle={tip('Solo (S)', 'ソロ (S)')}
            dragTitle={tip('Drag to reorder', 'ドラッグして並べ替え')}
            onTrackClick={() => onTrackClick(track.index)}
            onDragStart={(e) => onDragStart(track.index, e)}
            onDragOver={(e) => onDragOver(track.index, e)}
            onDrop={(e) => onDrop(track.index, e)}
            onDragEnd={onDragEnd}
            onMuteToggle={() => onMuteToggle(track.index)}
            onSoloToggle={() => onSoloToggle(track.index)}
            onColorClick={(e) => onColorClick(track.index, e)}
          />
        );
      })}
    </>
  );
}
