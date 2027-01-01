import { useEffect, useRef, useState } from 'react';
import {
  colorToRgb,
  hsvToRgb,
  parseHexColor,
  rgbToColor,
  rgbToHsv,
  toHexValue,
  type HsvColor,
  type RgbColor,
} from '../utils/colorConvert';
import { clamp } from '../utils/number';
import { safeReleasePointerCapture, safeSetPointerCapture } from '../utils/pointer';
import { ColorEditorValueFields } from './color/ColorEditorValueFields';

type AdvancedColorEditorProps = {
  tip: (en: string, ja: string) => string;
  currentColor: number;
  onChange: (next: number) => void;
  onClose?: () => void;
  colorLabel: string;
  valueLabel: string;
};

const createEditorSnapshot = (color: number) => {
  const rgb = colorToRgb(color);
  return {
    draftColor: color,
    hexValue: toHexValue(color),
    hsv: rgbToHsv(rgb),
    rgbDraft: { r: String(rgb.r), g: String(rgb.g), b: String(rgb.b) },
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
  const svPointerIdRef = useRef<number | null>(null);
  const huePointerIdRef = useRef<number | null>(null);
  const [editorState, setEditorState] = useState(() => createEditorSnapshot(currentColor));

  useEffect(() => {
    setEditorState(createEditorSnapshot(currentColor));
  }, [currentColor]);

  const { draftColor, hexValue, hsv, rgbDraft } = editorState;
  const rgb = colorToRgb(draftColor);

  const applyHsv = (next: HsvColor) => {
    const normalized = {
      h: clamp(Number.isFinite(next.h) ? next.h : hsv.h, 0, 360),
      s: clamp(Number.isFinite(next.s) ? next.s : hsv.s, 0, 1),
      v: clamp(Number.isFinite(next.v) ? next.v : hsv.v, 0, 1),
    };
    const nextRgb = hsvToRgb(normalized);
    const color = rgbToColor(nextRgb);
    setEditorState({
      draftColor: color,
      hsv: normalized,
      hexValue: toHexValue(color),
      rgbDraft: { r: String(nextRgb.r), g: String(nextRgb.g), b: String(nextRgb.b) },
    });
  };

  const applyRgb = (next: RgbColor, customDraft?: { r: string; g: string; b: string }) => {
    const normalized = {
      r: clamp(Math.round(next.r), 0, 255),
      g: clamp(Math.round(next.g), 0, 255),
      b: clamp(Math.round(next.b), 0, 255),
    };
    const color = rgbToColor(normalized);
    setEditorState({
      draftColor: color,
      hsv: rgbToHsv(normalized),
      hexValue: toHexValue(color),
      rgbDraft: customDraft ?? {
        r: String(normalized.r),
        g: String(normalized.g),
        b: String(normalized.b),
      },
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
    applyHsv({ ...hsv, h: clamp(((clientY - rect.top) / rect.height) * 360, 0, 360) });
  };

  const commitHexValue = (value: string) => {
    const color = parseHexColor(value);
    if (color === null) {
      setEditorState(prev => ({ ...prev, hexValue: toHexValue(prev.draftColor) }));
      return;
    }
    setEditorState(createEditorSnapshot(color));
  };

  const handleHexInputChange = (rawText: string) => {
    const next = rawText.replace(/[^#0-9a-f]/gi, '').slice(0, 7).toUpperCase();
    const bare = next.replace(/^#/, '');
    setEditorState(prev => ({ ...prev, hexValue: bare }));
    if (bare.length === 6) commitHexValue(next);
  };

  const handleRgbChange = (channel: 'r' | 'g' | 'b', rawText: string) => {
    const cleaned = rawText.replace(/[^0-9]/g, '').slice(0, 3);
    const nextDraft = { ...rgbDraft, [channel]: cleaned };
    if (cleaned === '') {
      // Preserve an empty draft while clearing input instead of immediately coercing to 0 for smoother re-entry
      setEditorState(prev => ({ ...prev, rgbDraft: nextDraft }));
      return;
    }
    const parsed = clamp(Number.parseInt(cleaned, 10), 0, 255);
    applyRgb({ ...rgb, [channel]: parsed }, { ...nextDraft, [channel]: String(parsed) });
  };

  const commitRgbChannel = (channel: 'r' | 'g' | 'b') => {
    if (rgbDraft[channel] === '') {
      setEditorState(prev => ({
        ...prev,
        rgbDraft: { ...prev.rgbDraft, [channel]: String(colorToRgb(prev.draftColor)[channel]) },
      }));
    }
  };

  const handleCancel = () => {
    setEditorState(createEditorSnapshot(currentColor));
    onClose?.();
  };

  const handleConfirm = () => {
    onChange(draftColor);
    onClose?.();
  };

  const handleSvKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 0.1 : 0.02;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      applyHsv({ ...hsv, s: hsv.s - step });
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      applyHsv({ ...hsv, s: hsv.s + step });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      applyHsv({ ...hsv, v: hsv.v + step });
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      applyHsv({ ...hsv, v: hsv.v - step });
    }
  };

  const handleHueKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 15 : 5;
    // The hue bar runs top-to-bottom (0 -> 360), so map ArrowUp to (-) and ArrowDown to (+) to match visual direction
    const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
    applyHsv({ ...hsv, h: hsv.h + direction * step });
  };

  return (
    <div
      className="color-popup-advanced advanced-color-editor"
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          handleCancel();
        }
      }}
    >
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
            onKeyDown={handleSvKeyDown}
            onPointerDown={event => {
              if (event.pointerType === 'mouse' && event.button !== 0) return;
              event.preventDefault();
              svPointerIdRef.current = event.pointerId;
              safeSetPointerCapture(event.currentTarget, event.pointerId);
              updateSaturationValue(event.clientX, event.clientY);
            }}
            onPointerMove={event => {
              if (svPointerIdRef.current === event.pointerId) {
                updateSaturationValue(event.clientX, event.clientY);
              }
            }}
            onPointerUp={event => {
              if (svPointerIdRef.current !== event.pointerId) return;
              svPointerIdRef.current = null;
              safeReleasePointerCapture(event.currentTarget, event.pointerId);
            }}
            onPointerCancel={event => {
              if (svPointerIdRef.current !== event.pointerId) return;
              svPointerIdRef.current = null;
              safeReleasePointerCapture(event.currentTarget, event.pointerId);
            }}
            onLostPointerCapture={() => { svPointerIdRef.current = null; }}
          >
            <span className="color-editor-sv-thumb" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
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
              if (event.pointerType === 'mouse' && event.button !== 0) return;
              event.preventDefault();
              huePointerIdRef.current = event.pointerId;
              safeSetPointerCapture(event.currentTarget, event.pointerId);
              updateHue(event.clientY);
            }}
            onPointerMove={event => {
              if (huePointerIdRef.current === event.pointerId) updateHue(event.clientY);
            }}
            onPointerUp={event => {
              if (huePointerIdRef.current !== event.pointerId) return;
              huePointerIdRef.current = null;
              safeReleasePointerCapture(event.currentTarget, event.pointerId);
            }}
            onPointerCancel={event => {
              if (huePointerIdRef.current !== event.pointerId) return;
              huePointerIdRef.current = null;
              safeReleasePointerCapture(event.currentTarget, event.pointerId);
            }}
            onLostPointerCapture={() => { huePointerIdRef.current = null; }}
          >
            <span className="color-editor-hue-thumb" style={{ top: `${(hsv.h / 360) * 100}%` }} />
          </div>
        </div>
        <ColorEditorValueFields
          tip={tip}
          colorLabel={colorLabel}
          valueLabel={valueLabel}
          hexValue={hexValue}
          rgbDraft={rgbDraft}
          onHexInputChange={handleHexInputChange}
          onHexCommit={commitHexValue}
          onRgbChange={handleRgbChange}
          onRgbCommit={commitRgbChannel}
        />
      </div>
      <div className="color-editor-actions">
        <button type="button" className="color-editor-action color-editor-action--confirm" onClick={handleConfirm}>
          {tip('OK', 'OK')}
        </button>
        <button type="button" className="color-editor-action color-editor-action--cancel" onClick={handleCancel}>
          {tip('Cancel', 'キャンセル')}
        </button>
      </div>
    </div>
  );
}
