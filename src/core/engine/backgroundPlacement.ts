export interface BackgroundPlacementInput {
  worldWidth: number;
  worldHeight: number;
  frameAspect?: number;
  sourceWidth: number;
  sourceHeight: number;
}

export interface BackgroundPlacement {
  frameX: number;
  frameY: number;
  frameWidth: number;
  frameHeight: number;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
  resolvedFrameAspect: number;
}

export function computeBackgroundPlacement({
  worldWidth,
  worldHeight,
  frameAspect,
  sourceWidth,
  sourceHeight,
}: BackgroundPlacementInput): BackgroundPlacement {
  const safeWorldWidth = Number.isFinite(worldWidth) ? Math.max(1, worldWidth) : 1;
  const safeWorldHeight = Number.isFinite(worldHeight) ? Math.max(1, worldHeight) : 1;
  const safeSourceWidth = Number.isFinite(sourceWidth) ? Math.max(1, sourceWidth) : 1;
  const safeSourceHeight = Number.isFinite(sourceHeight) ? Math.max(1, sourceHeight) : 1;
  const fallbackAspect = safeWorldWidth / safeWorldHeight;
  const resolvedFrameAspect = (
    typeof frameAspect === 'number'
    && Number.isFinite(frameAspect)
    && frameAspect > 0
  )
    ? frameAspect
    : fallbackAspect;

  const fullAspect = safeWorldWidth / safeWorldHeight;
  let frameWidth = safeWorldWidth;
  let frameHeight = safeWorldHeight;
  let frameX = 0;
  let frameY = 0;

  if (fullAspect > resolvedFrameAspect) {
    frameWidth = safeWorldHeight * resolvedFrameAspect;
    frameX = (safeWorldWidth - frameWidth) * 0.5;
  } else if (fullAspect < resolvedFrameAspect) {
    frameHeight = safeWorldWidth / resolvedFrameAspect;
    frameY = (safeWorldHeight - frameHeight) * 0.5;
  }

  const scale = Math.min(frameWidth / safeSourceWidth, frameHeight / safeSourceHeight);
  const drawWidth = safeSourceWidth * scale;
  const drawHeight = safeSourceHeight * scale;
  const drawX = frameX + (frameWidth - drawWidth) * 0.5;
  const drawY = frameY + (frameHeight - drawHeight) * 0.5;

  return {
    frameX,
    frameY,
    frameWidth,
    frameHeight,
    drawX,
    drawY,
    drawWidth,
    drawHeight,
    resolvedFrameAspect,
  };
}
