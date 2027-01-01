import { useEffect, useRef, useState } from 'react';
import { clamp } from '../utils/number';
import { safeReleasePointerCapture, safeSetPointerCapture } from '../utils/pointer';

export type NumberScrubberProps = {
  label: string;
  tooltip?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  digits?: number;
  defaultValue?: number;
  disabled?: boolean;
  compact?: boolean;
  onPreview: (next: number) => void;
  onCommit: (next: number) => void;
};

const STRICT_NUMERIC_PATTERN = /^[-+]?(?:\d+\.?\d*|\.\d+)$/;

export function NumberScrubber({
  label,
  tooltip,
  value,
  min,
  max,
  step,
  unit = '',
  digits = 2,
  defaultValue,
  disabled = false,
  compact = false,
  onPreview,
  onCommit,
}: NumberScrubberProps) {
  const [editing, setEditing] = useState(false);
  const [editingText, setEditingText] = useState('');
  const skipNextBlurCommitRef = useRef(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startValue: number;
    latest: number;
    dragWidth: number;
    range: number;
  } | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => {
    dragCleanupRef.current?.();
  }, []);

  const safeStep = Number.isFinite(step) && step > 0 ? step : 0.01;
  const safeValue = Number.isFinite(value) ? clamp(value, min, max) : min;

  const snap = (raw: number) => {
    const clamped = clamp(raw, min, max);
    const snapped = Math.round(clamped / safeStep) * safeStep;
    return clamp(+snapped.toFixed(6), min, max);
  };

  const fillPct = max > min ? ((safeValue - min) / (max - min)) * 100 : 0;
  const gaugeStyle = {
    '--gauge-fill': `${clamp(fillPct, 0, 100)}%`,
  } as React.CSSProperties;

  const startDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const resetValue = defaultValue ?? safeValue;
      onPreview(resetValue);
      onCommit(resetValue);
      return;
    }
    dragCleanupRef.current?.();
    e.preventDefault();
    const pointerId = e.pointerId;
    const isTouchPointer = e.pointerType === 'touch';
    const captureTarget = e.currentTarget;
    safeSetPointerCapture(captureTarget, pointerId);
    const dragWidth = Math.max(captureTarget.getBoundingClientRect().width, 1);
    let hasDragged = false;
    dragRef.current = {
      pointerId,
      startX: e.clientX,
      startValue: safeValue,
      latest: safeValue,
      dragWidth,
      range: Math.max(max - min, safeStep),
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current || ev.pointerId !== dragRef.current.pointerId) return;
      const deltaX = ev.clientX - dragRef.current.startX;
      if (Math.abs(deltaX) >= 4) hasDragged = true;
      const mul = ev.shiftKey ? 10 : 1;
      const delta = (deltaX / dragRef.current.dragWidth) * dragRef.current.range * mul;
      const next = snap(dragRef.current.startValue + delta);
      dragRef.current.latest = next;
      onPreview(next);
    };

    const removeListeners = () => {
      safeReleasePointerCapture(captureTarget, pointerId);
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onBlur);
      if (dragCleanupRef.current === removeListeners) {
        dragCleanupRef.current = null;
      }
    };

    const onUp = (ev: PointerEvent) => {
      if (dragRef.current && ev.pointerId !== dragRef.current.pointerId) return;
      const latest = dragRef.current?.latest ?? safeValue;
      removeListeners();
      if (isTouchPointer && !hasDragged) {
        startEdit();
        return;
      }
      onCommit(latest);
    };

    const onCancel = (ev: PointerEvent) => {
      if (dragRef.current && ev.pointerId !== dragRef.current.pointerId) return;
      // Roll back to the pre-drag value when canceled (e.g. by OS gesture interruption)
      const initial = dragRef.current?.startValue ?? safeValue;
      removeListeners();
      onPreview(initial);
      onCommit(initial);
    };

    const onBlur = () => {
      const latest = dragRef.current?.latest ?? safeValue;
      removeListeners();
      onCommit(latest);
    };

    dragCleanupRef.current = removeListeners;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onBlur, { once: true });
  };

  const startEdit = () => {
    if (disabled) return;
    skipNextBlurCommitRef.current = false;
    setEditingText(String(safeValue));
    setEditing(true);
  };

  const commitEdit = () => {
    const trimmed = editingText.trim();
    const isValid = STRICT_NUMERIC_PATTERN.test(trimmed);
    const parsed = isValid ? Number(trimmed) : Number.NaN;
    const next = Number.isFinite(parsed) ? snap(parsed) : safeValue;
    onPreview(next);
    onCommit(next);
    setEditing(false);
  };

  return (
    <div className={`inspector-field${compact ? ' inspector-field--row' : ''}`}>
      <span className="inspector-label" title={tooltip}>{label}</span>
      {editing ? (
        <input
          className="scrubber-input scrubber-gauge"
          style={gaugeStyle}
          disabled={disabled}
          autoFocus
          aria-label={label}
          value={editingText}
          onChange={e => setEditingText(e.target.value)}
          onBlur={() => {
            if (skipNextBlurCommitRef.current) {
              skipNextBlurCommitRef.current = false;
              return;
            }
            commitEdit();
          }}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              skipNextBlurCommitRef.current = true;
              commitEdit();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              skipNextBlurCommitRef.current = true;
              setEditing(false);
            }
          }}
        />
      ) : (
        <button
          type="button"
          className="scrubber-display scrubber-gauge"
          style={gaugeStyle}
          disabled={disabled}
          aria-label={`${label}: ${safeValue.toFixed(digits)}${unit}`}
          onPointerDown={startDrag}
          onDoubleClick={startEdit}
          title={tooltip ?? 'Drag to adjust value'}
        >
          {safeValue.toFixed(digits)}{unit}
        </button>
      )}
    </div>
  );
}
