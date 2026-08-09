import { createPortal } from 'react-dom';
import { useLayoutEffect, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';

type AnchoredColorPopupProps = {
  anchorRef: RefObject<HTMLDivElement | null>;
  className: string;
  children: ReactNode;
};

export function AnchoredColorPopup({ anchorRef, className, children }: AnchoredColorPopupProps) {
  const [style, setStyle] = useState<CSSProperties | null>(null);

  useLayoutEffect(() => {
    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      setStyle({
        left: rect.left,
        top: rect.bottom + 6,
        position: 'fixed',
        transform: 'translateX(calc(-100% - 6px))',
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [anchorRef]);

  if (!style || typeof document === 'undefined') return null;

  return createPortal(
    <div className={`${className} color-popup--fixed-anchor`} style={style} onClick={event => event.stopPropagation()}>
      {children}
    </div>,
    document.body,
  );
}
