import { memo, type MouseEvent, type ReactNode } from 'react';
import type { SettingsTab } from '../core/settings/settingsSchema';

type InspectorPanelProps = {
  visible: boolean;
  width: number;
  activeTab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
  onPanelClick: (e: MouseEvent<HTMLElement>) => void;
  content: ReactNode;
  footer?: ReactNode;
};

export const InspectorPanel = memo(function InspectorPanel({
  visible,
  width,
  activeTab,
  onTabChange,
  onPanelClick,
  content,
  footer,
}: InspectorPanelProps) {
  if (!visible) return null;
  return (
    <aside
      className="inspector-panel"
      style={{ width, flexBasis: width }}
      onClick={onPanelClick}
    >
      <div className="inspector-tabs">
        {([
          ['style', 'Style'],
          ['fx', 'FX'],
          ['project', 'Export'],
        ] as const).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            aria-pressed={activeTab === tab}
            className={`inspector-tab-btn${activeTab === tab ? ' active' : ''}`}
            onClick={() => onTabChange(tab)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="inspector-scroll">
        {content}
      </div>
      {footer}
    </aside>
  );
});
