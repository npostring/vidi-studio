import { useCallback, useEffect, useRef } from 'react';
import { safeReleasePointerCapture, safeSetPointerCapture } from '../utils/pointer';

/**
 * Drag helper hook that tracks a single pointerId and reliably cleans up listeners
 * and pointerCapture on pointerup / pointercancel / window blur / unmount.
 */
export const usePointerDragCapture = () => {
  const activeDragCleanupRef = useRef<(() => void) | null>(null);

  const bindGlobalPointerDrag = useCallback((
    pointerId: number,
    captureTarget: Element,
    onMove: (ev: PointerEvent) => void,
    onEnd?: () => void,
  ) => {
    activeDragCleanupRef.current?.();
    safeSetPointerCapture(captureTarget, pointerId);

    const handleMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      onMove(ev);
    };

    const finalize = () => {
      safeReleasePointerCapture(captureTarget, pointerId);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUpOrCancel);
      window.removeEventListener('pointercancel', handleUpOrCancel);
      window.removeEventListener('blur', handleBlur);
      if (activeDragCleanupRef.current === finalize) {
        activeDragCleanupRef.current = null;
      }
      onEnd?.();
    };

    const handleUpOrCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      finalize();
    };
    const handleBlur = () => finalize();

    activeDragCleanupRef.current = finalize;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUpOrCancel);
    window.addEventListener('pointercancel', handleUpOrCancel);
    window.addEventListener('blur', handleBlur, { once: true });
  }, []);

  useEffect(() => () => {
    activeDragCleanupRef.current?.();
  }, []);

  return { bindGlobalPointerDrag };
};
