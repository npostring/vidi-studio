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
      <h1 className="app-logo">
        <span>VIDI STUDIO</span>
        <span className="app-version">v{appVersion}</span>
      </h1>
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
