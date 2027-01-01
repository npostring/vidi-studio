import { Fragment, memo, useState } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { PresetDef, PresetMenuKey } from '../app/presets';
import type { ColorSetOption } from '../hooks/useColorSetManager';
import { ColorSetControl } from './ColorSetControl';

type AppHeaderBarProps = {
  visible: boolean;
  uiLang: 'ja' | 'en';
  appVersion: string;
  presetControlRef: RefObject<HTMLDivElement | null>;
  presetMenuOpen: boolean;
  setPresetMenuOpen: Dispatch<SetStateAction<boolean>>;
  activePreset: PresetMenuKey;
  presetMenuKeys: PresetMenuKey[];
  getPresetDef: (key: PresetMenuKey) => PresetDef;
  applyVisualPreset: (key: PresetMenuKey) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (key: string) => void;
  colorSetEnabled: boolean;
  activeColorSetKey: string;
  activeColorSetLabel: string;
  customTrackColors: number[];
  colorSetOptions: ColorSetOption[];
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  toHexColor: (color: number) => string;
  onSelectColorSet: (key: string) => void;
  onCustomTrackColorChange: (slot: number, color: number) => void;
  onColorSetChange: (key: string, colors: number[]) => void;
  onAddColorSet: (name: string) => void;
  onDeleteCustomColorSet: (key: string) => void;
};

export const AppHeaderBar = memo(function AppHeaderBar({
  visible,
  uiLang,
  appVersion,
  presetControlRef,
  presetMenuOpen,
  setPresetMenuOpen,
  activePreset,
  presetMenuKeys,
  getPresetDef,
  applyVisualPreset,
  onSaveCustomPreset,
  onDeleteCustomPreset,
  colorSetEnabled,
  activeColorSetKey,
  activeColorSetLabel,
  customTrackColors,
  colorSetOptions,
  colorPickerPalette,
  customColorSlots,
  saveCustomColor,
  toHexColor,
  onSelectColorSet,
  onCustomTrackColorChange,
  onColorSetChange,
  onAddColorSet,
  onDeleteCustomColorSet,
}: AppHeaderBarProps) {
  const [colorSetMenuOpen, setColorSetMenuOpen] = useState(false);
  const [addingPreset, setAddingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const tip = (en: string, ja: string) => uiLang === 'ja' ? ja : en;
  const defaultPresetKeys = presetMenuKeys.filter(key => !key.startsWith('saved:'));
  const customPresetKeys = presetMenuKeys.filter(key => key.startsWith('saved:'));
  const activeColorSet = colorSetOptions.find(option => option.key === activeColorSetKey);

  const submitNewPreset = () => {
    const name = newPresetName.trim();
    if (!name) return;
    onSaveCustomPreset(name);
    setAddingPreset(false);
    setNewPresetName('');
  };

  if (!visible) return null;

  return (
    <header className="app-header" onClick={e => e.stopPropagation()}>
      <div className="app-brand">
        <h1 className="app-logo">
          <span>VIDI STUDIO</span>
          <span className="app-version">v{appVersion}</span>
        </h1>
        <a
          className="header-github-link"
          href="https://github.com/npostring/vidi-studio"
          target="_blank"
          rel="noreferrer"
          aria-label={tip('Open GitHub repository', 'GitHubリポジトリを開く')}
          title={tip('GitHub Repository', 'GitHubリポジトリ')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 1.5C6.2 1.5 1.5 6.2 1.5 12c0 4.64 3.01 8.58 7.18 9.97.53.1.72-.23.72-.51 0-.25-.01-1.08-.01-1.96-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.53-1.17-1.53-.95-.65.07-.64.07-.64 1.06.07 1.61 1.09 1.61 1.09.94 1.61 2.46 1.14 3.06.87.09-.68.37-1.14.67-1.41-2.33-.26-4.78-1.17-4.78-5.19 0-1.15.41-2.08 1.08-2.82-.11-.26-.47-1.33.1-2.78 0 0 .88-.28 2.89 1.08a10.1 10.1 0 0 1 5.26 0c2-1.36 2.89-1.08 2.89-1.08.57 1.45.21 2.52.1 2.78.67.74 1.08 1.67 1.08 2.82 0 4.03-2.46 4.92-4.8 5.18.38.33.71.97.71 1.96 0 1.41-.01 2.55-.01 2.9 0 .28.19.61.73.51A10.51 10.51 0 0 0 22.5 12C22.5 6.2 17.8 1.5 12 1.5Z" />
          </svg>
        </a>
      </div>
      <div className="header-preset-wrap" onClick={e => e.stopPropagation()} ref={presetControlRef}>
        <div className="header-preset-group">
          <button
            type="button"
            className={`header-preset-btn${presetMenuOpen ? ' open' : ''}`}
            title={tip('Project preset', 'プロジェクトプリセット')}
            aria-label={tip('Project preset', 'プロジェクトプリセット')}
            aria-haspopup="menu"
            aria-expanded={presetMenuOpen}
            onClick={() => {
              const nextOpen = !presetMenuOpen;
              if (nextOpen) setColorSetMenuOpen(false);
              setPresetMenuOpen(nextOpen);
              if (!nextOpen) {
                setAddingPreset(false);
                setNewPresetName('');
              }
            }}
          >
            <svg className="header-control-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m12 3 8 4-8 4-8-4 8-4Zm-8 9 8 4 8-4m-16 4 8 4 8-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="header-preset-value">{uiLang === 'ja' ? getPresetDef(activePreset).labelJa : getPresetDef(activePreset).label}</span>
            <span className="header-preset-caret">{presetMenuOpen ? '▲' : '▼'}</span>
          </button>
          {presetMenuOpen && (
            <div className="header-preset-menu">
              <div className="header-preset-heading">
                <span>Preset</span>
              </div>
              <div className="header-preset-items">
                {presetMenuKeys.map((key) => {
                  const preset = getPresetDef(key);
                  const label = uiLang === 'ja' ? preset.labelJa : preset.label;
                  const category = key === defaultPresetKeys[0]
                    ? <div className="header-preset-menu-label">Built-in</div>
                    : key === customPresetKeys[0]
                      ? <div className="header-preset-menu-label">Custom</div>
                      : null;
                  const item = (
                    <button
                      key={key}
                      type="button"
                      className={`header-preset-item${activePreset === key ? ' active' : ''}`}
                      onClick={() => {
                        setAddingPreset(false);
                        setNewPresetName('');
                        applyVisualPreset(key);
                      }}
                    >
                      {label}
                    </button>
                  );
                  if (!key.startsWith('saved:')) return <Fragment key={key}>{category}{item}</Fragment>;
                  return (
                    <Fragment key={key}>
                      {category}
                      <div className="header-preset-item-row">
                        {item}
                        <button
                          type="button"
                          className="header-preset-delete"
                          aria-label={tip(`Delete ${label}`, 'カスタムプリセットを削除')}
                          title={tip('Delete', '削除')}
                          onClick={event => {
                            event.stopPropagation();
                            onDeleteCustomPreset(key);
                          }}
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>
                    </Fragment>
                  );
                })}
              </div>
              {addingPreset ? (
                <div className="header-preset-add-row">
                  <input
                    type="text"
                    className="header-preset-add-input"
                    value={newPresetName}
                    autoFocus
                    placeholder="Preset name"
                    aria-label={tip('New preset name', '新しいプリセット名')}
                    onChange={event => setNewPresetName(event.currentTarget.value)}
                    onKeyDown={event => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        submitNewPreset();
                      } else if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        setAddingPreset(false);
                        setNewPresetName('');
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="header-preset-add-confirm"
                    aria-label={tip('Create custom preset', 'カスタムプリセットを作成')}
                    title={tip('Create', '作成')}
                    onClick={submitNewPreset}
                  >✓</button>
                  <button
                    type="button"
                    className="header-preset-add-cancel"
                    aria-label={tip('Cancel', 'キャンセル')}
                    title={tip('Cancel', 'キャンセル')}
                    onClick={() => {
                      setAddingPreset(false);
                      setNewPresetName('');
                    }}
                  >×</button>
                </div>
              ) : (
                <button
                  type="button"
                  className="header-preset-add color-set-custom-btn"
                  aria-label={tip('Add custom preset', 'カスタムプリセットを追加')}
                  title={tip('Add custom preset', 'カスタムプリセットを追加')}
                  onClick={() => setAddingPreset(true)}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>
          )}
          <div className="header-preset-actions">
            <ColorSetControl
              uiLang={uiLang}
              open={colorSetMenuOpen}
              enabled={colorSetEnabled}
              colors={activeColorSet?.colors ?? customTrackColors}
              activeColorSetKey={activeColorSetKey}
              activeColorSetLabel={activeColorSetLabel}
              colorSetOptions={colorSetOptions}
              palette={colorPickerPalette}
              customColorSlots={customColorSlots}
              saveCustomColor={saveCustomColor}
              toHexColor={toHexColor}
              onSelectColorSet={onSelectColorSet}
              onColorChange={onCustomTrackColorChange}
              onColorSetChange={onColorSetChange}
              onAddColorSet={onAddColorSet}
              onDeleteCustomColorSet={onDeleteCustomColorSet}
              onOpenChange={setColorSetMenuOpen}
              onMenuOpen={() => setPresetMenuOpen(false)}
            />
          </div>
        </div>
      </div>
    </header>
  );
});
