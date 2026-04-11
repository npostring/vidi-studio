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
    maxHideTimerRef.current = window.setTimeout(() => {
      if (!maxControlBarHoverRef.current) {
        setIsMaxControlBarVisible(false);
      }
    }, MAX_CONTROL_HIDE_DELAY_MS);
  }, [clearMaxHideTimer, maxControlBarHoverRef, maxHideTimerRef, setIsMaxControlBarVisible]);

  const showMaxControls = useCallback(() => {
    setIsMaxControlBarVisible(true);
    scheduleMaxControlsHide();
  }, [scheduleMaxControlsHide, setIsMaxControlBarVisible]);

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
    showMaxControls();
    const onMouseMove = () => {
      showMaxControls();
    };
    window.addEventListener('mousemove', onMouseMove);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      clearMaxHideTimer();
    };
  }, [clearMaxHideTimer, isPreviewMaximized, setIsMaxControlBarVisible, showMaxControls]);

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
    showMaxControls,
    togglePreviewMaximize,
    clearPreviewClickTimer,
  };
};
