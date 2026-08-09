import type { ReactNode, MouseEvent } from 'react';

type PlaybackPanelProps = {
  isMaximized: boolean;
  onClick: (e: MouseEvent<HTMLDivElement>) => void;
  children: ReactNode;
};

export function PlaybackPanel({
  isMaximized,
  onClick,
  children,
}: PlaybackPanelProps) {
  return (
    <div
      className={`control-bar${isMaximized ? ' control-bar--overlay' : ''}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
}
