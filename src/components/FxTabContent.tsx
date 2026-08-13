import type { MutableRefObject, ReactNode } from 'react';
import { isAmbientEnabled, resolveAmbientMode, type AmbientMode, type CameraFisheyeMode, type PreviewRenderOptions, type ScreenEntrance } from '../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../hooks/useInspectorState';
import { ColorPalette } from './ColorPalette';
import { AnchoredColorPopup } from './AnchoredColorPopup';
import { NumberScrubber } from './NumberScrubber';

type TrackListItem = {
  index: number;
  name: string;
};

type FxTabContentProps = {
  tip: (en: string, ja: string) => string;
  sectionOpen: Record<InspectorSectionId, boolean>;
  toggleSection: (id: InspectorSectionId) => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  trackOrder: number[];
  trackList: TrackListItem[];
  liveBloomIntensity: number;
  liveBloomRadius: number;
  liveCameraReactionSourceTrack: number | null;
  liveCameraReactionPunch: number;
  liveCameraReactionShake: number;
  liveAmbientDirection: 'top_down' | 'right_left';
  liveAmbientParticleAmount: number;
  liveAmbientParticleSize: number;
  liveAmbientDriftSpeed: number;
  liveAmbientOpacity: number;
  previewScrubOption: (patch: ScrubPreview) => void;
  commitScrubOption: (patch: ScrubPreview) => void;
  particleColorControlRef: MutableRefObject<HTMLDivElement | null>;
  particleColorPickerOpen: boolean;
  setParticleColorPickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  particleColorAdvancedOpen: boolean;
  setParticleColorAdvancedOpen: React.Dispatch<React.SetStateAction<boolean>>;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  toHexColor: (n: number) => string;
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    colorLabel: string,
    valueLabel: string,
    onClose?: () => void,
  ) => ReactNode;
};

export function FxTabContent({
  tip,
  sectionOpen,
  toggleSection,
  options,
  setOptions,
  trackOrder,
  trackList,
  liveBloomIntensity,
  liveBloomRadius,
  liveCameraReactionSourceTrack,
  liveCameraReactionPunch,
  liveCameraReactionShake,
  liveAmbientDirection,
  liveAmbientParticleAmount,
  liveAmbientParticleSize,
  liveAmbientDriftSpeed,
  liveAmbientOpacity,
  previewScrubOption,
  commitScrubOption,
  particleColorControlRef,
  particleColorPickerOpen,
  setParticleColorPickerOpen,
  particleColorAdvancedOpen,
  setParticleColorAdvancedOpen,
  colorPickerPalette,
  customColorSlots,
  saveCustomColor,
  toHexColor,
  renderAdvancedColorEditor,
}: FxTabContentProps) {
  const particleMode = resolveAmbientMode(options);
  const particlesEnabled = isAmbientEnabled(options);

  const setParticleMode = (mode: AmbientMode) => {
    setOptions(prev => ({ ...prev, ambientMode: mode }));
  };

  return (
    <>
    <section className="inspector-section">
      <button className="inspector-section-head" title={tip('Post-processing effects', 'ポストエフェクトを設定します')} onClick={() => toggleSection('fx_post')}>
        <span>Post</span><span>{sectionOpen.fx_post ? '−' : '+'}</span>
      </button>
      {sectionOpen.fx_post && (
        <div className="inspector-section-body">
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Animates the beginning and end of the whole video.', '動画全体の始まりと終わりを演出します。')}>Entrance</span>
            <select
              className="inspector-select"
              value={options.screenEntrance ?? (options.screenFadeEnabled ? 'fade' : 'none')}
              onChange={e => setOptions(prev => ({
                ...prev,
                screenEntrance: e.target.value as ScreenEntrance,
                screenFadeEnabled: e.target.value === 'fade',
              }))}
            >
              <option value="none">None</option>
              <option value="fade">Fade</option>
              <option value="wipe">Wipe</option>
              <option value="iris">Iris</option>
            </select>
          </div>
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Adjusts the overall brightness and color intensity.', '画面全体の明るさ・色の強さを調整します。')}>Color Grade</span>
            <button
              className={`ui-switch${options.colorGradeEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({ ...prev, colorGradeEnabled: !prev.colorGradeEnabled }))}
              aria-label="Toggle color grade"
              aria-pressed={options.colorGradeEnabled}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          {options.colorGradeEnabled && (
            <div className="inspector-subgroup">
              <NumberScrubber
                label="Brightness"
                tooltip={tip('Adjusts overall brightness.', '画面全体の明るさを調整します。')}
                value={options.colorGradeBrightness ?? 1}
                min={0}
                max={2}
                step={0.01}
                digits={2}
                defaultValue={1}
                compact
                onPreview={next => setOptions(prev => ({ ...prev, colorGradeBrightness: next }))}
                onCommit={next => setOptions(prev => ({ ...prev, colorGradeBrightness: next }))}
              />
              <NumberScrubber
                label="Saturation"
                tooltip={tip('Adjusts color intensity.', '色の鮮やかさを調整します。')}
                value={options.colorGradeSaturation ?? 1}
                min={0}
                max={2}
                step={0.01}
                digits={2}
                defaultValue={1}
                compact
                onPreview={next => setOptions(prev => ({ ...prev, colorGradeSaturation: next }))}
                onCommit={next => setOptions(prev => ({ ...prev, colorGradeSaturation: next }))}
              />
            </div>
          )}
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Separates red and blue channels for a chromatic edge.', '赤と青の色チャンネルをずらして色収差を作ります。')}>RGB Split</span>
            <button
              className={`ui-switch${options.rgbSplitEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({ ...prev, rgbSplitEnabled: !prev.rgbSplitEnabled }))}
              aria-label="Toggle RGB split"
              aria-pressed={options.rgbSplitEnabled}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          {options.rgbSplitEnabled && (
            <div className="inspector-subgroup">
              <NumberScrubber
                label="Horizontal"
                tooltip={tip('Controls the horizontal color channel offset.', '水平方向の色チャンネルのずれ幅を調整します。')}
                value={options.rgbSplitX ?? 0.35}
                min={0}
                max={1}
                step={0.01}
                digits={2}
                defaultValue={0.35}
                compact
                onPreview={next => setOptions(prev => ({ ...prev, rgbSplitX: next }))}
                onCommit={next => setOptions(prev => ({ ...prev, rgbSplitX: next }))}
              />
              <NumberScrubber
                label="Vertical"
                tooltip={tip('Controls the vertical color channel offset.', '垂直方向の色チャンネルのずれ幅を調整します。')}
                value={options.rgbSplitY ?? 0}
                min={-1}
                max={1}
                step={0.01}
                digits={2}
                defaultValue={0}
                compact
                onPreview={next => setOptions(prev => ({ ...prev, rgbSplitY: next }))}
                onCommit={next => setOptions(prev => ({ ...prev, rgbSplitY: next }))}
              />
            </div>
          )}
          <div className="post-effect post-effect--bloom">
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Global glow effect', '画面全体の発光エフェクトを追加します。')}>Bloom</span>
            <button
              className={`ui-switch${options.bloomEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({ ...prev, bloomEnabled: !prev.bloomEnabled }))}
              aria-label="Toggle bloom"
              aria-pressed={options.bloomEnabled}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          {options.bloomEnabled && (
            <div className="inspector-subgroup">
              <NumberScrubber
                label="Intensity"
                tooltip={tip('Makes bright areas glow more strongly.', '明るい部分の光り方を強くします。')}
                value={liveBloomIntensity}
                min={0}
                max={1}
                step={0.01}
                digits={2}
                defaultValue={0.5}
                compact
                onPreview={next => previewScrubOption({ bloomIntensity: next })}
                onCommit={next => commitScrubOption({ bloomIntensity: next })}
              />
              <NumberScrubber
                label="Radius"
                tooltip={tip('Widens or narrows the glow spread.', '発光が広がる範囲を調整します。')}
                value={liveBloomRadius}
                min={0}
                max={50}
                step={1}
                digits={0}
                defaultValue={25}
                compact
                onPreview={next => previewScrubOption({ bloomRadius: next })}
                onCommit={next => commitScrubOption({ bloomRadius: next })}
              />
            </div>
          )}
          </div>
        </div>
      )}
    </section>
    <section className="inspector-section">
      <button className="inspector-section-head" title={tip('Camera effects', 'カメラエフェクトを設定します')} onClick={() => toggleSection('fx_camera')}>
        <span>Camera</span><span>{sectionOpen.fx_camera ? '−' : '+'}</span>
      </button>
      {sectionOpen.fx_camera && (
        <div className="inspector-section-body">
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Camera shake and zoom reaction from note hits.', '音に合わせてカメラの揺れやズームを追加します。')}>Shake</span>
            <button
              className={`ui-switch${options.cameraReactionEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({
                ...prev,
                cameraReactionEnabled: !prev.cameraReactionEnabled,
                cameraReactionSourceTrack: (!prev.cameraReactionEnabled && trackOrder.length > 0)
                  ? (typeof prev.cameraReactionSourceTrack === 'number' && trackOrder.includes(prev.cameraReactionSourceTrack)
                    ? prev.cameraReactionSourceTrack
                    : trackOrder[0])
                  : prev.cameraReactionSourceTrack,
              }))}
              aria-label="Toggle camera shake"
              aria-pressed={options.cameraReactionEnabled}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          {options.cameraReactionEnabled && (
            <div className="inspector-subgroup">
              <div className="inspector-field inspector-field--row">
                <span className="inspector-label" title={tip('Uses this track to trigger camera movement.', 'このトラックの音でカメラを動かします。')}>Source Track</span>
                <select
                  className="inspector-select"
                  value={liveCameraReactionSourceTrack ?? trackOrder[0] ?? -1}
                  onChange={e => {
                    const next = Number.parseInt(e.target.value, 10);
                    if (Number.isFinite(next)) {
                      setOptions(prev => ({ ...prev, cameraReactionSourceTrack: next }));
                    }
                  }}
                >
                  {trackList.map(track => (
                    <option key={track.index} value={track.index}>
                      #{track.index + 1} {track.name}
                    </option>
                  ))}
                </select>
              </div>
              <NumberScrubber
                label="Zoom Intensity"
                tooltip={tip('Controls how strongly the camera zooms on hits.', '音が出るときのズームの強さを調整します。')}
                value={liveCameraReactionPunch}
                min={0}
                max={1}
                step={0.01}
                digits={2}
                defaultValue={0.5}
                compact
                onPreview={next => previewScrubOption({ cameraReactionPunch: next })}
                onCommit={next => commitScrubOption({ cameraReactionPunch: next })}
              />
              <NumberScrubber
                label="Shake intensity"
                tooltip={tip('Controls how strongly the camera shakes on hits.', '音が出るときのカメラ揺れの強さを調整します。')}
                value={liveCameraReactionShake}
                min={0}
                max={1}
                step={0.01}
                digits={2}
                defaultValue={0.5}
                compact
                onPreview={next => previewScrubOption({ cameraReactionShake: next })}
                onCommit={next => commitScrubOption({ cameraReactionShake: next })}
              />
            </div>
          )}
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Bends the note field like a fisheye lens.', '魚眼レンズのようにノートフィールドを湾曲させます。')}>Fisheye</span>
            <button
              className={`ui-switch${options.cameraFisheyeEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({ ...prev, cameraFisheyeEnabled: !prev.cameraFisheyeEnabled }))}
              aria-label="Toggle fisheye"
              aria-pressed={options.cameraFisheyeEnabled}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          {options.cameraFisheyeEnabled && (
            <div className="inspector-subgroup">
              <div className="inspector-field inspector-field--row">
                <span className="inspector-label" title={tip('Chooses the radial distortion shape.', '歪みの形を選択します。')}>Distortion</span>
                <select
                  className="inspector-select"
                  value={options.cameraFisheyeMode ?? 'fisheye'}
                  onChange={e => setOptions(prev => ({ ...prev, cameraFisheyeMode: e.target.value as CameraFisheyeMode }))}
                >
                  <option value="fisheye">Pincushion</option>
                  <option value="barrel">Barrel</option>
                </select>
              </div>
              <NumberScrubber
                label="Strength"
                tooltip={tip('Controls the fisheye distortion.', '魚眼の湾曲の強さを調整します。')}
                value={options.cameraFisheyeStrength ?? 0.35}
                min={0}
                max={1}
                step={0.01}
                digits={2}
                defaultValue={0.35}
                compact
                onPreview={next => setOptions(prev => ({ ...prev, cameraFisheyeStrength: next }))}
                onCommit={next => setOptions(prev => ({ ...prev, cameraFisheyeStrength: next }))}
              />
            </div>
          )}
        </div>
      )}
    </section>
    <section className="inspector-section">
      <button className="inspector-section-head" title={tip('Particle effects', 'パーティクルエフェクトを設定します')} onClick={() => toggleSection('fx_ambient')}>
        <span>Particles</span><span>{sectionOpen.fx_ambient ? '−' : '+'}</span>
      </button>
      {sectionOpen.fx_ambient && (
        <div className="inspector-section-body">
          <div className="particle-effects-body">
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label inspector-label--nowrap" title={tip('Adds particles to the background.', '背景にパーティクルを追加します。')}>Enable</span>
            <button
              className={`ui-switch${particlesEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({
                ...prev,
                ambientEnabled: !particlesEnabled,
                ambientSparklesEnabled: false,
                ambientCometsEnabled: false,
              }))}
              aria-label="Toggle particles"
              aria-pressed={particlesEnabled}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          {particlesEnabled && (
            <div className="inspector-field inspector-field--row">
              <span className="inspector-label">Mode</span>
              <select
                className="inspector-select"
                value={particleMode}
                onChange={e => setParticleMode(e.target.value as AmbientMode)}
              >
                <option value="dust">Dust</option>
                <option value="sparkles">Sparkles</option>
                <option value="comets">Comets</option>
              </select>
            </div>
          )}
          {particlesEnabled && (
            <div className="inspector-subgroup">
              {particleMode !== 'sparkles' && (
                <div className="inspector-field inspector-field--row">
                  <span className="inspector-label" title={tip('Changes particle movement direction.', 'パーティクルが流れる方向を変更します。')}>Direction</span>
                  <select
                    className="inspector-select"
                    value={liveAmbientDirection}
                    onChange={e => {
                      const next = e.target.value === 'right_left' ? 'right_left' : 'top_down';
                      setOptions(prev => ({ ...prev, ambientDirection: next }));
                    }}
                  >
                    <option value="top_down">Top to Bottom</option>
                    <option value="right_left">Right to Left</option>
                  </select>
                </div>
              )}
              <NumberScrubber
                label="Amount"
                tooltip={tip('Changes how many particles are visible.', '表示するパーティクルの数を調整します。')}
                value={liveAmbientParticleAmount}
                min={0}
                max={500}
                step={1}
                digits={0}
                defaultValue={120}
                compact
                onPreview={next => previewScrubOption({ ambientParticleAmount: Math.round(next) })}
                onCommit={next => commitScrubOption({ ambientParticleAmount: Math.round(next) })}
              />
              <NumberScrubber
                label="Size"
                tooltip={tip('Changes particle size.', 'パーティクルの大きさを調整します。')}
                value={liveAmbientParticleSize}
                min={0.5}
                max={3}
                step={0.01}
                digits={2}
                defaultValue={1.5}
                compact
                onPreview={next => previewScrubOption({ ambientParticleSize: next })}
                onCommit={next => commitScrubOption({ ambientParticleSize: next })}
              />
              <NumberScrubber
                label="Speed"
                tooltip={tip('Changes how fast particles drift.', 'パーティクルが流れる速さを調整します。')}
                value={liveAmbientDriftSpeed}
                min={0}
                max={2}
                step={0.01}
                digits={2}
                defaultValue={0.6}
                compact
                onPreview={next => previewScrubOption({ ambientDriftSpeed: next })}
                onCommit={next => commitScrubOption({ ambientDriftSpeed: next })}
              />
              <NumberScrubber
                label="Opacity"
                tooltip={tip('Changes particle visibility strength.', 'パーティクルの見え方の強さを調整します。')}
                value={liveAmbientOpacity}
                min={0}
                max={1}
                step={0.01}
                digits={2}
                defaultValue={0.5}
                compact
                onPreview={next => previewScrubOption({ ambientOpacity: next })}
                onCommit={next => commitScrubOption({ ambientOpacity: next })}
              />
              {particleMode === 'sparkles' && (
                <NumberScrubber
                  label="Twinkle"
                  tooltip={tip('Changes how strongly sparkles flicker.', 'きらめきの瞬きの強さを調整します。')}
                  value={options.ambientSparkleTwinkle ?? 1}
                  min={0}
                  max={1}
                  step={0.01}
                  digits={2}
                  defaultValue={1}
                  compact
                  onPreview={next => setOptions(prev => ({ ...prev, ambientSparkleTwinkle: next }))}
                  onCommit={next => setOptions(prev => ({ ...prev, ambientSparkleTwinkle: next }))}
                />
              )}
            </div>
          )}
          {particlesEnabled && (
            <div className="inspector-field inspector-field--row">
              <span className="inspector-label" title={tip('Changes particle color.', 'パーティクルの色を変更します。')}>Color</span>
              <div className="setting-ctrl" ref={particleColorControlRef}>
                <button
                  className={`settings-color-dot-btn${particleColorPickerOpen ? ' active' : ''}`}
                  style={{ background: toHexColor(options.ambientParticleColor ?? 0xffffff) }}
                  onClick={e => {
                    e.stopPropagation();
                    const next = !particleColorPickerOpen;
                    setParticleColorPickerOpen(next);
                    if (!next) setParticleColorAdvancedOpen(false);
                  }}
                />
                {particleColorPickerOpen && (
                  <AnchoredColorPopup anchorRef={particleColorControlRef} className="color-popup">
                    <ColorPalette
                      palette={colorPickerPalette}
                      currentColor={options.ambientParticleColor ?? 0xffffff}
                      customColorSlots={customColorSlots}
                      toHexColor={toHexColor}
                      onSelectColor={color => setOptions(prev => ({ ...prev, ambientParticleColor: color }))}
                      saveCustomColor={saveCustomColor}
                      customColorAdvancedOpen={particleColorAdvancedOpen}
                      setCustomColorAdvancedOpen={setParticleColorAdvancedOpen}
                      renderAdvancedColorEditor={renderAdvancedColorEditor}
                      colorLabel="Particle color"
                    />
                  </AnchoredColorPopup>
                )}
              </div>
            </div>
          )}
          </div>
        </div>
      )}
    </section>
    </>
  );
}
