import { TrackPanel } from './TrackPanel';
import { TrackListView } from './TrackListView';
import type { MarkerShape, NoteLineStyle } from '../core/engine/renderOptions';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';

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
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    colorLabel: string,
    valueLabel: string,
    onClose?: () => void,
  ) => React.ReactNode;
  onPanelDropFinalize: (targetTrackId: number) => void;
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
  options,
  setOptions,
  tip,
  text,
  toHexColor,
  colorPickerPalette,
  customColorSlots,
  saveCustomColor,
  renderAdvancedColorEditor,
  onPanelDropFinalize,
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
        emptyLabel={text.tracksEmpty}
        tip={tip}
        hasTracks={trackList.length > 0}
        trackList={trackList}
        toHexColor={toHexColor}
        colorPickerPalette={colorPickerPalette}
        customColorSlots={customColorSlots}
        saveCustomColor={saveCustomColor}
        renderAdvancedColorEditor={renderAdvancedColorEditor}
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
