import { useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';

type ColorPaletteProps = {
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
              aria-label={color === null ? `Add custom ${colorLabel}` : `Apply saved ${colorLabel}`}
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
                aria-label={`Clear saved ${colorLabel}`}
                title={`Clear saved ${colorLabel}`}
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
