import { useCallback, useEffect, useRef, useState } from 'react';
import type { ColorSetOption } from '../hooks/useColorSetManager';
import { AdvancedColorEditor } from './AdvancedColorEditor';
import { AnchoredColorPopup } from './AnchoredColorPopup';
import { ColorPalette } from './ColorPalette';

type ColorSetControlProps = {
  uiLang: 'ja' | 'en';
  open: boolean;
  enabled: boolean;
  colors: number[];
  activeColorSetKey: string;
  activeColorSetLabel: string;
  colorSetOptions: ColorSetOption[];
  palette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  toHexColor: (color: number) => string;
  onSelectColorSet: (key: string) => void;
  onColorChange: (slot: number, color: number) => void;
  onColorSetChange: (key: string, colors: number[]) => void;
  onAddColorSet: (name: string) => void;
  onDeleteCustomColorSet: (key: string) => void;
  onOpenChange: (open: boolean) => void;
  onMenuOpen: () => void;
};

export function ColorSetControl({
  uiLang,
  open,
  enabled,
  colors,
  activeColorSetKey,
  activeColorSetLabel,
  colorSetOptions,
  palette,
  customColorSlots,
  saveCustomColor,
  toHexColor,
  onSelectColorSet,
  onColorChange,
  onColorSetChange,
  onAddColorSet,
  onDeleteCustomColorSet,
  onOpenChange,
  onMenuOpen,
}: ColorSetControlProps) {
  const tip = (en: string, ja: string) => uiLang === 'ja' ? ja : en;
  const controlRef = useRef<HTMLDivElement>(null);
  const [activeSlot, setActiveSlot] = useState<number | null>(null);
  const [customColorAdvancedOpen, setCustomColorAdvancedOpen] = useState(false);
  const [editingColorSetKey, setEditingColorSetKey] = useState<string | null>(null);
  const [addingColorSet, setAddingColorSet] = useState(false);
  const [newColorSetName, setNewColorSetName] = useState('');

  const close = useCallback(() => {
    onOpenChange(false);
    setActiveSlot(null);
    setCustomColorAdvancedOpen(false);
    setEditingColorSetKey(null);
    setAddingColorSet(false);
    setNewColorSetName('');
  }, [onOpenChange]);

  const selectColorSet = (key: string) => {
    onSelectColorSet(key);
    setActiveSlot(null);
    setCustomColorAdvancedOpen(false);
    setAddingColorSet(false);
    setNewColorSetName('');
    setEditingColorSetKey(null);
    onOpenChange(false);
  };

  const submitNewColorSet = () => {
    const name = newColorSetName.trim();
    if (!name) return;
    onAddColorSet(name);
    setAddingColorSet(false);
    setNewColorSetName('');
  };

  const deleteColorSet = (key: string) => {
    onDeleteCustomColorSet(key);
    if (editingColorSetKey !== key) return;
    setActiveSlot(null);
    setCustomColorAdvancedOpen(false);
    setEditingColorSetKey(null);
  };

  const applyColorChange = (color: number) => {
    if (activeSlot === null || editingColorSetKey === null) return;
    const editingOption = colorSetOptions.find(option => option.key === editingColorSetKey);
    const editingColors = editingOption?.colors ?? colors;
    const nextColors = editingColors.map((current, index) => index === activeSlot ? color : current);
    if (enabled && activeColorSetKey === editingColorSetKey) onColorChange(activeSlot, color);
    onColorSetChange(editingColorSetKey, nextColors);
    setActiveSlot(null);
    setCustomColorAdvancedOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (target && (controlRef.current?.contains(target) || target.closest('.color-set-popup'))) return;
      close();
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [close, open]);

  return (
    <div className="header-color-set-control" ref={controlRef}>
      <button
        type="button"
        className={`header-action-btn header-color-set-btn${enabled ? ' active' : ''}`}
        title={tip('Track Color Set', 'トラックカラーセット')}
        aria-label={tip('Track Color Set', 'トラックカラーセット')}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-pressed={enabled}
        onClick={() => {
          const nextOpen = !open;
          if (nextOpen) {
            onMenuOpen();
          }
          onOpenChange(nextOpen);
          setActiveSlot(null);
          setCustomColorAdvancedOpen(false);
          if (!nextOpen) {
            setAddingColorSet(false);
            setNewColorSetName('');
          }
        }}
        >
        <span className="header-color-set-bars" aria-hidden="true">
          {colors.slice(0, 4).map((color, index) => (
            <span key={index} style={{ background: toHexColor(color) }} />
          ))}
        </span>
        <span className="header-color-set-value">{activeColorSetLabel}</span>
        <span className="header-preset-caret">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <AnchoredColorPopup anchorRef={controlRef} className="color-popup color-set-popup" placement="below">
          <div className="color-set-heading">
            <span>Track Color Set</span>
          </div>
          <div className="color-set-menu">
            <div className="color-set-menu-label">Built-in</div>
            {colorSetOptions.filter(option => !option.key.startsWith('saved-color-set:')).map(option => (
              <div
                key={option.key}
                className={`color-set-menu-item${enabled && activeColorSetKey === option.key ? ' active' : ''}`}
              >
                <button
                  type="button"
                  className="color-set-menu-select"
                  onClick={() => selectColorSet(option.key)}
                  aria-pressed={enabled && activeColorSetKey === option.key}
                >
                  <span className="color-set-menu-preview" aria-hidden="true">
                    {option.colors.map((color, index) => <span key={index} style={{ background: toHexColor(color) }} />)}
                  </span>
                  <span className="color-set-menu-name">{option.label}</span>
                </button>
              </div>
            ))}
            {colorSetOptions.some(option => option.key.startsWith('saved-color-set:')) && (
              <>
                <div className="color-set-menu-label">Custom</div>
                {colorSetOptions.filter(option => option.key.startsWith('saved-color-set:')).map(option => (
                  <div
                    key={option.key}
                    className={`color-set-menu-item color-set-custom-item${enabled && activeColorSetKey === option.key ? ' active' : ''}`}
                  >
                    <div className="color-set-custom-header">
                      <button type="button" className="color-set-menu-select" onClick={() => selectColorSet(option.key)} aria-pressed={enabled && activeColorSetKey === option.key}>
                        <span className="color-set-menu-preview" aria-hidden="true">
                          {option.colors.map((color, index) => <span key={index} style={{ background: toHexColor(color) }} />)}
                        </span>
                        <span className="color-set-menu-name">{option.label}</span>
                      </button>
                      <button
                        type="button"
                        className="color-set-menu-delete"
                        onClick={() => deleteColorSet(option.key)}
                        aria-label={tip(`Delete ${option.label}`, 'カスタムカラーセットを削除')}
                        title={tip('Delete', '削除')}
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                          <path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </button>
                    </div>
                    <div className="color-set-swatches">
                      {option.colors.map((color, slot) => (
                        <button
                          key={slot}
                          type="button"
                          className={`color-set-swatch${editingColorSetKey === option.key && activeSlot === slot ? ' active' : ''}`}
                          style={{ background: toHexColor(color) }}
                          onClick={() => {
                            setEditingColorSetKey(option.key);
                            setActiveSlot(slot);
                            setCustomColorAdvancedOpen(false);
                          }}
                          aria-label={tip(`Edit ${option.label} color ${slot + 1}`, `${option.label}の色${slot + 1}を編集`)}
                          title={tip(`Color ${slot + 1}: ${toHexColor(color)}`, `色${slot + 1}: ${toHexColor(color)}`)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
          {activeSlot !== null && (
        <ColorPalette
              tip={tip}
              palette={palette}
              currentColor={colorSetOptions.find(option => option.key === editingColorSetKey)?.colors[activeSlot] ?? colors[activeSlot]}
              customColorSlots={customColorSlots}
              toHexColor={toHexColor}
              onSelectColor={applyColorChange}
              saveCustomColor={saveCustomColor}
              customColorAdvancedOpen={customColorAdvancedOpen}
              setCustomColorAdvancedOpen={setCustomColorAdvancedOpen}
              renderAdvancedColorEditor={(currentColor, onChange, colorLabel, valueLabel, onClose) => (
                <AdvancedColorEditor
                  tip={tip}
                  currentColor={currentColor}
                  onChange={onChange}
                  onClose={onClose}
                  colorLabel={colorLabel}
                  valueLabel={valueLabel}
                />
              )}
              colorLabel={`Track color set color ${activeSlot + 1}`}
            />
          )}
          {activeSlot === null && (addingColorSet ? (
            <div className="color-set-add-row">
              <input
                type="text"
                className="color-set-add-input"
                value={newColorSetName}
                autoFocus
                placeholder="Track color set name"
                aria-label={tip('New track color set name', '新しいトラックカラーセット名')}
                onChange={event => setNewColorSetName(event.currentTarget.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    submitNewColorSet();
                  } else if (event.key === 'Escape') {
                    setAddingColorSet(false);
                    setNewColorSetName('');
                  }
                }}
              />
              <button
                type="button"
                className="color-set-add-confirm"
                aria-label={tip('Create custom track color set', 'カスタムトラックカラーセットを作成')}
                title={tip('Create', '作成')}
                onClick={submitNewColorSet}
              >✓</button>
              <button
                type="button"
                className="color-set-add-cancel"
                aria-label={tip('Cancel', 'キャンセル')}
                title={tip('Cancel', 'キャンセル')}
                onClick={() => {
                  setAddingColorSet(false);
                  setNewColorSetName('');
                }}
              >×</button>
            </div>
          ) : (
            <button
              type="button"
              className="color-set-custom-btn color-set-add-btn"
              aria-label={tip('Add custom track color set', 'カスタムトラックカラーセットを追加')}
              title={tip('Add custom track color set', 'カスタムトラックカラーセットを追加')}
              onClick={() => setAddingColorSet(true)}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          ))}
        </AnchoredColorPopup>
      )}
    </div>
  );
}
