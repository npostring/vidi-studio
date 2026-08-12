import type { TitlePosition } from './renderOptions';

export const getTitlePlacement = (position: TitlePosition, width: number, height: number, padding = 32, offsetY = 0) => {
  const isRight = position.endsWith('right');
  const isBottom = position.startsWith('bottom');
  const isCenter = position.endsWith('center');
  return {
    x: isCenter ? width / 2 : isRight ? width - padding : padding,
    y: (isBottom ? height - padding : padding) + offsetY,
    anchorX: isCenter ? 0.5 : isRight ? 1 : 0,
    anchorY: isBottom ? 1 : 0,
  };
};
