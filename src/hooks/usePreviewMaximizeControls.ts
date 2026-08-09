import { useCallback, useEffect } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import { MAX_CONTROL_HIDE_DELAY_MS } from '../app/appConstants';

type UsePreviewMaximizeControlsArgs = {
  isPreviewMaximized: boolean;
  setIsPreviewMaximized: Dispatch<SetStateAction<boolean>>;
  setIsMaxControlBarVisible: Dispatch<SetStateAction<boolean>>;
  maxControlBarHoverRef: MutableRefObject<boolean>;
  maxHideTimerRef: MutableRefObject<number | null>;
  previewClickTimerRef: MutableRefObject<number | null>;
};

export const usePreviewMaximizeControls = ({
  isPreviewMaximized,
  setIsPreviewMaximized,
  setIsMaxControlBarVisible,
  maxControlBarHoverRef,
  maxHideTimerRef,
  previewClickTimerRef,
}: UsePreviewMaximizeControlsArgs) => {
  const clearMaxHideTimer = useCallback(() => {
    if (maxHideTimerRef.current !== null) {
      window.clearTimeout(maxHideTimerRef.current);
      maxHideTimerRef.current = null;
    }
  }, [maxHideTimerRef]);

  const scheduleMaxControlsHide = useCallback(() => {
    clearMaxHideTimer();
    setIsMaxControlBarVisible(true);
    if (!isPreviewMaximized || maxControlBarHoverRef.current) return;
    maxHideTimerRef.current = window.setTimeout(() => {
      maxHideTimerRef.current = null;
      if (!maxControlBarHoverRef.current) setIsMaxControlBarVisible(false);
    }, MAX_CONTROL_HIDE_DELAY_MS);
  }, [clearMaxHideTimer, isPreviewMaximized, maxControlBarHoverRef, maxHideTimerRef, setIsMaxControlBarVisible]);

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
    if (!isPreviewMaximized) {
      clearMaxHideTimer();
      setIsMaxControlBarVisible(true);
      return;
    }
    scheduleMaxControlsHide();
    return () => clearMaxHideTimer();
  }, [clearMaxHideTimer, isPreviewMaximized, scheduleMaxControlsHide, setIsMaxControlBarVisible]);

  useEffect(() => {
    if (!isPreviewMaximized) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPreviewMaximized(false);
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [isPreviewMaximized, setIsPreviewMaximized]);

  return {
    clearMaxHideTimer,
    scheduleMaxControlsHide,
    togglePreviewMaximize,
    clearPreviewClickTimer,
  };
};
