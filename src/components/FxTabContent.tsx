import type { MutableRefObject, ReactNode } from 'react';
import type { PreviewRenderOptions } from '../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../hooks/useInspectorState';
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
  toHexColor: (n: number) => string;
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    wheelLabel: string,
    brightnessLabel: string,
    wheelClassName?: string,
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
  toHexColor,
  renderAdvancedColorEditor,
}: FxTabContentProps) {
  return (
    <section className="inspector-section">
      <button className="inspector-section-head" title={tip('Effect settings', 'エフェクトを設定します')} onClick={() => toggleSection('fx_camera')}>
        <span>FX</span><span>{sectionOpen.fx_camera ? '−' : '+'}</span>
      </button>
      {sectionOpen.fx_camera && (
        <div className="inspector-section-body">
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
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Camera shake and zoom reaction from note hits.', '音に合わせてカメラの揺れやズームを追加します。')}>Camera Shake</span>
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
                  disabled={trackList.length === 0}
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
            <span className="inspector-label inspector-label--nowrap" title={tip('Ambient particle effect', '背景に流れるパーティクルを追加します。')}>Particles</span>
            <button
              className={`ui-switch${options.ambientEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({ ...prev, ambientEnabled: !prev.ambientEnabled }))}
              aria-label="Toggle ambient particles"
              aria-pressed={options.ambientEnabled}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          {options.ambientEnabled && (
            <div className="inspector-subgroup">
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
              <div className="inspector-field inspector-field--row">
                <span className="inspector-label" title={tip('Changes particle color.', 'パーティクルの色を変更します。')}>Color</span>
                <div className="setting-ctrl" ref={particleColorControlRef}>
                  <button
                    className={`settings-color-dot-btn${particleColorPickerOpen ? ' active' : ''}`}
                    style={{ background: toHexColor(options.ambientParticleColor ?? 0xffffff) }}
                    onClick={e => {
                      e.stopPropagation();
                      setParticleColorPickerOpen(v => {
                        const next = !v;
                        if (!next) setParticleColorAdvancedOpen(false);
                        return next;
                      });
                    }}
                  />
                  {particleColorPickerOpen && (
                    <div className="color-popup color-popup--down-out-left" onClick={e => e.stopPropagation()}>
                      <div className="color-popup-palette">
                        {colorPickerPalette.map(c => (
                          <button
                            key={c}
                            className={`color-swatch${(options.ambientParticleColor ?? 0xffffff) === c ? ' active' : ''}`}
                            style={{ background: toHexColor(c) }}
                            onClick={() => setOptions(prev => ({ ...prev, ambientParticleColor: c }))}
                          />
                        ))}
                      </div>
                      <button
                        className={`color-popup-toggle${particleColorAdvancedOpen ? ' open' : ''}`}
                        onClick={() => setParticleColorAdvancedOpen(v => !v)}
                      >
                        <span>{particleColorAdvancedOpen ? '−' : '+'}</span>
                        <span>Custom Color</span>
                      </button>
                      {particleColorAdvancedOpen && (
                        renderAdvancedColorEditor(
                          options.ambientParticleColor ?? 0xffffff,
                          color => setOptions(prev => ({ ...prev, ambientParticleColor: color })),
                          'Particle color wheel',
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
  );
}
