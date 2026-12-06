const FALLBACK_MAX_BG_TEXTURE_SIZE = 4096;

let cachedMaxTextureSize: number | null = null;

export const getMaxBackgroundTextureSize = () => {
  if (cachedMaxTextureSize !== null) return cachedMaxTextureSize;
  if (typeof document === 'undefined') return FALLBACK_MAX_BG_TEXTURE_SIZE;
  const canvas = document.createElement('canvas');
  const gl = (
    canvas.getContext('webgl2')
    || canvas.getContext('webgl')
    || canvas.getContext('experimental-webgl')
  ) as WebGL2RenderingContext | WebGLRenderingContext | null;
  const maxTextureSize = gl?.getParameter(gl.MAX_TEXTURE_SIZE);
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  cachedMaxTextureSize = (
    typeof maxTextureSize === 'number'
    && Number.isFinite(maxTextureSize)
    && maxTextureSize > 0
  )
    ? maxTextureSize
    : FALLBACK_MAX_BG_TEXTURE_SIZE;
  return cachedMaxTextureSize;
};

export const resizeBitmapForPreview = async (bitmap: ImageBitmap, maxTextureSize: number) => {
  if (bitmap.width <= maxTextureSize && bitmap.height <= maxTextureSize) return bitmap;

  const scale = Math.min(maxTextureSize / bitmap.width, maxTextureSize / bitmap.height);
  const targetWidth = Math.max(1, Math.round(bitmap.width * scale));
  const targetHeight = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(targetWidth, targetHeight)
    : Object.assign(document.createElement('canvas'), { width: targetWidth, height: targetHeight });
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Failed to create a 2D canvas for background resize');
  }
  try {
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
  } finally {
    bitmap.close();
  }
  return createImageBitmap(canvas);
};

