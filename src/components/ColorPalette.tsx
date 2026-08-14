import { useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';

type ColorPaletteProps = {
  tip: (en: string, ja: string) => string;
  palette: number[];
  currentColor: number;
  customColorSlots: Array<number | null>;
  toHexColor: (color: number) => string;
  onSelectColor: (color: number) => void;
  saveCustomColor: (slot: number, color: number | null) => void;
  customColorAdvancedOpen: boolean;
  setCustomColorAdvancedOpen: Dispatch<SetStateAction<boolean>>;
  renderAdvancedColorEditor: (
    currentColor: number,
    onChange: (next: number) => void,
    colorLabel: string,
    valueLabel: string,
    onClose?: () => void,
  ) => ReactNode;
  colorLabel: string;
};

export function ColorPalette({
  tip,
  palette,
  currentColor,
  customColorSlots,
  toHexColor,
  onSelectColor,
  saveCustomColor,
  customColorAdvancedOpen,
  setCustomColorAdvancedOpen,
  renderAdvancedColorEditor,
  colorLabel,
}: ColorPaletteProps) {
  const [customColorSlot, setCustomColorSlot] = useState<number | null>(null);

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
              aria-label={color === null
                ? tip(`Add custom ${colorLabel}`, 'カスタムカラーを追加')
                : tip(`Apply saved ${colorLabel}`, '保存したカラーを適用')}
              title={color === null
                ? tip(`Add custom ${colorLabel}`, 'カスタムカラーを追加')
                : tip(`Apply saved ${colorLabel}`, '保存したカラーを適用')}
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
                  if (customColorSlot === slot) closeCustomColor();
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
      {customColorAdvancedOpen && customColorSlot !== null && (
        renderAdvancedColorEditor(
          customColorSlots[customColorSlot] ?? currentColor,
          color => {
            saveCustomColor(customColorSlot, color);
            onSelectColor(color);
          },
          colorLabel,
          'Hex color',
          closeCustomColor,
        )
      )}
    </>
  );
}
