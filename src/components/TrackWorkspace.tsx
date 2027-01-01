import { memo } from 'react';
import { TrackPanel } from './TrackPanel';
import { TrackListView } from './TrackListView';
import type { MarkerShape, NoteLineStyle, PreviewRenderOptions } from '../core/engine/renderOptions';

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
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  tip: (en: string, ja: string) => string;
  text: {
    tracksEmpty: string;
  };
  toHexColor: (n: number) => string;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  onTrackClick: (trackId: number) => void;
  onDragStart: (trackId: number, e: React.PointerEvent<HTMLDivElement>) => void;
  onMuteToggle: (trackId: number) => void;
  onSoloToggle: (trackId: number) => void;
  onColorClick: (trackId: number, e: React.MouseEvent<HTMLElement>) => void;
  startPaneResizeLeft: (e: React.PointerEvent<HTMLDivElement>) => void;
};

export const TrackWorkspace = memo(function TrackWorkspace({
  visible,
  width,
  dragTrackId,
  dropTrackId,
  trackList,
  selectedTrack,
  mutedTracks,
  soloTracks,
  options,
  setOptions,
  tip,
  text,
  toHexColor,
  colorPickerPalette,
  customColorSlots,
  saveCustomColor,
  onTrackClick,
  onDragStart,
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
        onPanelDragOver={() => {}}
        onPanelDrop={() => {}}
        tracksLabel="Tracks"
        emptyLabel={text.tracksEmpty}
        tip={tip}
        hasTracks={trackList.length > 0}
        trackList={trackList}
        toHexColor={toHexColor}
        colorPickerPalette={colorPickerPalette}
        customColorSlots={customColorSlots}
        saveCustomColor={saveCustomColor}
        options={options}
        setOptions={setOptions}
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
          onMuteToggle={onMuteToggle}
          onSoloToggle={onSoloToggle}
          onColorClick={onColorClick}
        />
      </TrackPanel>
      {visible && (
        <div
          className="pane-resizer pane-resizer--left"
          role="separator"
          aria-orientation="vertical"
          aria-label={tip('Resize tracks panel', 'トラックパネルの幅を変更')}
          onPointerDown={startPaneResizeLeft}
        />
      )}
    </>
  );
});
