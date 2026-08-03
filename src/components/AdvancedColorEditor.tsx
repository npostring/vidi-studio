import { useEffect, useState } from 'react';

type AdvancedColorEditorProps = {
  currentColor: number;
  onChange: (next: number) => void;
  colorLabel: string;
  valueLabel: string;
};

const toHexValue = (color: number) =>
  color.toString(16).padStart(6, '0').slice(-6).toUpperCase();

const parseHexColor = (value: string) => {
  const normalized = value.trim().replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(normalized)
    ? Number.parseInt(normalized, 16)
    : null;
};

export function AdvancedColorEditor({
  currentColor,
  onChange,
  colorLabel,
  valueLabel,
}: AdvancedColorEditorProps) {
  const [hexValue, setHexValue] = useState(() => toHexValue(currentColor));

  useEffect(() => {
    setHexValue(toHexValue(currentColor));
  }, [currentColor]);

  const commitHexValue = (value: string) => {
    const color = parseHexColor(value);
    if (color === null) {
      setHexValue(toHexValue(currentColor));
      return;
    }
    const normalized = toHexValue(color);
    setHexValue(normalized);
    if (color === currentColor) return;
    onChange(color);
  };

  return (
    <div className="color-popup-advanced">
      <div className="color-popup-color-row">
        <input
          className="color-popup-color-input"
          type="color"
          value={`#${toHexValue(currentColor)}`}
          onChange={(e) => {
            const next = e.currentTarget.value.slice(1).toUpperCase();
            setHexValue(next);
            onChange(Number.parseInt(next, 16));
          }}
          aria-label={colorLabel}
        />
        <label className="color-popup-value">
          <span className="color-popup-value-label">{valueLabel}</span>
          <span className="color-popup-value-prefix">#</span>
          <input
            className="color-popup-value-input"
            type="text"
            inputMode="text"
            spellCheck={false}
            maxLength={6}
            value={hexValue}
            onChange={(e) => {
              const next = e.currentTarget.value
                .replace(/[^0-9a-f]/gi, '')
                .slice(0, 6)
                .toUpperCase();
              setHexValue(next);
              if (next.length === 6) onChange(Number.parseInt(next, 16));
            }}
            onBlur={(e) => commitHexValue(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitHexValue(e.currentTarget.value);
              }
            }}
            aria-label={valueLabel}
          />
        </label>
      </div>
    </div>
  );
}
