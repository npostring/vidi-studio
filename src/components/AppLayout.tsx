import type { CSSProperties, ComponentProps, WheelEventHandler } from 'react';
import { AppHeaderBar } from './AppHeaderBar';
import { FloatingOverlays } from './FloatingOverlays';
import { InspectorWorkspace } from './InspectorWorkspace';
import { PreviewWorkspace } from './PreviewWorkspace';
import { TrackWorkspace } from './TrackWorkspace';

export type AppLayoutProps = {
  isPreviewMaximized: boolean;
  appShellRef: React.RefObject<HTMLDivElement | null>;
  shellStyle: CSSProperties;
  onShellClick: () => void;
  onCenterPaneWheel: WheelEventHandler<HTMLDivElement>;
  headerProps: ComponentProps<typeof AppHeaderBar>;
  trackWorkspaceProps: ComponentProps<typeof TrackWorkspace>;
  previewWorkspaceProps: ComponentProps<typeof PreviewWorkspace>;
  inspectorWorkspaceProps: ComponentProps<typeof InspectorWorkspace>;
  overlaysProps: ComponentProps<typeof FloatingOverlays>;
};

export function AppLayout({
  isPreviewMaximized,
  appShellRef,
  shellStyle,
  onShellClick,
  onCenterPaneWheel,
  headerProps,
  trackWorkspaceProps,
  previewWorkspaceProps,
  inspectorWorkspaceProps,
  overlaysProps,
}: AppLayoutProps) {
  return (
    <div className={`app-shell${isPreviewMaximized ? ' preview-maximized' : ''}`} ref={appShellRef} style={shellStyle} onClick={onShellClick}>
      <AppHeaderBar {...headerProps} />

      <div className="workspace-main">
        <TrackWorkspace {...trackWorkspaceProps} />

        <div className="center-pane" onWheel={onCenterPaneWheel}>
          <PreviewWorkspace {...previewWorkspaceProps} />
        </div>

        <InspectorWorkspace {...inspectorWorkspaceProps} />
      </div>

      <FloatingOverlays {...overlaysProps} />
    </div>
  );
}
