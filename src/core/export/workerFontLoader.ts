import { getElementFontName, getGoogleFontCssUrl, isGoogleFontFamily } from '../engine/elementFonts';

const FONT_FETCH_TIMEOUT_MS = 5_000;

export const extractFontFaceUrl = (fontFaceBlock: string): string | null => {
  // Reliably extract url() even when local() precedes it (e.g. src: local(...), url(...) format(...))
  const srcMatch = fontFaceBlock.match(/src\s*:\s*([^;]+)/i);
  if (!srcMatch) return null;
  const urlMatch = srcMatch[1].match(/url\(\s*['"]?([^'")\s]+)['"]?\s*\)/i);
  return urlMatch?.[1] ?? null;
};

export const loadExportFonts = async (families: Array<string | undefined>): Promise<void> => {
  const requested = [
    ...new Set(
      families
        .filter((family): family is string => typeof family === 'string' && isGoogleFontFamily(family))
        .map(getElementFontName),
    ),
  ];
  if (requested.length === 0) return;

  const fontSet = (globalThis as typeof globalThis & { fonts?: FontFaceSet }).fonts;
  if (!fontSet || typeof FontFace === 'undefined') {
    console.warn(`Google Font loading is unavailable in export worker (${requested.join(', ')}); falling back to system font.`);
    return;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const abortTimer = globalThis.setTimeout(() => controller?.abort(), FONT_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(getGoogleFontCssUrl(requested), {
      signal: controller?.signal,
    });
    if (!response.ok) {
      throw new Error(`Google Fonts returned HTTP ${response.status}`);
    }
    const css = await response.text();
    const faces = [...css.matchAll(/@font-face\s*\{([\s\S]*?)\}/g)];
    await Promise.race([
      Promise.all(
        faces.map(async ([, block]) => {
          const family = block.match(/font-family:\s*['"]([^'"]+)['"]/i)?.[1];
          const source = extractFontFaceUrl(block);
          if (!family || !source || !requested.includes(family)) return;
          const weight = block.match(/font-weight:\s*([^;]+)/i)?.[1].trim() ?? '400';
          const unicodeRange = block.match(/unicode-range:\s*([^;]+)/i)?.[1].trim();
          const font = new FontFace(family, `url(${source})`, { weight, unicodeRange });
          await font.load();
          fontSet.add(font);
        }),
      ),
      new Promise<void>((_, reject) =>
        globalThis.setTimeout(() => reject(new Error('Google Fonts binary load timed out')), FONT_FETCH_TIMEOUT_MS),
      ),
    ]);
  } catch (error) {
    // When offline or on network timeout, fall back to system fonts just like preview and continue exporting
    console.warn(`Failed to load Google Fonts (${requested.join(', ')}), falling back to system font:`, error);
  } finally {
    globalThis.clearTimeout(abortTimer);
  }
};
