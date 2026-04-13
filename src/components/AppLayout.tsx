import type { CSSProperties, ComponentProps, WheelEventHandler } from 'react';
import { AppHeaderBar } from './AppHeaderBar';
import { FloatingOverlays } from './FloatingOverlays';
import { InspectorWorkspace } from './InspectorWorkspace';
import { PreviewWorkspace } from './PreviewWorkspace';
import { TrackWorkspace } from './TrackWorkspace';

export type AppLayoutProps = {
  isPreviewMaximized: boolean;
  mobileBannerText: string | null;
  appShellRef: React.RefObject<HTMLDivElement | null>;
  shellStyle: CSSProperties;
  onShellClick: () => void;
  onCenterPaneWheel: WheelEventHandler<HTMLDivElement>;
  headerProps: ComponentProps<typeof AppHeaderBar>;
  trackWorkspaceProps: ComponentProps<typeof TrackWorkspace>;
  previewWorkspaceProps: ComponentProps<typeof PreviewWorkspace>;
  inspectorWorkspaceProps: ComponentProps<typeof InspectorWorkspace>;
  overlaysProps: ComponentProps<typeof FloatingOverlays>;
  inputGateNode: React.ReactNode;
  hasRequiredInputs: boolean;
};

export function AppLayout({
  isPreviewMaximized,
  mobileBannerText,
  appShellRef,
  shellStyle,
  onShellClick,
  onCenterPaneWheel,
  headerProps,
  trackWorkspaceProps,
  previewWorkspaceProps,
  inspectorWorkspaceProps,
  overlaysProps,
  inputGateNode,
  hasRequiredInputs,
}: AppLayoutProps) {
  return (
    <div className={`app-shell${isPreviewMaximized ? ' preview-maximized' : ''}`} ref={appShellRef} style={shellStyle} onClick={onShellClick}>
      {mobileBannerText && (
        <div className="mobile-recommended-banner" role="note" aria-live="polite">
          {mobileBannerText}
        </div>
      )}
      <AppHeaderBar {...headerProps} />

      <div className="workspace-main">
        <TrackWorkspace {...trackWorkspaceProps} />

        <div className="center-pane" onWheel={onCenterPaneWheel}>
          <PreviewWorkspace {...previewWorkspaceProps} />
        </div>

        <InspectorWorkspace {...inspectorWorkspaceProps} />
      </div>

      <FloatingOverlays {...overlaysProps} />

      {!hasRequiredInputs && inputGateNode}
    </div>
  );
}
