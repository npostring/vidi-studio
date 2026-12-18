import { useCallback } from 'react';

export function useResetOnCtrlClick() {
  return useCallback((reset: () => void) => (
    (e: React.MouseEvent<HTMLElement> | React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        e.stopPropagation();
        reset();
      }
    }
  ), []);
}
