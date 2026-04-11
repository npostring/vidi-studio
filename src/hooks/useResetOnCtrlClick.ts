import { useCallback } from 'react';

export function useResetOnCtrlClick() {
  return useCallback((reset: () => void) =>
    (e: React.MouseEvent<HTMLElement>) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        reset();
      }
    }, []);
}
