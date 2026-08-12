import { createPortal } from 'react-dom';
import { useLayoutEffect, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';

type AnchoredColorPopupProps = {
  anchorRef: RefObject<HTMLDivElement | null>;
  className: string;
  children: ReactNode;
  placement?: 'left' | 'right' | 'below';
};

export function AnchoredColorPopup({ anchorRef, className, children, placement = 'left' }: AnchoredColorPopupProps) {
  const [style, setStyle] = useState<CSSProperties | null>(null);

  useLayoutEffect(() => {
    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const viewportPadding = 16;
      const popupWidth = placement === 'below'
        ? Math.min(300, Math.max(0, window.innerWidth - viewportPadding * 2))
        : 0;
      const maxLeft = Math.max(viewportPadding, window.innerWidth - viewportPadding - popupWidth);
      const left = placement === 'below'
        ? Math.max(viewportPadding, Math.min(rect.left, maxLeft))
        : placement === 'right'
          ? rect.right + 6
          : rect.left;
      setStyle({
        left,
        top: placement === 'right' ? rect.top : rect.bottom + 6,
        position: 'fixed',
        ...(placement === 'left' ? { transform: 'translateX(calc(-100% - 6px))' } : {}),
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [anchorRef, placement]);

  if (!style || typeof document === 'undefined') return null;

  return createPortal(
    <div className={`${className} color-popup--fixed-anchor`} style={style} onClick={event => event.stopPropagation()}>
      {children}
    </div>,
    document.body,
  );
}
