import { useRef, useState } from 'react';
import { clamp } from '../utils/number';
import { safeReleasePointerCapture, safeSetPointerCapture } from '../utils/pointer';

type AdvancedColorEditorProps = {
  tip: (en: string, ja: string) => string;
  currentColor: number;
  onChange: (next: number) => void;
  onClose?: () => void;
  colorLabel: string;
  valueLabel: string;
};

type RgbColor = { r: number; g: number; b: number };
type HsvColor = { h: number; s: number; v: number };

const toHexValue = (color: number) => color.toString(16).padStart(6, '0').slice(-6).toUpperCase();

const parseHexColor = (value: string) => {
  const normalized = value.trim().replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(normalized) ? Number.parseInt(normalized, 16) : null;
};

const colorToRgb = (color: number): RgbColor => ({
  r: (color >> 16) & 0xff,
  g: (color >> 8) & 0xff,
  b: color & 0xff,
});

const rgbToColor = ({ r, g, b }: RgbColor) => (r << 16) | (g << 8) | b;

const rgbToHsv = ({ r, g, b }: RgbColor): HsvColor => {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let h = 0;

  if (delta > 0) {
    if (max === red) h = 60 * (((green - blue) / delta) % 6);
    else if (max === green) h = 60 * ((blue - red) / delta + 2);
    else h = 60 * ((red - green) / delta + 4);
  }

  return {
    h: h < 0 ? h + 360 : h,
    s: max === 0 ? 0 : delta / max,
    v: max,
  };
};

const hsvToRgb = ({ h, s, v }: HsvColor): RgbColor => {
  const hue = ((h % 360) + 360) % 360;
  const sector = hue / 60;
  const chroma = v * s;
  const x = chroma * (1 - Math.abs((sector % 2) - 1));
  const match = v - chroma;
  let red = 0;
  let green = 0;
  let blue = 0;

  if (sector < 1) [red, green, blue] = [chroma, x, 0];
  else if (sector < 2) [red, green, blue] = [x, chroma, 0];
  else if (sector < 3) [red, green, blue] = [0, chroma, x];
  else if (sector < 4) [red, green, blue] = [0, x, chroma];
  else if (sector < 5) [red, green, blue] = [x, 0, chroma];
  else [red, green, blue] = [chroma, 0, x];

  return {
    r: Math.round((red + match) * 255),
    g: Math.round((green + match) * 255),
    b: Math.round((blue + match) * 255),
  };
};

export function AdvancedColorEditor({
  tip,
  currentColor,
  onChange,
  onClose,
  colorLabel,
  valueLabel,
}: AdvancedColorEditorProps) {
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const isDraggingSvRef = useRef(false);
  const isDraggingHueRef = useRef(false);
  const [editorState, setEditorState] = useState(() => ({
    sourceColor: currentColor,
    draftColor: currentColor,
    hexValue: toHexValue(currentColor),
    hsv: rgbToHsv(colorToRgb(currentColor)),
  }));
  if (!Object.is(editorState.sourceColor, currentColor)) {
    setEditorState({
      sourceColor: currentColor,
      draftColor: currentColor,
      hexValue: toHexValue(currentColor),
      hsv: rgbToHsv(colorToRgb(currentColor)),
    });
  }
  const { draftColor, hexValue, hsv } = editorState;
  const rgb = colorToRgb(draftColor);

  const applyHsv = (next: HsvColor) => {
    const normalized = {
      h: clamp(Number.isFinite(next.h) ? next.h : hsv.h, 0, 360),
      s: clamp(Number.isFinite(next.s) ? next.s : hsv.s, 0, 1),
      v: clamp(Number.isFinite(next.v) ? next.v : hsv.v, 0, 1),
    };
    const color = rgbToColor(hsvToRgb(normalized));
    setEditorState({
      sourceColor: currentColor,
      draftColor: color,
      hsv: normalized,
      hexValue: toHexValue(color),
    });
  };

  const applyRgb = (next: RgbColor) => {
    if (!Number.isFinite(next.r) || !Number.isFinite(next.g) || !Number.isFinite(next.b)) return;
    const normalized = {
      r: clamp(Math.round(next.r), 0, 255),
      g: clamp(Math.round(next.g), 0, 255),
      b: clamp(Math.round(next.b), 0, 255),
    };
    const color = rgbToColor(normalized);
    setEditorState({
      sourceColor: currentColor,
      draftColor: color,
      hsv: rgbToHsv(normalized),
      hexValue: toHexValue(color),
    });
  };

  const updateSaturationValue = (clientX: number, clientY: number) => {
    const rect = svRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    applyHsv({
      h: hsv.h,
      s: clamp((clientX - rect.left) / rect.width, 0, 1),
      v: 1 - clamp((clientY - rect.top) / rect.height, 0, 1),
    });
  };

  const updateHue = (clientY: number) => {
    const rect = hueRef.current?.getBoundingClientRect();
    if (!rect || rect.height <= 0) return;
    applyHsv({
      ...hsv,
      h: clamp(((clientY - rect.top) / rect.height) * 360, 0, 360),
    });
  };

  const commitHexValue = (value: string) => {
    const color = parseHexColor(value);
    if (color === null) {
      setEditorState(prev => ({ ...prev, hexValue: toHexValue(prev.draftColor) }));
      return;
    }
    setEditorState({
      sourceColor: currentColor,
      draftColor: color,
      hexValue: toHexValue(color),
      hsv: rgbToHsv(colorToRgb(color)),
    });
  };

  const handleCancel = () => {
    setEditorState({
      sourceColor: currentColor,
      draftColor: currentColor,
      hexValue: toHexValue(currentColor),
      hsv: rgbToHsv(colorToRgb(currentColor)),
    });
    onClose?.();
  };

  const handleConfirm = () => {
    onChange(draftColor);
    onClose?.();
  };

  const handleHueKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const direction = event.key === 'ArrowUp' || event.key === 'ArrowRight' ? 1 : -1;
    applyHsv({ ...hsv, h: hsv.h + direction * 5 });
  };

  return (
    <div className="color-popup-advanced">
      <div className="color-editor-layout">
        <div className="color-editor-picker">
          <div
            ref={svRef}
            className="color-editor-sv"
            style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }}
            role="slider"
            aria-label={tip(`${colorLabel} saturation and brightness`, '彩度と明るさ')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(hsv.s * 100)}
            tabIndex={0}
            onPointerDown={event => {
              isDraggingSvRef.current = true;
              safeSetPointerCapture(event.currentTarget, event.pointerId);
              updateSaturationValue(event.clientX, event.clientY);
            }}
            onPointerMove={event => {
              if (isDraggingSvRef.current || event.buttons > 0) {
                updateSaturationValue(event.clientX, event.clientY);
              }
            }}
            onPointerUp={event => {
              isDraggingSvRef.current = false;
              safeReleasePointerCapture(event.currentTarget, event.pointerId);
            }}
            onPointerCancel={event => {
              isDraggingSvRef.current = false;
              safeReleasePointerCapture(event.currentTarget, event.pointerId);
            }}
            onLostPointerCapture={() => {
              isDraggingSvRef.current = false;
            }}
          >
            <span
              className="color-editor-sv-thumb"
              style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
            />
          </div>
          <div
            ref={hueRef}
            className="color-editor-hue"
            role="slider"
            aria-label={tip(`${colorLabel} hue`, '色相')}
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={Math.round(hsv.h)}
            tabIndex={0}
            onKeyDown={handleHueKeyDown}
            onPointerDown={event => {
              isDraggingHueRef.current = true;
              safeSetPointerCapture(event.currentTarget, event.pointerId);
              updateHue(event.clientY);
            }}
            onPointerMove={event => {
              if (isDraggingHueRef.current || event.buttons > 0) {
                updateHue(event.clientY);
              }
            }}
            onPointerUp={event => {
              isDraggingHueRef.current = false;
              safeReleasePointerCapture(event.currentTarget, event.pointerId);
            }}
            onPointerCancel={event => {
              isDraggingHueRef.current = false;
              safeReleasePointerCapture(event.currentTarget, event.pointerId);
            }}
            onLostPointerCapture={() => {
              isDraggingHueRef.current = false;
            }}
          >
            <span className="color-editor-hue-thumb" style={{ top: `${(hsv.h / 360) * 100}%` }} />
          </div>
        </div>
        <div className="color-editor-values">
          <label className="color-editor-hex">
            <span>{valueLabel}</span>
            <input
              type="text"
              inputMode="text"
              spellCheck={false}
              maxLength={7}
              value={`#${hexValue}`}
              onChange={event => {
                const next = event.currentTarget.value.replace(/[^#0-9a-f]/gi, '').slice(0, 7).toUpperCase();
                setEditorState(prev => ({ ...prev, hexValue: next.replace(/^#/, '') }));
                if (next.replace(/^#/, '').length === 6) commitHexValue(next);
              }}
              onBlur={event => commitHexValue(event.currentTarget.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  commitHexValue(event.currentTarget.value);
                }
              }}
              aria-label={tip(valueLabel, '16進数カラーコード')}
            />
          </label>
          {(['r', 'g', 'b'] as const).map(channel => (
            <label className="color-editor-number" key={channel}>
              <span>{channel.toUpperCase()}</span>
              <input
                type="number"
                min={0}
                max={255}
                value={rgb[channel]}
                onChange={event => applyRgb({ ...rgb, [channel]: Number(event.currentTarget.value) })}
                aria-label={tip(`${colorLabel} ${channel.toUpperCase()}`, `${channel.toUpperCase()}値`)}
              />
            </label>
          ))}
        </div>
      </div>
      <div className="color-editor-actions">
        <button type="button" className="color-editor-action color-editor-action--confirm" onClick={handleConfirm}>OK</button>
        <button type="button" className="color-editor-action color-editor-action--cancel" onClick={handleCancel}>キャンセル</button>
      </div>
    </div>
  );
}
