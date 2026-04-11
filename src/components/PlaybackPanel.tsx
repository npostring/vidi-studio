import type { ReactNode, MouseEvent } from 'react';

type PlaybackPanelProps = {
  isMaximized: boolean;
  isVisibleInMaximized: boolean;
  onClick: (e: MouseEvent<HTMLDivElement>) => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  children: ReactNode;
};

export function PlaybackPanel({
  isMaximized,
  isVisibleInMaximized,
  onClick,
  onMouseEnter,
  onMouseLeave,
  children,
}: PlaybackPanelProps) {
  return (
    <div
      className={`control-bar${isMaximized ? ' control-bar--overlay' : ''}${isMaximized && !isVisibleInMaximized ? ' control-bar--hidden' : ''}`}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {children}
    </div>
  );
}

