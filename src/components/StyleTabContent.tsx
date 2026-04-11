import type { ChangeEvent, MutableRefObject, ReactNode } from 'react';
import type { MarkerShape, NoteAnimationStyle, PreviewRenderOptions } from '../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../hooks/useInspectorState';
import { NumberScrubber } from './NumberScrubber';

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
  toHexColor: (n: number) => string;
  applyGlobalTrackColor: (forcedColor?: number) => void;
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    wheelLabel: string,
    brightnessLabel: string,
    wheelClassName?: string,
  ) => ReactNode;
  selectedTrackId: number | null;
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
  toHexColor,
  applyGlobalTrackColor,
  renderAdvancedColorEditor,
  selectedTrackId,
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
  return (
    <>
      <section className="inspector-section">
        <button className="inspector-section-head" title={tip('Note style settings', 'ノートスタイルを設定します')} onClick={() => toggleSection('style_appearance')}>
          <span>Note</span><span>{sectionOpen.style_appearance ? '−' : '+'}</span>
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
                  ['dashed', 'Dashed', '点線'],
                ] as const).map(([mode, enLabel, jaLabel]) => (
                  <button
                    key={mode}
                    className={`line-style-btn line-style-btn--icon-only${(options.noteLineStyle ?? 'solid') === mode ? ' active' : ''}`}
                    onClick={() => setOptions(prev => ({ ...prev, noteLineStyle: mode }))}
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
                className={`ui-switch${liveRoundness >= 0.5 ? ' on' : ''}`}
                onClick={() => {
                  const next = liveRoundness >= 0.5 ? 0 : 1;
                  previewScrubOption({ noteRoundness: next });
                  commitScrubOption({ noteRoundness: next });
                }}
                aria-label="Toggle roundness"
                aria-pressed={liveRoundness >= 0.5}
              >
                <span className="ui-switch-track" />
                <span className="ui-switch-thumb" />
              </button>
            </div>
            <div className="inspector-field inspector-field--row">
              <span className="inspector-label" title={tip('Apply color to all tracks', '全トラックに色を適用します。')}>All Track Color</span>
              <div className="all-track-color-wrap" ref={allTrackColorControlRef}>
                <button
                  className="track-color-circle"
                  style={{ background: toHexColor(allTrackColorSwatch) }}
                  onClick={() => setAllTrackColorPickerOpen(v => {
                    const next = !v;
                    if (!next) setAllTrackColorAdvancedOpen(false);
                    return next;
                  })}
                />
                {allTrackColorPickerOpen && (
                  <div className="all-track-color-popup">
                    <div className="all-track-color-palette">
                      {colorPickerPalette.map(c => (
                        <button
                          key={c}
                          className="color-swatch"
                          style={{ background: toHexColor(c) }}
                          onClick={() => applyGlobalTrackColor(c)}
                        />
                      ))}
                    </div>
                    <button
                      className={`color-popup-toggle${allTrackColorAdvancedOpen ? ' open' : ''}`}
                      onClick={() => setAllTrackColorAdvancedOpen(v => !v)}
                    >
                      <span>{allTrackColorAdvancedOpen ? '−' : '+'}</span>
                      <span>Custom Color</span>
                    </button>
                    {allTrackColorAdvancedOpen && (
                      renderAdvancedColorEditor(
                        options.trackColors?.[selectedTrackId ?? 0] ?? colorPickerPalette[0],
                        applyGlobalTrackColor,
                        'All track color wheel',
                        'Brightness',
                        'all-track-color-wheel',
                      )
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="inspector-section">
        <button className="inspector-section-head" title={tip('Background settings', '背景を設定します')} onClick={() => toggleSection('style_background')}>
          <span>Background</span><span>{sectionOpen.style_background ? '−' : '+'}</span>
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
                  onClick={e => {
                    e.stopPropagation();
                    if (hasBackgroundImage) return;
                    setBgPickerOpen(o => {
                      const next = !o;
                      if (!next) setBgPickerAdvancedOpen(false);
                      return next;
                    });
                  }}
                />
                {bgPickerOpen && (
                  <div className="color-popup color-popup--down-out-left" onClick={e => e.stopPropagation()}>
                    <div className="color-popup-palette">
                      {bgPalette.map(c => (
                        <button
                          key={c}
                          className={`color-swatch${options.backgroundColor === c ? ' active' : ''}`}
                          style={{ background: toHexColor(c) }}
                          onClick={() => { setOptions(prev => ({ ...prev, backgroundColor: c })); }}
                        />
                      ))}
                    </div>
                    <button
                      className={`color-popup-toggle${bgPickerAdvancedOpen ? ' open' : ''}`}
                      onClick={() => setBgPickerAdvancedOpen(v => !v)}
                    >
                      <span>{bgPickerAdvancedOpen ? '−' : '+'}</span>
                      <span>Custom Color</span>
                    </button>
                    {bgPickerAdvancedOpen && (
                      renderAdvancedColorEditor(
                        options.backgroundColor,
                        color => setOptions(prev => ({ ...prev, backgroundColor: color })),
                        'Background color wheel',
                        'Brightness',
                      )
                    )}
                  </div>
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
              label="Perspective"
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
                aria-label="Toggle playhead"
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
                      onClick={e => {
                        e.stopPropagation();
                        setPlayheadColorPickerOpen(v => {
                          const next = !v;
                          if (!next) setPlayheadColorAdvancedOpen(false);
                          return next;
                        });
                      }}
                    />
                    {playheadColorPickerOpen && (
                      <div className="color-popup color-popup--down-out-left" onClick={e => e.stopPropagation()}>
                        <div className="color-popup-palette">
                          {colorPickerPalette.map(c => (
                            <button
                              key={c}
                              className={`color-swatch${(options.playheadColor ?? 0xffffff) === c ? ' active' : ''}`}
                              style={{ background: toHexColor(c) }}
                              onClick={() => setOptions(prev => ({ ...prev, playheadColor: c }))}
                            />
                          ))}
                        </div>
                        <button
                          className={`color-popup-toggle${playheadColorAdvancedOpen ? ' open' : ''}`}
                          onClick={() => setPlayheadColorAdvancedOpen(v => !v)}
                        >
                          <span>{playheadColorAdvancedOpen ? '−' : '+'}</span>
                          <span>Custom Color</span>
                        </button>
                        {playheadColorAdvancedOpen && (
                          renderAdvancedColorEditor(
                            options.playheadColor ?? 0xffffff,
                            color => setOptions(prev => ({ ...prev, playheadColor: color })),
                            'Playhead color wheel',
                            'Brightness',
                          )
                        )}
                      </div>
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
