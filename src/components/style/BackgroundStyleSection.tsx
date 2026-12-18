import { useRef, type ChangeEvent, type MutableRefObject } from 'react';
import type { PreviewRenderOptions } from '../../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../../hooks/useInspectorState';
import { AnchoredColorPopup } from '../AnchoredColorPopup';
import { ColorPalette } from '../ColorPalette';
import { NumberScrubber } from '../NumberScrubber';
import { SectionIcon } from '../SectionIcon';

type BackgroundStyleSectionProps = {
  tip: (en: string, ja: string) => string;
  isOpen: boolean;
  toggleSection: (id: InspectorSectionId) => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  previewScrubOption: (patch: ScrubPreview) => void;
  commitScrubOption: (patch: ScrubPreview) => void;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  toHexColor: (n: number) => string;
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

export function BackgroundStyleSection({
  tip,
  isOpen,
  toggleSection,
  options,
  setOptions,
  previewScrubOption,
  commitScrubOption,
  colorPickerPalette,
  customColorSlots,
  saveCustomColor,
  toHexColor,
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
}: BackgroundStyleSectionProps) {
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <section className="inspector-section">
      <button
        type="button"
        className="inspector-section-head"
        aria-expanded={isOpen}
        title={tip('Background settings', '背景を設定します')}
        onClick={() => toggleSection('style_background')}
      >
        <span className="panel-heading-label"><SectionIcon name="background" />Background</span>
        <span>{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && (
        <div className="inspector-section-body">
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Background color', '背景色を設定します。')}>Color</span>
            <div className="setting-ctrl" ref={bgColorControlRef}>
              <button
                type="button"
                className={`bg-tile bg-tile--round${hasBackgroundImage ? ' disabled' : ''}`}
                style={{ background: toHexColor(options.backgroundColor) }}
                disabled={hasBackgroundImage}
                title={hasBackgroundImage
                  ? tip('Remove the background image to edit the color.', '背景画像を削除すると色を編集できます。')
                  : tip('Change background color', '背景色を変更')}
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
                    onSelectColor={color => setOptions(prev => ({ ...prev, backgroundColor: color }))}
                    saveCustomColor={saveCustomColor}
                    customColorAdvancedOpen={bgPickerAdvancedOpen}
                    setCustomColorAdvancedOpen={setBgPickerAdvancedOpen}
                    colorLabel="Background color"
                  />
                </AnchoredColorPopup>
              )}
            </div>
          </div>
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Sets the background image.', '背景画像を設定します。')}>Image</span>
            <div className="settings-inline-actions">
              <input
                ref={bgFileInputRef}
                type="file"
                hidden
                accept="image/*"
                onChange={handleImageUpload}
              />
              <button
                type="button"
                className="settings-mini-btn"
                title={tip('Upload background image', '背景画像をアップロード')}
                onClick={() => bgFileInputRef.current?.click()}
              >
                Upload
              </button>
              {hasBackgroundImage && (
                <button
                  type="button"
                  className="settings-mini-btn settings-mini-btn--danger"
                  onClick={clearBackgroundImage}
                  title={tip('Remove background image', '背景画像を削除します。')}
                  aria-label={tip('Remove background image', '背景画像を削除')}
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
              type="button"
              className={`ui-switch${options.showPlayheadLine ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({ ...prev, showPlayheadLine: !prev.showPlayheadLine }))}
              aria-label={tip('Toggle playhead', 'プレイヘッドのオン／オフ')}
              aria-pressed={Boolean(options.showPlayheadLine)}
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
                    type="button"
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
                        onSelectColor={color => setOptions(prev => ({ ...prev, playheadColor: color }))}
                        saveCustomColor={saveCustomColor}
                        customColorAdvancedOpen={playheadColorAdvancedOpen}
                        setCustomColorAdvancedOpen={setPlayheadColorAdvancedOpen}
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
  );
}
