import { createPortal } from 'react-dom';
import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';

type AnchoredColorPopupProps = {
  anchorRef: RefObject<HTMLDivElement | null>;
  className: string;
  children: ReactNode;
  placement?: 'left' | 'right' | 'below';
};

export function AnchoredColorPopup({ anchorRef, className, children, placement = 'left' }: AnchoredColorPopupProps) {
  const [style, setStyle] = useState<CSSProperties | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);

  const isReady = style !== null;

  useLayoutEffect(() => {
    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const popup = popupRef.current;
      const rect = anchor.getBoundingClientRect();
      const viewportPadding = 8;
      const gap = 6;
      const popupRect = popup?.getBoundingClientRect();
      const popupWidth = popupRect?.width ?? (placement === 'below' ? 300 : 326);
      const popupHeight = popupRect?.height ?? 200;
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

      setStyle(previous => {
        const maxHeight = `calc(100dvh - ${top + viewportPadding}px)`;
        if (previous?.left === left && previous.top === top && previous.maxHeight === maxHeight) return previous;
        return {
          left,
          top,
          position: 'fixed',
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
  }, [anchorRef, isReady, placement]);

  if (!style || typeof document === 'undefined') return null;

  return createPortal(
    <div ref={popupRef} className={`${className} color-popup--fixed-anchor`} style={style} onClick={event => event.stopPropagation()}>
      {children}
    </div>,
    document.body,
  );
}
