import type { CameraFisheyeMode, PreviewRenderOptions } from '../../core/engine/renderOptions';
import type { InspectorSectionId, ScrubPreview } from '../../hooks/useInspectorState';
import { NumberScrubber } from '../NumberScrubber';
import { SectionIcon } from '../SectionIcon';

type CameraEffectsSectionProps = {
  tip: (en: string, ja: string) => string;
  isOpen: boolean;
  toggleSection: (id: InspectorSectionId) => void;
  options: PreviewRenderOptions;
  setOptions: React.Dispatch<React.SetStateAction<PreviewRenderOptions>>;
  trackOrder: number[];
  trackList: Array<{ index: number; name: string }>;
  liveCameraReactionSourceTrack: number | null;
  liveCameraReactionPunch: number;
  liveCameraReactionShake: number;
  previewScrubOption: (patch: ScrubPreview) => void;
  commitScrubOption: (patch: ScrubPreview) => void;
};

export function CameraEffectsSection({
  tip,
  isOpen,
  toggleSection,
  options,
  setOptions,
  trackOrder,
  trackList,
  liveCameraReactionSourceTrack,
  liveCameraReactionPunch,
  liveCameraReactionShake,
  previewScrubOption,
  commitScrubOption,
}: CameraEffectsSectionProps) {
  return (
    <section className="inspector-section">
      <button
        type="button"
        className="inspector-section-head"
        aria-expanded={isOpen}
        title={tip('Camera effects', 'カメラエフェクトを設定します')}
        onClick={() => toggleSection('fx_camera')}
      >
        <span className="panel-heading-label"><SectionIcon name="camera" />Camera</span>
        <span>{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && (
        <div className="inspector-section-body">
          <div className="inspector-field inspector-field--row">
            <span className="inspector-label" title={tip('Camera shake and zoom reaction from note hits.', '音に合わせてカメラの揺れやズームを追加します。')}>Shake</span>
            <button
              type="button"
              className={`ui-switch${options.cameraReactionEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({
                ...prev,
                cameraReactionEnabled: !prev.cameraReactionEnabled,
                cameraReactionSourceTrack: !prev.cameraReactionEnabled && trackOrder.length > 0
                  ? (typeof prev.cameraReactionSourceTrack === 'number' && trackOrder.includes(prev.cameraReactionSourceTrack)
                    ? prev.cameraReactionSourceTrack
                    : trackOrder[0])
                  : prev.cameraReactionSourceTrack,
              }))}
              aria-label={tip('Toggle camera shake', 'カメラシェイクのオン／オフ')}
              aria-pressed={Boolean(options.cameraReactionEnabled)}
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
                  className="inspector-select track-source-select"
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
            <span className="inspector-label" title={tip('Warps notes, particles, and playback guides like a lens.', 'レンズのようにノート、パーティクル、再生ガイドを歪ませます。')}>Fisheye</span>
            <button
              type="button"
              className={`ui-switch${options.cameraFisheyeEnabled ? ' on' : ''}`}
              onClick={() => setOptions(prev => ({ ...prev, cameraFisheyeEnabled: !prev.cameraFisheyeEnabled }))}
              aria-label={tip('Toggle fisheye', '魚眼のオン／オフ')}
              aria-pressed={Boolean(options.cameraFisheyeEnabled)}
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
  );
}
