import { memo } from 'react';
import { SERVICE_START_YEAR } from '../app/appConstants';
import type { AspectPreset, ExportFormat, ExportFps, ShortEdgeResolution } from '../core/settings/settingsSchema';
import type { InspectorSectionId } from '../hooks/useInspectorState';
import { NumberScrubber } from './NumberScrubber';
import { SectionIcon } from './SectionIcon';

export type ProjectTabContentProps = {
  tip: (en: string, ja: string) => string;
  sectionOpen: Record<InspectorSectionId, boolean>;
  toggleSection: (id: InspectorSectionId) => void;
  aspectPreset: AspectPreset;
  setAspectPreset: (value: AspectPreset) => void;
  shortEdgeResolution: ShortEdgeResolution;
  setShortEdgeResolution: (value: ShortEdgeResolution) => void;
  exportFps: ExportFps;
  setExportFps: (value: ExportFps) => void;
  exportFormat: ExportFormat;
  setExportFormat: (value: ExportFormat) => void;
  supportsMp4Export: boolean;
  supportsWebmExport: boolean;
  exportBitrateMbps: number;
  setExportBitrateMbps: (value: number) => void;
  shortEdgePresets: readonly ShortEdgeResolution[];
  exportFpsPresets: readonly ExportFps[];
  exportBitratePresets: readonly number[];
  exportQualityLabels: Record<number, string>;
  liveIntroDelay: number;
  liveOffset: number;
  previewScrubOption: (patch: { introDelay?: number; offsetTime?: number }) => void;
  commitScrubOption: (patch: { introDelay?: number; offsetTime?: number }) => void;
  onResetSavedSettings?: () => void;
  infoTermsTitle: string;
  onOpenTermsModal: () => void;
  privacyPolicyTitle: string;
  onOpenPrivacyPolicy: () => void;
  changelogTitle: string;
  onOpenChangelogModal: () => void;
  currentYear: number;
};

export const ProjectTabContent = memo(function ProjectTabContent({
  tip,
  sectionOpen,
  toggleSection,
  aspectPreset,
  setAspectPreset,
  shortEdgeResolution,
  setShortEdgeResolution,
  exportFps,
  setExportFps,
  exportFormat,
  setExportFormat,
  supportsMp4Export,
  supportsWebmExport,
  exportBitrateMbps,
  setExportBitrateMbps,
  shortEdgePresets,
  exportFpsPresets,
  exportBitratePresets,
  exportQualityLabels,
  liveIntroDelay,
  liveOffset,
  previewScrubOption,
  commitScrubOption,
  onResetSavedSettings,
  infoTermsTitle,
  onOpenTermsModal,
  privacyPolicyTitle,
  onOpenPrivacyPolicy,
  changelogTitle,
  onOpenChangelogModal,
  currentYear,
}: ProjectTabContentProps) {
  const copyrightYear = currentYear > SERVICE_START_YEAR
    ? `${SERVICE_START_YEAR}–${currentYear}`
    : `${SERVICE_START_YEAR}`;

  return (
    <>
      <section className="inspector-section">
        <button
          type="button"
          className="inspector-section-head"
          aria-expanded={sectionOpen.project_screen}
          title={tip('Video and export settings', '動画サイズと書き出しを設定します')}
          onClick={() => toggleSection('project_screen')}
        >
          <span className="panel-heading-label"><SectionIcon name="video" />Video</span>
          <span>{sectionOpen.project_screen ? '−' : '+'}</span>
        </button>
        {sectionOpen.project_screen && (
          <div className="inspector-section-body">
            <div className="inspector-field inspector-field--row inspector-field--row-wrap">
              <span className="inspector-label" title={tip('Changes output frame shape.', '出力画面の縦横比を変更します。')}>Aspect</span>
              <div className="settings-pill-group">
                {(['16:9', '4:3', '1:1', '9:16'] as const).map(label => (
                  <button
                    key={label}
                    type="button"
                    className={`settings-pill-btn${aspectPreset === label ? ' active' : ''}`}
                    aria-pressed={aspectPreset === label}
                    onClick={() => setAspectPreset(label)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="inspector-field inspector-field--row inspector-field--row-wrap">
              <span className="inspector-label" title={tip('Sets the output short-edge resolution.', '出力の短辺解像度を設定します。')}>Resolution</span>
              <div className="settings-pill-group">
                {shortEdgePresets.map(value => (
                  <button
                    key={value}
                    type="button"
                    className={`settings-pill-btn${shortEdgeResolution === value ? ' active' : ''}`}
                    aria-pressed={shortEdgeResolution === value}
                    onClick={() => setShortEdgeResolution(value)}
                  >
                    {value}p
                  </button>
                ))}
              </div>
            </div>
            <div className="inspector-field inspector-field--row inspector-field--row-wrap">
              <span className="inspector-label" title={tip('Sets export frame rate.', '書き出しのフレームレートを設定します。')}>FPS</span>
              <div className="settings-pill-group">
                {exportFpsPresets.map(value => (
                  <button
                    key={value}
                    type="button"
                    className={`settings-pill-btn${exportFps === value ? ' active' : ''}`}
                    aria-pressed={exportFps === value}
                    onClick={() => setExportFps(value)}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
            <div className="inspector-field inspector-field--row inspector-field--row-wrap">
              <span className="inspector-label" title={tip('Selects export container format.', '書き出し形式を選択します。')}>Format</span>
              <div className="settings-pill-group">
                <button
                  type="button"
                  className={`settings-pill-btn${exportFormat === 'mp4' ? ' active' : ''}`}
                  aria-pressed={exportFormat === 'mp4'}
                  onClick={() => setExportFormat('mp4')}
                  disabled={!supportsMp4Export}
                  title={supportsMp4Export ? undefined : tip('MP4 export is unavailable in this browser. Use WebM.', 'このブラウザではMP4書き出しは利用できません。WebMをご利用ください。')}
                >
                  MP4
                </button>
                <button
                  type="button"
                  className={`settings-pill-btn${exportFormat === 'webm' ? ' active' : ''}`}
                  aria-pressed={exportFormat === 'webm'}
                  onClick={() => setExportFormat('webm')}
                  disabled={!supportsWebmExport}
                  title={supportsWebmExport ? undefined : tip('WebM export is unavailable in this browser. Use MP4.', 'このブラウザではWebM書き出しは利用できません。MP4をご利用ください。')}
                >
                  WebM
                </button>
              </div>
            </div>
            <div className="inspector-field inspector-field--row inspector-field--row-wrap">
              <span className="inspector-label" title={tip('Adjusts export quality and file size.', '書き出し品質とファイルサイズを調整します。')}>Quality</span>
              <div className="settings-pill-group">
                {exportBitratePresets.map(value => (
                  <button
                    key={value}
                    type="button"
                    className={`settings-pill-btn${exportBitrateMbps === value ? ' active' : ''}`}
                    aria-pressed={exportBitrateMbps === value}
                    onClick={() => setExportBitrateMbps(value)}
                  >
                    {exportQualityLabels[value] === 'LOW' ? 'Low' : exportQualityLabels[value] === 'MIDDLE' ? 'Middle' : 'High'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
      <section className="inspector-section">
        <button
          type="button"
          className="inspector-section-head"
          aria-expanded={sectionOpen.project_sync}
          title={tip('Timing settings', '再生タイミングを設定します')}
          onClick={() => toggleSection('project_sync')}
        >
          <span className="panel-heading-label"><SectionIcon name="timing" />Timing</span>
          <span>{sectionOpen.project_sync ? '−' : '+'}</span>
        </button>
        {sectionOpen.project_sync && (
          <div className="inspector-section-body">
            <NumberScrubber
              label="Intro"
              tooltip={tip('Adds silence before playback starts.', '再生前の待機時間を調整します。')}
              value={liveIntroDelay}
              min={-2}
              max={2}
              step={0.1}
              unit="s"
              digits={1}
              defaultValue={0}
              compact
              onPreview={next => previewScrubOption({ introDelay: next })}
              onCommit={next => commitScrubOption({ introDelay: next })}
            />
            <NumberScrubber
              label="Offset"
              tooltip={tip('Adjusts audio timing forward/backward against MIDI.', 'MIDIに対する音声のタイミングを前後に調整します。')}
              value={liveOffset}
              min={-2}
              max={2}
              step={0.02}
              unit="s"
              digits={2}
              defaultValue={0}
              compact
              onPreview={next => previewScrubOption({ offsetTime: next })}
              onCommit={next => commitScrubOption({ offsetTime: next })}
            />
          </div>
        )}
      </section>
      <section className="inspector-section">
        <button
          type="button"
          className="inspector-section-head"
          aria-expanded={sectionOpen.project_storage}
          title={tip('App information and release notes', 'アプリ情報とリリースノートを表示します')}
          onClick={() => toggleSection('project_storage')}
        >
          <span className="panel-heading-label"><SectionIcon name="info" />Info</span>
          <span>{sectionOpen.project_storage ? '−' : '+'}</span>
        </button>
        {sectionOpen.project_storage && (
          <div className="inspector-section-body">
            <div className="info-terms-row">
              <button
                type="button"
                className="settings-pill-btn settings-pill-btn--info"
                title={tip('Open terms of service', '利用規約を開きます')}
                onClick={onOpenTermsModal}
              >
                {infoTermsTitle}
              </button>
              <button
                type="button"
                className="settings-pill-btn settings-pill-btn--info"
                title={tip('Open privacy policy', 'プライバシーポリシーを開きます')}
                onClick={onOpenPrivacyPolicy}
              >
                {privacyPolicyTitle}
              </button>
              <button
                type="button"
                className="settings-pill-btn settings-pill-btn--info"
                title={tip('Open changelog', '変更履歴を開きます')}
                onClick={onOpenChangelogModal}
              >
                {changelogTitle}
              </button>
              {onResetSavedSettings && (
                <button
                  type="button"
                  className="settings-pill-btn settings-pill-btn--info"
                  title={tip('Reset saved settings to defaults', '保存済みの設定を初期値へリセットします')}
                  onClick={onResetSavedSettings}
                >
                  {tip('Reset Settings', '設定をリセット')}
                </button>
              )}
            </div>
            <p className="info-copy">
              © {copyrightYear}{' '}
              <a href="https://www.dozingwhale.net/" target="_blank" rel="noreferrer">
                DOZING WHALE
              </a>
            </p>
          </div>
        )}
      </section>
    </>
  );
});
