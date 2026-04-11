import type { ChangeEvent, Dispatch, RefObject, SetStateAction } from 'react';
import type { PresetDef, PresetMenuKey } from '../app/presets';

type AppHeaderBarProps = {
  visible: boolean;
  uiLang: 'ja' | 'en';
  presetControlRef: RefObject<HTMLDivElement | null>;
  settingsImportRef: RefObject<HTMLInputElement | null>;
  presetMenuOpen: boolean;
  setPresetMenuOpen: Dispatch<SetStateAction<boolean>>;
  activePreset: PresetMenuKey;
  presetMenuKeys: PresetMenuKey[];
  getPresetDef: (key: PresetMenuKey) => PresetDef;
  applyVisualPreset: (key: PresetMenuKey) => void;
  exportSettingsJson: () => void;
  importSettingsJson: (e: ChangeEvent<HTMLInputElement>) => void;
  tip: (en: string, ja: string) => string;
};

export function AppHeaderBar({
  visible,
  uiLang,
  presetControlRef,
  settingsImportRef,
  presetMenuOpen,
  setPresetMenuOpen,
  activePreset,
  presetMenuKeys,
  getPresetDef,
  applyVisualPreset,
  exportSettingsJson,
  importSettingsJson,
  tip,
}: AppHeaderBarProps) {
  if (!visible) return null;

  return (
    <header className="app-header" onClick={e => e.stopPropagation()}>
      <h1 className="app-logo">VIDI STUDIO</h1>
      <div className="header-preset-wrap" onClick={e => e.stopPropagation()} ref={presetControlRef}>
        <div className="header-preset-group">
          <button
            type="button"
            className={`header-preset-btn${presetMenuOpen ? ' open' : ''}`}
            title={tip('Project preset', 'プロジェクトプリセット')}
            onClick={() => setPresetMenuOpen(v => !v)}
          >
            <span className="header-preset-label">Preset</span>
            <span className="header-preset-value">{uiLang === 'ja' ? getPresetDef(activePreset).labelJa : getPresetDef(activePreset).label}</span>
            <span className="header-preset-caret">▼</span>
          </button>
          {presetMenuOpen && (
            <div className="header-preset-menu">
              {presetMenuKeys.map((key) => {
                const preset = getPresetDef(key);
                const label = uiLang === 'ja' ? preset.labelJa : preset.label;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`header-preset-item${activePreset === key ? ' active' : ''}`}
                    onClick={() => applyVisualPreset(key)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
          <div className="header-preset-actions">
            <button
              className="header-action-btn"
              type="button"
              title={tip('Export settings file', '設定ファイルをエクスポート')}
              aria-label={tip('Export settings file', '設定ファイルをエクスポート')}
              onClick={exportSettingsJson}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 4v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M8 10l4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 19h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <button
              className="header-action-btn"
              type="button"
              title={tip('Import settings file', '設定ファイルをインポート')}
              aria-label={tip('Import settings file', '設定ファイルをインポート')}
              onClick={() => settingsImportRef.current?.click()}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 20V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M16 14l-4-4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 5h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
        <input
          ref={settingsImportRef}
          type="file"
          hidden
          accept=".json,application/json"
          onChange={importSettingsJson}
        />
      </div>
    </header>
  );
}
