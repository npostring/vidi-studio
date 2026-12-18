import { useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { toHexColor } from '../app/formatters';
import { AdvancedColorEditor } from './AdvancedColorEditor';

type ColorPaletteProps = {
  tip: (en: string, ja: string) => string;
  palette: number[];
  currentColor: number;
  customColorSlots: Array<number | null>;
  onSelectColor: (color: number) => void;
  saveCustomColor: (slot: number, color: number | null) => void;
  customColorAdvancedOpen: boolean;
  setCustomColorAdvancedOpen: Dispatch<SetStateAction<boolean>>;
  colorLabel: string;
};

export function ColorPalette({
  tip,
  palette,
  currentColor,
  customColorSlots,
  onSelectColor,
  saveCustomColor,
  customColorAdvancedOpen,
  setCustomColorAdvancedOpen,
  colorLabel,
}: ColorPaletteProps) {
  const [customColorSlot, setCustomColorSlot] = useState<number | null>(null);
  const resolvedSlot = customColorAdvancedOpen ? (customColorSlot ?? 0) : null;

  const openCustomColor = (slot: number) => {
    setCustomColorSlot(slot);
    setCustomColorAdvancedOpen(true);
  };

  const closeCustomColor = () => {
    setCustomColorAdvancedOpen(false);
    setCustomColorSlot(null);
  };

  return (
    <>
      <div className="color-popup-palette">
        {palette.map(color => (
          <button
            key={color}
            type="button"
            className={`color-swatch${currentColor === color ? ' active' : ''}`}
            style={{ background: toHexColor(color) }}
            aria-label={tip(`Select color ${toHexColor(color)}`, `色 ${toHexColor(color)}を選択`)}
            title={tip(`Select color ${toHexColor(color)}`, `色 ${toHexColor(color)}を選択`)}
            onClick={() => {
              closeCustomColor();
              onSelectColor(color);
            }}
          />
        ))}
      </div>
      <div className="color-popup-custom-palette">
        {customColorSlots.map((color, slot) => (
          <div key={slot} className="color-custom-swatch-wrap">
            <button
              type="button"
              className={`color-custom-swatch${color === null ? ' empty' : ''}${color !== null && currentColor === color ? ' active' : ''}`}
              style={color === null ? undefined : { background: toHexColor(color) }}
              onClick={() => {
                if (color === null) {
                  openCustomColor(slot);
                  return;
                }
                closeCustomColor();
                onSelectColor(color);
              }}
              onDoubleClick={() => {
                if (color !== null) openCustomColor(slot);
              }}
              aria-label={color === null
                ? tip(`Add custom ${colorLabel}`, 'カスタムカラーを追加')
                : tip(`Apply saved ${colorLabel} (double-click to edit)`, '保存したカラーを適用（ダブルクリックで編集）')}
              title={color === null
                ? tip(`Add custom ${colorLabel}`, 'カスタムカラーを追加')
                : tip('Click to apply, double-click to edit', 'クリックで適用、ダブルクリックで再編集')}
            >
              {color === null && <span aria-hidden="true">+</span>}
            </button>
            {color !== null && (
              <button
                type="button"
                className="color-custom-swatch-clear"
                onClick={event => {
                  event.stopPropagation();
                  saveCustomColor(slot, null);
                  if (resolvedSlot === slot) closeCustomColor();
                }}
                aria-label={tip(`Clear saved ${colorLabel}`, '保存したカラーを削除')}
                title={tip(`Clear saved ${colorLabel}`, '保存したカラーを削除')}
              >
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
        ))}
      </div>
      {customColorAdvancedOpen && resolvedSlot !== null && (
        <AdvancedColorEditor
          tip={tip}
          currentColor={customColorSlots[resolvedSlot] ?? currentColor}
          onChange={color => {
            saveCustomColor(resolvedSlot, color);
            onSelectColor(color);
          }}
          onClose={closeCustomColor}
          colorLabel={colorLabel}
          valueLabel={tip('Hex color', '16進カラー')}
        />
      )}
    </>
  );
}
