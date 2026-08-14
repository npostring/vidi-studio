import { useState, type ChangeEvent, type MutableRefObject, type ReactNode } from 'react';
import type { MarkerShape, NoteAnimationStyle, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../hooks/useInspectorState';
import { ColorPalette } from './ColorPalette';
import { AnchoredColorPopup } from './AnchoredColorPopup';
import { NumberScrubber } from './NumberScrubber';
import { SectionIcon } from './SectionIcon';

type StyleTabContentProps = {
  tip: (en: string, ja: string) => string;
  sectionOpen: Record<InspectorSectionId, boolean>;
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
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    colorLabel: string,
    valueLabel: string,
    onClose?: () => void,
  ) => ReactNode;
  bgColorControlRef: MutableRefObject<HTMLDivElement | null>;
  hasBackgroundImage: boolean;
  setBgPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  bgPickerOpen: boolean;
  setBgPickerAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  bgPickerAdvancedOpen: boolean;
  bgPalette: number[];
  handleImageUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  clearBackgroundImage: () => void;
  liveBgImageOpacity: number;
  livePerspective: number;
  playheadColorControlRef: MutableRefObject<HTMLDivElement | null>;
  playheadColorPickerOpen: boolean;
  setPlayheadColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  playheadColorAdvancedOpen: boolean;
  setPlayheadColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
};

export function StyleTabContent({
  tip,
  sectionOpen,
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
  renderAdvancedColorEditor,
  bgColorControlRef,
  hasBackgroundImage,
  setBgPickerOpen,
  bgPickerOpen,
  setBgPickerAdvancedOpen,
  bgPickerAdvancedOpen,
  bgPalette,
  handleImageUpload,
  clearBackgroundImage,
  liveBgImageOpacity,
  livePerspective,
  playheadColorControlRef,
  playheadColorPickerOpen,
  setPlayheadColorPickerOpen,
  playheadColorAdvancedOpen,
  setPlayheadColorAdvancedOpen,
}: StyleTabContentProps) {
  const brushLine = options.noteLineStyle === 'brush';
  const hasBrushTrack = Object.values(options.trackLineStyles ?? {}).some(style => style === 'brush');
  const roundedDisabled = brushLine || hasBrushTrack;
  const [advancedOpen, setAdvancedOpen] = useState(false);

  return (
    <>
      <section className="inspector-section">
        <button className="inspector-section-head" title={tip('Note style settings', 'ノートスタイルを設定します')} onClick={() => toggleSection('style_appearance')}>
          <span className="panel-heading-label"><SectionIcon name="note" />Note</span><span>{sectionOpen.style_appearance ? '−' : '+'}</span>
        </button>
        {sectionOpen.style_appearance && (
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
                    className={`marker-shape-btn${(options.defaultMarkerShape ?? defaultMarkerShape) === shape ? ' active' : ''}`}
                    onClick={() => applyGlobalTrackMarker(shape)}
                    title={tip(enLabel, jaLabel)}
                    aria-label={tip(enLabel, jaLabel)}
                    aria-pressed={(options.defaultMarkerShape ?? defaultMarkerShape) === shape}
                  >{icon}</button>
                ))}
                <button
                  className={`marker-shape-btn marker-shape-btn--plus${(options.defaultMarkerShape ?? defaultMarkerShape) === 'emoji' ? ' active' : ''}`}
                  onClick={toggleEmojiMarkerPicker}
                  title={tip('Pick marker emoji', 'マーカー絵文字を選択')}
                  aria-label={tip('Pick marker emoji', 'マーカー絵文字を選択')}
                  aria-pressed={(options.defaultMarkerShape ?? defaultMarkerShape) === 'emoji'}
                >
                  🙂
                </button>
                <button
                  className={`marker-shape-btn${(options.defaultMarkerShape ?? defaultMarkerShape) === 'none' ? ' active' : ''}`}
                  onClick={() => applyGlobalTrackMarker('none')}
                  title={tip('None', 'なし')}
                  aria-label={tip('None', 'なし')}
                  aria-pressed={(options.defaultMarkerShape ?? defaultMarkerShape) === 'none'}
                >∅</button>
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
                  className="track-color-circle"
                  style={{ background: toHexColor(allTrackColorSwatch) }}
                  title={tip('Change all track color', '全トラックの色を変更')}
                  aria-label={tip('Change all track color', '全トラックの色を変更')}
                  onClick={() => {
                    const next = !allTrackColorPickerOpen;
                    setAllTrackColorPickerOpen(next);
                    if (!next) setAllTrackColorAdvancedOpen(false);
                  }}
                />
                {allTrackColorPickerOpen && (
                  <AnchoredColorPopup anchorRef={allTrackColorControlRef} className="all-track-color-popup">
                    <ColorPalette
                      tip={tip}
                      palette={colorPickerPalette}
                      currentColor={allTrackColorSwatch}
                      customColorSlots={customColorSlots}
                      toHexColor={toHexColor}
                      onSelectColor={applyGlobalTrackColor}
                      saveCustomColor={saveCustomColor}
                      customColorAdvancedOpen={allTrackColorAdvancedOpen}
                      setCustomColorAdvancedOpen={setAllTrackColorAdvancedOpen}
                      renderAdvancedColorEditor={renderAdvancedColorEditor}
                      colorLabel="All track color"
                    />
                  </AnchoredColorPopup>
                )}
              </div>
            </div>
            <div className="inspector-field inspector-field--row note-advanced-spacing">
              <span
                className="inspector-label"
                title={tip('Advanced note settings', '上級者向けのノート設定')}
              >Advanced</span>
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
            {advancedOpen && (
              <div className="inspector-subgroup">
                <NumberScrubber
                  label="Center Position"
                  tooltip={tip('Moves the note reaction point from left to right.', 'ノートが反応する位置を左から右へ調整します。')}
                  value={options.noteReactionPosition ?? 0.5}
                  min={0}
                  max={1}
                  step={0.01}
                  digits={2}
                  defaultValue={0.5}
                  compact
                  onPreview={next => setOptions(prev => ({ ...prev, noteReactionPosition: next }))}
                  onCommit={next => setOptions(prev => ({ ...prev, noteReactionPosition: next }))}
                />
                <NumberScrubber
                  label="Note Thickness"
                  tooltip={tip('Controls the visual thickness of note lines.', 'ノートの線の太さを調整します。')}
                  value={options.noteThickness ?? 1}
                  min={0.25}
                  max={3}
                  step={0.01}
                  digits={2}
                  unit="x"
                  defaultValue={1}
                  compact
                  onPreview={next => setOptions(prev => ({ ...prev, noteThickness: next }))}
                  onCommit={next => setOptions(prev => ({ ...prev, noteThickness: next }))}
                />
                <NumberScrubber
                  label="Animation"
                  tooltip={tip('Controls the strength of Sink and Pluck note animations.', 'SinkとPluckの動きの強さを調整します。')}
                  value={options.noteAnimationAmount ?? 1}
                  min={0}
                  max={2}
                  step={0.01}
                  digits={2}
                  unit="x"
                  defaultValue={1}
                  compact
                  onPreview={next => setOptions(prev => ({ ...prev, noteAnimationAmount: next }))}
                  onCommit={next => setOptions(prev => ({ ...prev, noteAnimationAmount: next }))}
                />
                <NumberScrubber
                  label="Vibrato"
                  tooltip={tip('Controls the visual depth of MIDI CC1 vibrato.', 'MIDI CC1によるビブラートの視覚的な深さを調整します。')}
                  value={options.vibratoDepth ?? 1}
                  min={0}
                  max={2}
                  step={0.01}
                  digits={2}
                  unit="x"
                  defaultValue={1}
                  compact
                  onPreview={next => setOptions(prev => ({ ...prev, vibratoDepth: next }))}
                  onCommit={next => setOptions(prev => ({ ...prev, vibratoDepth: next }))}
                />
                <NumberScrubber
                  label="Pitch Bend"
                  tooltip={tip('Controls the visual depth of MIDI pitch bend.', 'MIDIピッチベンドの視覚的な深さを調整します。')}
                  value={options.pitchBendDepth ?? 1}
                  min={0}
                  max={2}
                  step={0.01}
                  digits={2}
                  unit="x"
                  defaultValue={1}
                  compact
                  onPreview={next => setOptions(prev => ({ ...prev, pitchBendDepth: next }))}
                  onCommit={next => setOptions(prev => ({ ...prev, pitchBendDepth: next }))}
                />
              </div>
            )}
          </div>
        )}
      </section>

      <section className="inspector-section">
        <button className="inspector-section-head" title={tip('Background settings', '背景を設定します')} onClick={() => toggleSection('style_background')}>
          <span className="panel-heading-label"><SectionIcon name="background" />Background</span><span>{sectionOpen.style_background ? '−' : '+'}</span>
        </button>
        {sectionOpen.style_background && (
          <div className="inspector-section-body">
            <div className="inspector-field inspector-field--row">
              <span className="inspector-label" title={tip('Background color', '背景色を設定します。')}>Color</span>
              <div className="setting-ctrl" ref={bgColorControlRef}>
                  <button
                    className={`bg-tile bg-tile--round${hasBackgroundImage ? ' disabled' : ''}`}
                    style={{ background: toHexColor(options.backgroundColor) }}
                    disabled={hasBackgroundImage}
                    title={hasBackgroundImage ? tip('Remove the background image to edit the color.', '背景画像を削除すると色を編集できます。') : tip('Change background color', '背景色を変更')}
                    aria-label={tip('Change background color', '背景色を変更')}
                    onClick={e => {
                    e.stopPropagation();
                    if (hasBackgroundImage) return;
                    const next = !bgPickerOpen;
                    setBgPickerOpen(next);
                    if (!next) setBgPickerAdvancedOpen(false);
                  }}
                />
                {bgPickerOpen && (
                  <AnchoredColorPopup anchorRef={bgColorControlRef} className="color-popup">
                    <ColorPalette
                      tip={tip}
                      palette={bgPalette}
                      currentColor={options.backgroundColor}
                      customColorSlots={customColorSlots}
                      toHexColor={toHexColor}
                      onSelectColor={color => setOptions(prev => ({ ...prev, backgroundColor: color }))}
                      saveCustomColor={saveCustomColor}
                      customColorAdvancedOpen={bgPickerAdvancedOpen}
                      setCustomColorAdvancedOpen={setBgPickerAdvancedOpen}
                      renderAdvancedColorEditor={renderAdvancedColorEditor}
                      colorLabel="Background color"
                    />
                  </AnchoredColorPopup>
                )}
              </div>
            </div>
            <div className="inspector-field inspector-field--row">
              <span className="inspector-label" title={tip('Sets the background image.', '背景画像を設定します。')}>Image</span>
              <div className="settings-inline-actions">
                <label className="settings-mini-btn">
                  <input type="file" hidden accept="image/*" onChange={handleImageUpload} />
                  Upload
                </label>
                {hasBackgroundImage && (
                  <button
                    className="settings-mini-btn settings-mini-btn--danger"
                    onClick={clearBackgroundImage}
                    title={tip('Remove background image', '背景画像を削除します。')}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M3 6h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      <path d="M8 6V4h8v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      <path d="M6 6l1 14h10l1-14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
            {hasBackgroundImage && (
              <div className="inspector-subgroup inspector-subgroup--tight">
                <NumberScrubber
                  label="Opacity"
                  tooltip={tip('Controls how visible the background image is.', '背景画像の表示の濃さを調整します。')}
                  value={liveBgImageOpacity}
                  min={0}
                  max={1}
                  step={0.01}
                  digits={2}
                  defaultValue={1}
                  compact
                  onPreview={next => previewScrubOption({ backgroundImageOpacity: next })}
                  onCommit={next => commitScrubOption({ backgroundImageOpacity: next })}
                />
              </div>
            )}
            <NumberScrubber
              label="Depth"
              tooltip={tip('Increases or decreases the scene depth feel.', 'シーンの奥行き感を調整します。')}
              value={livePerspective}
              min={0}
              max={1}
              step={0.01}
              digits={2}
              defaultValue={0.5}
              compact
              onPreview={next => previewScrubOption({ perspectiveAmount: next })}
              onCommit={next => commitScrubOption({ perspectiveAmount: next })}
            />
            <div className="inspector-field inspector-field--row">
              <span className="inspector-label" title={tip('Show or hide playhead line', 'プレイヘッド線の表示を切り替えます。')}>Playhead</span>
              <button
                className={`ui-switch${options.showPlayheadLine ? ' on' : ''}`}
                onClick={() => setOptions(prev => ({ ...prev, showPlayheadLine: !prev.showPlayheadLine }))}
                  aria-label={tip('Toggle playhead', 'プレイヘッドのオン／オフ')}
                aria-pressed={options.showPlayheadLine}
              >
                <span className="ui-switch-track" />
                <span className="ui-switch-thumb" />
              </button>
            </div>
            {options.showPlayheadLine && (
              <div className="inspector-subgroup">
                <div className="inspector-field inspector-field--row">
                  <span className="inspector-label" title={tip('Changes the playhead line color.', 'プレイヘッド線の色を変更します。')}>Color</span>
                  <div className="setting-ctrl" ref={playheadColorControlRef}>
                    <button
                      className={`settings-color-dot-btn${playheadColorPickerOpen ? ' active' : ''}`}
                      style={{ background: toHexColor(options.playheadColor ?? 0xffffff) }}
                      title={tip('Change playhead color', 'プレイヘッドの色を変更')}
                      aria-label={tip('Change playhead color', 'プレイヘッドの色を変更')}
                      onClick={e => {
                        e.stopPropagation();
                        const next = !playheadColorPickerOpen;
                        setPlayheadColorPickerOpen(next);
                        if (!next) setPlayheadColorAdvancedOpen(false);
                      }}
                    />
                    {playheadColorPickerOpen && (
                      <AnchoredColorPopup anchorRef={playheadColorControlRef} className="color-popup">
                        <ColorPalette
                          tip={tip}
                          palette={colorPickerPalette}
                          currentColor={options.playheadColor ?? 0xffffff}
                          customColorSlots={customColorSlots}
                          toHexColor={toHexColor}
                          onSelectColor={color => setOptions(prev => ({ ...prev, playheadColor: color }))}
                          saveCustomColor={saveCustomColor}
                          customColorAdvancedOpen={playheadColorAdvancedOpen}
                          setCustomColorAdvancedOpen={setPlayheadColorAdvancedOpen}
                          renderAdvancedColorEditor={renderAdvancedColorEditor}
                          colorLabel="Playhead color"
                        />
                      </AnchoredColorPopup>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}
