import { useState, type MutableRefObject } from 'react';
import type { MarkerShape, NoteAnimationStyle, PreviewRenderOptions } from '../../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../../hooks/useInspectorState';
import { AnchoredColorPopup } from '../AnchoredColorPopup';
import { ColorPalette } from '../ColorPalette';
import { SectionIcon } from '../SectionIcon';
import { NoteAdvancedSubgroup } from './NoteAdvancedSubgroup';

type NoteStyleSectionProps = {
  tip: (en: string, ja: string) => string;
  isOpen: boolean;
  toggleSection: (id: InspectorSectionId) => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  markerControlRef: MutableRefObject<HTMLDivElement | null>;
  defaultMarkerShape: MarkerShape;
  applyGlobalTrackMarker: (forcedShape?: MarkerShape) => void;
  toggleEmojiMarkerPicker: (e: React.MouseEvent<HTMLButtonElement>) => void;
  liveRoundness: number;
  previewScrubOption: (patch: ScrubPreview) => void;
  commitScrubOption: (patch: ScrubPreview) => void;
  allTrackColorControlRef: MutableRefObject<HTMLDivElement | null>;
  allTrackColorSwatch: number;
  setAllTrackColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  allTrackColorPickerOpen: boolean;
  setAllTrackColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  allTrackColorAdvancedOpen: boolean;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  toHexColor: (n: number) => string;
  applyGlobalTrackColor: (forcedColor?: number) => void;
};

export function NoteStyleSection({
  tip,
  isOpen,
  toggleSection,
  options,
  setOptions,
  markerControlRef,
  defaultMarkerShape,
  applyGlobalTrackMarker,
  toggleEmojiMarkerPicker,
  liveRoundness,
  previewScrubOption,
  commitScrubOption,
  allTrackColorControlRef,
  allTrackColorSwatch,
  setAllTrackColorPickerOpen,
  allTrackColorPickerOpen,
  setAllTrackColorAdvancedOpen,
  allTrackColorAdvancedOpen,
  colorPickerPalette,
  customColorSlots,
  saveCustomColor,
  toHexColor,
  applyGlobalTrackColor,
}: NoteStyleSectionProps) {
  const brushLine = options.noteLineStyle === 'brush';
  const hasBrushTrack = Object.values(options.trackLineStyles ?? {}).some(style => style === 'brush');
  const roundedDisabled = brushLine || hasBrushTrack;
  const [advancedOpen, setAdvancedOpen] = useState(false);

  return (
    <section className="inspector-section">
      <button
        type="button"
        className="inspector-section-head"
        aria-expanded={isOpen}
        title={tip('Note style settings', 'ノートスタイルを設定します')}
        onClick={() => toggleSection('style_appearance')}
      >
        <span className="panel-heading-label"><SectionIcon name="note" />Note</span>
        <span>{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && (
        <div className="inspector-section-body">
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Applies marker shape to all tracks.', '全トラックのマーカー形状を設定します。')}>Marker</span>
            <div className="marker-shape-group" ref={markerControlRef}>
              {([
                ['diamond', '◆', 'Diamond', 'ひし形'],
                ['heart', '♥', 'Heart', 'ハート'],
              ] as const).map(([shape, icon, enLabel, jaLabel]) => (
                <button
                  key={shape}
                  type="button"
                  className={`marker-shape-btn${(options.defaultMarkerShape ?? defaultMarkerShape) === shape ? ' active' : ''}`}
                  onClick={() => applyGlobalTrackMarker(shape)}
                  title={tip(enLabel, jaLabel)}
                  aria-label={tip(enLabel, jaLabel)}
                  aria-pressed={(options.defaultMarkerShape ?? defaultMarkerShape) === shape}
                >
                  {icon}
                </button>
              ))}
              <button
                type="button"
                className={`marker-shape-btn marker-shape-btn--plus${(options.defaultMarkerShape ?? defaultMarkerShape) === 'emoji' ? ' active' : ''}`}
                onClick={toggleEmojiMarkerPicker}
                title={tip('Pick marker emoji', 'マーカー絵文字を選択')}
                aria-label={tip('Pick marker emoji', 'マーカー絵文字を選択')}
                aria-pressed={(options.defaultMarkerShape ?? defaultMarkerShape) === 'emoji'}
              >
                🙂
              </button>
              <button
                type="button"
                className={`marker-shape-btn${(options.defaultMarkerShape ?? defaultMarkerShape) === 'none' ? ' active' : ''}`}
                onClick={() => applyGlobalTrackMarker('none')}
                title={tip('None', 'なし')}
                aria-label={tip('None', 'なし')}
                aria-pressed={(options.defaultMarkerShape ?? defaultMarkerShape) === 'none'}
              >
                ∅
              </button>
            </div>
          </div>
          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
            <span className="inspector-label" title={tip('Sets the note line shape.', 'ノートの線の形状を設定します。')}>Line</span>
            <div className="line-style-group">
              {([
                ['solid', 'Solid', '実線'],
                ['gradient', 'Gradient', 'グラデーション'],
                ['outline', 'Outline', 'アウトライン'],
                ['brush', 'Brush Stroke', 'ブラシストローク'],
              ] as const).map(([mode, enLabel, jaLabel]) => (
                <button
                  key={mode}
                  type="button"
                  className={`line-style-btn line-style-btn--icon-only${(options.noteLineStyle ?? 'solid') === mode ? ' active' : ''}`}
                  onClick={() => setOptions(prev => ({
                    ...prev,
                    noteLineStyle: mode,
                    ...(mode === 'brush' ? { noteRoundness: 0 } : {}),
                  }))}
                  title={tip(enLabel, jaLabel)}
                  aria-label={tip(enLabel, jaLabel)}
                  aria-pressed={(options.noteLineStyle ?? 'solid') === mode}
                >
                  <span className={`line-style-icon line-style-icon--${mode}`} />
                </button>
              ))}
            </div>
          </div>
          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
            <span className="inspector-label" title={tip('Sets how the hit effect spreads when a note plays.', '音が出る瞬間のエフェクトの広がりを設定します。')}>Ripple</span>
            <div className="ripple-style-group">
              {([
                ['ring', 'Ring', 'リング'],
                ['flare', 'Flare', 'フレア'],
                ['spark', 'Spark', 'スパーク'],
                ['none', 'None', 'なし'],
              ] as const).map(([mode, enLabel, jaLabel]) => (
                <button
                  key={mode}
                  type="button"
                  className={`ripple-style-btn${(options.noteRippleStyle ?? 'ring') === mode ? ' active' : ''}`}
                  onClick={() => setOptions(prev => ({ ...prev, noteRippleStyle: mode }))}
                  title={tip(enLabel, jaLabel)}
                  aria-label={tip(enLabel, jaLabel)}
                  aria-pressed={(options.noteRippleStyle ?? 'ring') === mode}
                >
                  <span className={`ripple-style-icon ripple-style-icon--${mode}`} />
                </button>
              ))}
            </div>
          </div>
          <div className="inspector-field inspector-field--row inspector-field--row-wrap">
            <span className="inspector-label" title={tip('Sets the line animation when a note plays.', '音が出る瞬間の線のアニメーションを設定します。')}>Animation</span>
            <div className="animation-style-group">
              {([
                ['sink', 'Sink', '沈む'],
                ['stretch', 'Pluck', '弾く'],
              ] as const satisfies readonly [NoteAnimationStyle, string, string][]).map(([mode, enLabel, jaLabel]) => (
                <button
                  key={mode}
                  type="button"
                  className={`animation-style-btn${(options.noteAnimationStyle ?? 'sink') === mode ? ' active' : ''}`}
                  onClick={() => setOptions(prev => ({ ...prev, noteAnimationStyle: mode }))}
                  title={tip(enLabel, jaLabel)}
                  aria-label={tip(enLabel, jaLabel)}
                  aria-pressed={(options.noteAnimationStyle ?? 'sink') === mode}
                >
                  <span className={`animation-style-icon animation-style-icon--${mode}`} />
                </button>
              ))}
            </div>
          </div>
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Switches between square and rounded note corners.', 'ノートの角の丸みを切り替えます。')}>Rounded</span>
            <button
              type="button"
              className={`ui-switch${!roundedDisabled && liveRoundness >= 0.5 ? ' on' : ''}`}
              disabled={roundedDisabled}
              onClick={() => {
                if (roundedDisabled) return;
                const next = liveRoundness >= 0.5 ? 0 : 1;
                previewScrubOption({ noteRoundness: next });
                commitScrubOption({ noteRoundness: next });
              }}
              aria-label={tip('Toggle roundness', '角の丸みのオン／オフ')}
              aria-pressed={!roundedDisabled && liveRoundness >= 0.5}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          <div className="inspector-field inspector-field--row note-advanced-spacing">
            <span className="inspector-label" title={tip('Apply color to all tracks', '全トラックに色を適用します。')}>All Track Color</span>
            <div className="all-track-color-wrap" ref={allTrackColorControlRef}>
              <button
                type="button"
                className="track-color-circle"
                style={{ background: toHexColor(allTrackColorSwatch) }}
                title={tip('Change all track color', '全トラックの色を変更')}
                aria-label={tip('Change all track color', '全トラックの色を変更')}
                onClick={e => {
                  e.stopPropagation();
                  const next = !allTrackColorPickerOpen;
                  setAllTrackColorPickerOpen(next);
                  if (!next) setAllTrackColorAdvancedOpen(false);
                }}
              />
              {allTrackColorPickerOpen && (
                <AnchoredColorPopup anchorRef={allTrackColorControlRef} className="color-popup">
                  <ColorPalette
                    tip={tip}
                    palette={colorPickerPalette}
                    currentColor={allTrackColorSwatch}
                    customColorSlots={customColorSlots}
                    onSelectColor={applyGlobalTrackColor}
                    saveCustomColor={saveCustomColor}
                    customColorAdvancedOpen={allTrackColorAdvancedOpen}
                    setCustomColorAdvancedOpen={setAllTrackColorAdvancedOpen}
                    colorLabel="All track color"
                  />
                </AnchoredColorPopup>
              )}
            </div>
          </div>
          <div className="inspector-field inspector-field--row note-advanced-spacing">
            <span className="inspector-label" title={tip('Advanced note settings', '上級者向けのノート設定')}>Advanced</span>
            <button
              className="inspector-expand-btn"
              type="button"
              title={tip('Advanced note settings', '上級者向けのノート設定')}
              aria-label={tip('Advanced', 'Advanced')}
              aria-expanded={advancedOpen}
              onClick={() => setAdvancedOpen(open => !open)}
            >
              <span aria-hidden="true">{advancedOpen ? '−' : '+'}</span>
            </button>
          </div>
          {advancedOpen && <NoteAdvancedSubgroup tip={tip} options={options} setOptions={setOptions} />}
        </div>
      )}
    </section>
  );
}
