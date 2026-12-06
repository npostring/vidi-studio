import { useEffect, useRef, useState } from 'react';
import { clamp } from '../utils/number';
import { safeSetPointerCapture } from '../utils/pointer';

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
  const dragRef = useRef<{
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

  const snap = (raw: number) => {
    const clamped = clamp(raw, min, max);
    const snapped = Math.round(clamped / step) * step;
    return clamp(+snapped.toFixed(6), min, max);
  };
  const fillPct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const gaugeStyle = {
    '--gauge-fill': `${clamp(fillPct, 0, 100)}%`,
  } as React.CSSProperties;

  const startDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const resetValue = defaultValue ?? value;
      onPreview(resetValue);
      onCommit(resetValue);
      return;
    }
    dragCleanupRef.current?.();
    e.preventDefault();
    safeSetPointerCapture(e.currentTarget, e.pointerId);
    const dragWidth = Math.max(e.currentTarget.getBoundingClientRect().width, 1);
    dragRef.current = {
      startX: e.clientX,
      startValue: value,
      latest: value,
      dragWidth,
      range: Math.max(max - min, step),
    };

    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current) return;
      const deltaX = ev.clientX - dragRef.current.startX;
      const mul = ev.shiftKey ? 10 : 1;
      const delta = (deltaX / dragRef.current.dragWidth) * dragRef.current.range * mul;
      const next = snap(dragRef.current.startValue + delta);
      dragRef.current.latest = next;
      onPreview(next);
    };

    const removeListeners = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onBlur);
      if (dragCleanupRef.current === removeListeners) {
        dragCleanupRef.current = null;
      }
    };

    const onUp = () => {
      const latest = dragRef.current?.latest ?? value;
      removeListeners();
      onCommit(latest);
    };
    const onCancel = () => {
      onUp();
    };
    const onBlur = () => {
      onUp();
    };

    dragCleanupRef.current = removeListeners;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
    window.addEventListener('pointercancel', onCancel, { once: true });
    window.addEventListener('blur', onBlur, { once: true });
  };

  const startEdit = () => {
    if (disabled) return;
    setEditingText(String(value));
    setEditing(true);
  };

  const commitEdit = () => {
    const parsed = Number.parseFloat(editingText);
    const next = Number.isFinite(parsed) ? snap(parsed) : value;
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
          value={editingText}
          onChange={e => setEditingText(e.target.value)}
          onBlur={commitEdit}
          onKeyDown={e => {
            if (e.key === 'Enter') commitEdit();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
      ) : (
        <button
          className="scrubber-display scrubber-gauge"
          style={gaugeStyle}
          disabled={disabled}
          onPointerDown={startDrag}
          onDoubleClick={startEdit}
          title={tooltip ?? 'Drag to adjust value'}
        >
          {value.toFixed(digits)}{unit}
        </button>
      )}
    </div>
  );
}
