import { useState, type CSSProperties, type ComponentProps, type WheelEventHandler } from 'react';
import type { SettingsTab } from '../core/settings/settingsSchema';
import { AppHeaderBar } from './AppHeaderBar';
import { FloatingOverlays } from './FloatingOverlays';
import { InspectorWorkspace } from './InspectorWorkspace';
import { PreviewWorkspace } from './PreviewWorkspace';
import { TrackWorkspace } from './TrackWorkspace';

type MobileTab = 'tracks' | SettingsTab;

const MOBILE_TABS: Array<{ key: MobileTab; label: string }> = [
  { key: 'tracks', label: 'Tracks' },
  { key: 'style', label: 'Style' },
  { key: 'fx', label: 'FX' },
  { key: 'project', label: 'Export' },
];

export type AppLayoutProps = {
  isPreviewMaximized: boolean;
  isCompactViewport: boolean;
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
  isCompactViewport,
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
  const [isMobileTracksOpen, setIsMobileTracksOpen] = useState(false);

  const activeMobileTab: MobileTab = isMobileTracksOpen
    ? 'tracks'
    : inspectorWorkspaceProps.activeSettingsTab;

  const handleSelectMobileTab = (tab: MobileTab) => {
    if (tab === 'tracks') {
      setIsMobileTracksOpen(true);
    } else {
      setIsMobileTracksOpen(false);
      inspectorWorkspaceProps.setActiveSettingsTab(tab);
    }
  };

  const showTracksPane = !isCompactViewport || (!isPreviewMaximized && activeMobileTab === 'tracks');
  const showInspectorPane = !isCompactViewport || (!isPreviewMaximized && activeMobileTab !== 'tracks');

  const effectiveTrackWorkspaceProps = isCompactViewport
    ? { ...trackWorkspaceProps, visible: trackWorkspaceProps.visible && showTracksPane }
    : trackWorkspaceProps;

  const effectiveInspectorWorkspaceProps = isCompactViewport
    ? { ...inspectorWorkspaceProps, visible: inspectorWorkspaceProps.visible && showInspectorPane }
    : inspectorWorkspaceProps;

  return (
    <div
      className={`app-shell${isPreviewMaximized ? ' preview-maximized' : ''}${isCompactViewport ? ' app-shell--mobile' : ''}`}
      ref={appShellRef}
      style={shellStyle}
      onClick={onShellClick}
    >
      {mobileBannerText && (
        <div className="mobile-recommended-banner" role="note" aria-live="polite">
          {mobileBannerText}
        </div>
      )}
      <AppHeaderBar {...headerProps} />

      <div className="workspace-main">
        <TrackWorkspace {...effectiveTrackWorkspaceProps} />

        <div className="center-pane" onWheel={onCenterPaneWheel}>
          <PreviewWorkspace {...previewWorkspaceProps} />
        </div>

        <InspectorWorkspace {...effectiveInspectorWorkspaceProps} />
      </div>

      {isCompactViewport && !isPreviewMaximized && (
        <nav className="mobile-bottom-nav" aria-label="Editor sections" onClick={e => e.stopPropagation()}>
          {MOBILE_TABS.map(({ key, label }) => {
            const active = activeMobileTab === key;
            return (
              <button
                key={key}
                type="button"
                className={`mobile-bottom-nav-btn${active ? ' active' : ''}`}
                aria-pressed={active}
                onClick={() => handleSelectMobileTab(key)}
              >
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      )}

      <FloatingOverlays {...overlaysProps} />

      {!hasRequiredInputs && inputGateNode}
    </div>
  );
}
