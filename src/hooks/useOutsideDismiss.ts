import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

type UseOutsideDismissOptions = {
  enabled: boolean;
  refs?: Array<RefObject<Node | null>>;
  ignoreSelectors?: string[];
  onDismiss: () => void;
  closeOnEscape?: boolean;
};

export function useOutsideDismiss({
  enabled,
  refs = [],
  ignoreSelectors = [],
  onDismiss,
  closeOnEscape = false,
}: UseOutsideDismissOptions) {
  const latestRef = useRef({ refs, ignoreSelectors, onDismiss });
  useEffect(() => {
    latestRef.current = { refs, ignoreSelectors, onDismiss };
  });

  useEffect(() => {
    if (!enabled) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const { refs: currentRefs, ignoreSelectors: currentSelectors, onDismiss: dismiss } = latestRef.current;
      if (currentRefs.some(ref => ref.current?.contains(target))) return;
      if (currentSelectors.some(selector => Boolean(target.closest(selector)))) return;
      dismiss();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') latestRef.current.onDismiss();
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    if (closeOnEscape) document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      if (closeOnEscape) document.removeEventListener('keydown', handleKeyDown);
    };
  }, [closeOnEscape, enabled]);
}
