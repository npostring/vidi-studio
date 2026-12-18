import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';

type AnchoredColorPopupProps = {
  anchorRef?: RefObject<HTMLElement | null>;
  anchorPoint?: { x: number; y: number } | null;
  className: string;
  children: ReactNode;
  placement?: 'left' | 'right' | 'below';
};

const INITIAL_HIDDEN_STYLE: CSSProperties = {
  position: 'fixed',
  left: 0,
  top: 0,
  visibility: 'hidden',
};

export function AnchoredColorPopup({
  anchorRef,
  anchorPoint,
  className,
  children,
  placement = 'left',
}: AnchoredColorPopupProps) {
  const [style, setStyle] = useState<CSSProperties>(INITIAL_HIDDEN_STYLE);
  const popupRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const updatePosition = () => {
      const popup = popupRef.current;
      if (!popup) return;
      const anchor = anchorRef?.current;
      if (!anchor && !anchorPoint) return;

      const rect = anchor
        ? anchor.getBoundingClientRect()
        : {
            left: anchorPoint!.x,
            right: anchorPoint!.x,
            top: Math.max(0, anchorPoint!.y - 28),
            bottom: anchorPoint!.y,
            width: 0,
            height: 28,
          };

      const viewportPadding = 8;
      const gap = anchor ? 6 : 0;
      const popupRect = popup.getBoundingClientRect();
      const popupWidth = popupRect.width || (placement === 'below' ? 300 : 326);
      // Account for scrollHeight so height measurement is not capped by the previous maxHeight when expanding AdvancedColorEditor
      const maxAvailableHeight = Math.max(120, window.innerHeight - viewportPadding * 2);
      const popupHeight = Math.min(
        maxAvailableHeight,
        Math.max(popupRect.height, popup.scrollHeight) || 200,
      );

      let left = placement === 'below'
        ? rect.left
        : placement === 'right'
          ? rect.right + gap
          : rect.left - popupWidth - gap;
      let top = placement === 'right' ? rect.top : rect.bottom + gap;

      if (placement === 'right' && left + popupWidth > window.innerWidth - viewportPadding) {
        left = rect.left - popupWidth - gap;
      } else if (placement === 'below' && top + popupHeight > window.innerHeight - viewportPadding) {
        top = rect.top - popupHeight - gap;
      } else if (placement === 'left' && left < viewportPadding) {
        left = rect.right + gap;
      }

      left = Math.max(viewportPadding, Math.min(left, window.innerWidth - popupWidth - viewportPadding));
      top = Math.max(viewportPadding, Math.min(top, window.innerHeight - popupHeight - viewportPadding));
      const maxHeight = `${maxAvailableHeight}px`;

      setStyle(previous => {
        if (
          previous.visibility === 'visible'
          && previous.left === left
          && previous.top === top
          && previous.maxHeight === maxHeight
        ) {
          return previous;
        }
        return {
          left,
          top,
          position: 'fixed',
          visibility: 'visible',
          maxHeight,
          overflowY: 'auto',
        };
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    const resizeObserver = popupRef.current && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updatePosition)
      : null;
    if (popupRef.current && resizeObserver) resizeObserver.observe(popupRef.current);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      resizeObserver?.disconnect();
    };
  }, [anchorPoint, anchorRef, placement, children]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={popupRef}
      className={`${className} color-popup--fixed-anchor`}
      style={style}
      onClick={event => event.stopPropagation()}
    >
      {children}
    </div>,
    document.body,
  );
}
