import type { MutableRefObject } from 'react';
import { isAmbientEnabled, resolveAmbientMode, type AmbientMode, type PreviewRenderOptions } from '../../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../../hooks/useInspectorState';
import { AnchoredColorPopup } from '../AnchoredColorPopup';
import { ColorPalette } from '../ColorPalette';
import { NumberScrubber } from '../NumberScrubber';
import { SectionIcon } from '../SectionIcon';

type ParticleEffectsSectionProps = {
  tip: (en: string, ja: string) => string;
  isOpen: boolean;
  toggleSection: (id: InspectorSectionId) => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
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
};

export function ParticleEffectsSection({
  tip,
  isOpen,
  toggleSection,
  options,
  setOptions,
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
}: ParticleEffectsSectionProps) {
  const particleMode = resolveAmbientMode(options);
  const particlesEnabled = isAmbientEnabled(options);

  return (
    <section className="inspector-section">
      <button
        type="button"
        className="inspector-section-head"
        aria-expanded={isOpen}
        title={tip('Particle effects', 'パーティクルエフェクトを設定します')}
        onClick={() => toggleSection('fx_ambient')}
      >
        <span className="panel-heading-label"><SectionIcon name="particles" />Particles</span>
        <span>{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && (
        <div className="inspector-section-body">
          <div className="particle-effects-body">
            <div className="inspector-field inspector-field--row">
              <span className="inspector-label inspector-label--nowrap" title={tip('Turns particles on.', 'パーティクルをオンにします。')}>On</span>
              <button
                type="button"
                className={`ui-switch${particlesEnabled ? ' on' : ''}`}
                onClick={() => setOptions(prev => {
                  const currentlyEnabled = Boolean(prev.ambientEnabled || prev.ambientSparklesEnabled || prev.ambientCometsEnabled);
                  return {
                    ...prev,
                    ambientEnabled: !currentlyEnabled,
                    ambientSparklesEnabled: false,
                    ambientCometsEnabled: false,
                  };
                })}
                aria-label={tip('Toggle particles', 'パーティクルのオン／オフ')}
                aria-pressed={particlesEnabled}
              >
                <span className="ui-switch-track" />
                <span className="ui-switch-thumb" />
              </button>
            </div>
            {particlesEnabled && (
              <div className="inspector-field inspector-field--row">
                <span className="inspector-label" title={tip('Selects the particle style.', 'パーティクルの種類を選択します。')}>Mode</span>
                <select
                  className="inspector-select"
                  value={particleMode}
                  onChange={e => setOptions(prev => ({ ...prev, ambientMode: e.target.value as AmbientMode }))}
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
                    type="button"
                    className={`settings-color-dot-btn${particleColorPickerOpen ? ' active' : ''}`}
                    style={{ background: toHexColor(options.ambientParticleColor ?? 0xffffff) }}
                    title={tip('Change particle color', 'パーティクルの色を変更')}
                    aria-label={tip('Change particle color', 'パーティクルの色を変更')}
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
                        tip={tip}
                        palette={colorPickerPalette}
                        currentColor={options.ambientParticleColor ?? 0xffffff}
                        customColorSlots={customColorSlots}
                        onSelectColor={color => setOptions(prev => ({ ...prev, ambientParticleColor: color }))}
                        saveCustomColor={saveCustomColor}
                        customColorAdvancedOpen={particleColorAdvancedOpen}
                        setCustomColorAdvancedOpen={setParticleColorAdvancedOpen}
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
  );
}
