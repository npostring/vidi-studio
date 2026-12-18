import { useCallback, useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';

type UsePreviewMaximizeControlsArgs = {
  isPreviewMaximized: boolean;
  hasBlockingOverlay?: boolean;
  setIsPreviewMaximized: Dispatch<SetStateAction<boolean>>;
  previewClickTimerRef: MutableRefObject<number | null>;
};

export const usePreviewMaximizeControls = ({
  isPreviewMaximized,
  hasBlockingOverlay = false,
  setIsPreviewMaximized,
  previewClickTimerRef,
}: UsePreviewMaximizeControlsArgs) => {
  const togglePreviewMaximize = useCallback(() => {
    setIsPreviewMaximized(prev => !prev);
  }, [setIsPreviewMaximized]);

  const clearPreviewClickTimer = useCallback(() => {
    if (previewClickTimerRef.current !== null) {
      window.clearTimeout(previewClickTimerRef.current);
      previewClickTimerRef.current = null;
    }
  }, [previewClickTimerRef]);

  useEffect(() => {
    if (!isPreviewMaximized || hasBlockingOverlay) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        setIsPreviewMaximized(false);
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [hasBlockingOverlay, isPreviewMaximized, setIsPreviewMaximized]);

  return {
    togglePreviewMaximize,
    clearPreviewClickTimer,
  };
};
