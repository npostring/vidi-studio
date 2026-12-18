import type { PreviewRenderOptions } from '../../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../../hooks/useInspectorState';
import { NumberScrubber } from '../NumberScrubber';
import { SectionIcon } from '../SectionIcon';

type PostEffectsSectionProps = {
  tip: (en: string, ja: string) => string;
  isOpen: boolean;
  toggleSection: (id: InspectorSectionId) => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  liveBloomIntensity: number;
  liveBloomRadius: number;
  audioFadeEnabled: boolean;
  setAudioFadeEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  audioFadeDuration: number;
  setAudioFadeDuration: React.Dispatch<React.SetStateAction<number>>;
  previewScrubOption: (patch: ScrubPreview) => void;
  commitScrubOption: (patch: ScrubPreview) => void;
};

export function PostEffectsSection({
  tip,
  isOpen,
  toggleSection,
  options,
  setOptions,
  liveBloomIntensity,
  liveBloomRadius,
  audioFadeEnabled,
  setAudioFadeEnabled,
  audioFadeDuration,
  setAudioFadeDuration,
  previewScrubOption,
  commitScrubOption,
}: PostEffectsSectionProps) {
  const transitionEnabled = options.screenEntrance !== 'none' && options.screenFadeEnabled !== false;

  return (
    <section className="inspector-section">
      <button
        type="button"
        className="inspector-section-head"
        aria-expanded={isOpen}
        title={tip('Post-processing effects', 'ポストエフェクトを設定します')}
        onClick={() => toggleSection('fx_post')}
      >
        <span className="panel-heading-label"><SectionIcon name="post" />Post</span>
        <span>{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && (
        <div className="inspector-section-body">
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Adjusts the overall brightness and color intensity.', '画面全体の明るさ・色の強さを調整します。')}>Color Grade</span>
            <button
              type="button"
              className={`ui-switch${options.colorGradeEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({ ...prev, colorGradeEnabled: !prev.colorGradeEnabled }))}
              aria-label={tip('Toggle color grade', 'カラーグレードのオン／オフ')}
              aria-pressed={Boolean(options.colorGradeEnabled)}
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
            <span className="inspector-label" title={tip('Animates the beginning and end of the locator range.', 'ロケーター範囲の始まりと終わりを演出します。')}>Transition</span>
            <button
              type="button"
              className={`ui-switch${transitionEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => {
                const currentlyEnabled = Boolean(prev.screenFadeEnabled ?? (prev.screenEntrance && prev.screenEntrance !== 'none'));
                return {
                  ...prev,
                  screenEntrance: prev.screenEntrance === 'none' || !prev.screenEntrance ? 'fade' : prev.screenEntrance,
                  screenFadeEnabled: !currentlyEnabled,
                };
              })}
              aria-label={tip('Toggle transition', 'トランジションのオン／オフ')}
              aria-pressed={transitionEnabled}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          {transitionEnabled && (
            <div className="inspector-subgroup">
              <div className="inspector-field inspector-field--row">
                <span className="inspector-label" title={tip('Selects the transition style.', 'トランジションの種類を選択します。')}>Mode</span>
                <select
                  className="inspector-select"
                  value={options.screenEntrance && options.screenEntrance !== 'none' ? options.screenEntrance : 'fade'}
                  onChange={e => setOptions(prev => ({
                    ...prev,
                    screenEntrance: e.target.value as PreviewRenderOptions['screenEntrance'],
                  }))}
                >
                  <option value="fade">Fade</option>
                </select>
              </div>
              <NumberScrubber
                label="Fade duration"
                tooltip={tip('Sets the transition fade-in and fade-out duration.', 'トランジションのフェードイン／アウト時間を設定します。')}
                value={options.screenFadeDuration ?? 1}
                min={0}
                max={2}
                step={0.05}
                digits={2}
                defaultValue={1}
                unit="s"
                compact
                onPreview={next => setOptions(prev => ({ ...prev, screenFadeDuration: next }))}
                onCommit={next => setOptions(prev => ({ ...prev, screenFadeDuration: next }))}
              />
            </div>
          )}
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Fades audio in and out within the locator range.', 'ロケーター範囲内の音声をフェードイン／アウトします。')}>Volume Fade</span>
            <button
              className={`ui-switch${audioFadeEnabled ? ' on' : ''}`}
              type="button"
              title={tip('Toggle volume fade', 'ボリュームフェードのオン／オフ')}
              aria-label={tip('Toggle volume fade', 'ボリュームフェードのオン／オフ')}
              aria-pressed={audioFadeEnabled}
              onClick={() => setAudioFadeEnabled(enabled => !enabled)}
            >
              <span className="ui-switch-track" />
              <span className="ui-switch-thumb" />
            </button>
          </div>
          {audioFadeEnabled && (
            <div className="inspector-subgroup">
              <NumberScrubber
                label="Fade duration"
                tooltip={tip('Sets the audio fade-in and fade-out duration.', '音声のフェードイン／アウト時間を設定します。')}
                value={audioFadeDuration}
                min={0}
                max={2}
                step={0.05}
                digits={2}
                defaultValue={1}
                unit="s"
                compact
                onPreview={next => setAudioFadeDuration(next)}
                onCommit={next => setAudioFadeDuration(next)}
              />
            </div>
          )}
          <div className="post-effect post-effect--bloom">
            <div className="inspector-field inspector-field--row">
              <span className="inspector-label" title={tip('Adds a glow to bright notes and particles.', '明るいノートやパーティクルに発光を加えます。')}>Bloom</span>
              <button
                type="button"
                className={`ui-switch${options.bloomEnabled ? ' on' : ''}`}
                onClick={() => setOptions(prev => ({ ...prev, bloomEnabled: !prev.bloomEnabled }))}
                aria-label={tip('Toggle bloom', 'ブルームのオン／オフ')}
                aria-pressed={Boolean(options.bloomEnabled)}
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
  );
}
