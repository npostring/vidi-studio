import { useCallback, useEffect, useRef } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
};

const isMobileMaximizeDevice = () => (
  typeof window !== 'undefined'
  && window.matchMedia('(pointer: coarse)').matches
);

const enterMobileLandscapeFullscreen = async () => {
  const root = document.documentElement;
  try {
    if (!document.fullscreenElement && typeof root.requestFullscreen === 'function') {
      await root.requestFullscreen();
    }
  } catch {
    // Fullscreen API may be unsupported or blocked (e.g., iOS Safari).
  }
  try {
    const orientation = screen.orientation as LockableOrientation | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // Orientation lock is not supported in all mobile browsers.
  }
};

const exitMobileLandscapeFullscreen = async () => {
  try {
    const orientation = screen.orientation as LockableOrientation | undefined;
    orientation?.unlock?.();
  } catch {
    // Ignore unlock errors.
  }
  try {
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore exit errors.
  }
};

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
  const enteredFullscreenRef = useRef(false);

  const togglePreviewMaximize = useCallback(() => {
    setIsPreviewMaximized(prev => {
      const next = !prev;
      if (isMobileMaximizeDevice()) {
        if (next) {
          enteredFullscreenRef.current = true;
          void enterMobileLandscapeFullscreen();
        } else {
          enteredFullscreenRef.current = false;
          void exitMobileLandscapeFullscreen();
        }
      }
      return next;
    });
  }, [setIsPreviewMaximized]);

  const clearPreviewClickTimer = useCallback(() => {
    if (previewClickTimerRef.current !== null) {
      window.clearTimeout(previewClickTimerRef.current);
      previewClickTimerRef.current = null;
    }
  }, [previewClickTimerRef]);

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && enteredFullscreenRef.current) {
        enteredFullscreenRef.current = false;
        try {
          (screen.orientation as LockableOrientation | undefined)?.unlock?.();
        } catch {
          // Ignore unlock errors.
        }
        setIsPreviewMaximized(false);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, [setIsPreviewMaximized]);

  useEffect(() => {
    if (!isPreviewMaximized || hasBlockingOverlay) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        setIsPreviewMaximized(false);
        if (enteredFullscreenRef.current) {
          enteredFullscreenRef.current = false;
          void exitMobileLandscapeFullscreen();
        }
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
