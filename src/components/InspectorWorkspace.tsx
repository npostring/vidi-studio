import { memo, type ComponentProps } from 'react';
import type { ExportFormat, SettingsTab } from '../core/settings/settingsSchema';
import { FxTabContent } from './FxTabContent';
import { InspectorPanel } from './InspectorPanel';
import { ProjectTabContent, type ProjectTabContentProps } from './ProjectTabContent';
import { StyleTabContent } from './StyleTabContent';

export type InspectorWorkspaceProps = {
  visible: boolean;
  rightPaneWidth: number;
  activeSettingsTab: SettingsTab;
  setActiveSettingsTab: React.Dispatch<React.SetStateAction<SettingsTab>>;
  tip: (en: string, ja: string) => string;
  exportFormat: ExportFormat;
  onExportVideo: () => void;
  isExportReady: boolean;
  isExporting: boolean;
  startPaneResizeRight: (e: React.PointerEvent<HTMLDivElement>) => void;
  styleTabProps: ComponentProps<typeof StyleTabContent>;
  fxTabProps: ComponentProps<typeof FxTabContent>;
  projectTabProps: ProjectTabContentProps;
};

const stopPanelPropagation = (e: React.MouseEvent<HTMLElement>) => {
  e.stopPropagation();
};

export const InspectorWorkspace = memo(function InspectorWorkspace({
  visible,
  rightPaneWidth,
  activeSettingsTab,
  setActiveSettingsTab,
  tip,
  exportFormat,
  onExportVideo,
  isExportReady,
  isExporting,
  startPaneResizeRight,
  styleTabProps,
  fxTabProps,
  projectTabProps,
}: InspectorWorkspaceProps) {
  if (!visible) return null;

  return (
    <>
      <div
        className="pane-resizer pane-resizer--right"
        role="separator"
        aria-orientation="vertical"
        aria-label={tip('Resize inspector panel', 'インスペクターパネルの幅を変更')}
        onPointerDown={startPaneResizeRight}
      />
      <InspectorPanel
        visible={visible}
        width={rightPaneWidth}
        activeTab={activeSettingsTab}
        onTabChange={setActiveSettingsTab}
        onPanelClick={stopPanelPropagation}
        content={(
          <>
            {activeSettingsTab === 'style' && <StyleTabContent {...styleTabProps} />}
            {activeSettingsTab === 'fx' && <FxTabContent {...fxTabProps} />}
            {activeSettingsTab === 'project' && <ProjectTabContent {...projectTabProps} />}
          </>
        )}
        footer={(
          <div className="inspector-footer">
            <button
              type="button"
              className="export-btn inspector-export-btn"
              onClick={onExportVideo}
              disabled={!isExportReady || isExporting}
            >
              {exportFormat === 'webm' ? 'Export WebM' : 'Export MP4'}
            </button>
          </div>
        )}
      />
    </>
  );
});
