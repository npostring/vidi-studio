import type { ElementFontFamily } from './renderOptions';

export type ElementFontOption = {
  value: ElementFontFamily;
  label: string;
  source: 'system' | 'google';
  supportsJapanese: boolean;
};

const LEGACY_FONT_NAMES: Record<string, string> = {
  clean: 'Space Grotesk',
  system: 'Noto Sans JP',
  serif: 'Noto Serif JP',
  mono: 'IBM Plex Mono',
  display: 'Zen Kaku Gothic New',
};

const SYSTEM_FONTS = [
  'Arial',
  'Helvetica',
  'Times New Roman',
  'Georgia',
  'Verdana',
  'Trebuchet MS',
];

const GOOGLE_FONTS = [
  'Abril Fatface',
  'Anton',
  'Bebas Neue',
  'Bungee',
  'Cinzel',
  'Cormorant Garamond',
  'DM Serif Display',
  'Figtree',
  'Inter',
  'League Spartan',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Raleway',
  'Oswald',
  'Merriweather',
  'Playfair Display',
  'DM Sans',
  'Manrope',
  'Outfit',
  'Nunito',
  'Work Sans',
  'Fira Sans',
  'Roboto Slab',
  'Source Sans 3',
  'Barlow',
  'Plus Jakarta Sans',
  'Righteous',
  'Rubik',
  'Sora',
  'Syne',
  'Unbounded',
  'IBM Plex Mono',
  'Space Grotesk',
  'Noto Sans JP',
  'Noto Serif JP',
  'Zen Kaku Gothic New',
  'JetBrains Mono',
  'BIZ UDPGothic',
  'BIZ UDMincho',
  'Dela Gothic One',
  'DotGothic16',
  'Hachi Maru Pop',
  'Kaisei Decol',
  'Kaisei Opti',
  'Klee One',
  'Kosugi Maru',
  'M PLUS 1p',
  'M PLUS Rounded 1c',
  'Shippori Mincho',
];

const JAPANESE_FONTS = new Set([
  'BIZ UDPGothic',
  'BIZ UDMincho',
  'Dela Gothic One',
  'DotGothic16',
  'Hachi Maru Pop',
  'Kaisei Decol',
  'Kaisei Opti',
  'Klee One',
  'Kosugi Maru',
  'M PLUS 1p',
  'M PLUS Rounded 1c',
  'Noto Sans JP',
  'Noto Serif JP',
  'Shippori Mincho',
  'Zen Kaku Gothic New',
]);
const UI_FONT_FAMILIES = ['Noto Sans JP', 'IBM Plex Mono'];
const requestedStylesheetFamilies = new Set(UI_FONT_FAMILIES);
const stylesheetLoads = new Map<string, Promise<void>>();

export const ELEMENT_FONT_OPTIONS: ElementFontOption[] = [
  ...SYSTEM_FONTS.map(value => ({ value, label: value, source: 'system' as const, supportsJapanese: false })),
  ...GOOGLE_FONTS.map(value => ({ value, label: value, source: 'google' as const, supportsJapanese: JAPANESE_FONTS.has(value) })),
];

export const isGoogleFontFamily = (family: string | undefined) => (
  GOOGLE_FONTS.includes(getElementFontName(family))
);

const googleFontNames = (families: Array<string | undefined>) => [...new Set(
  families
    .map(getElementFontName)
    .filter(name => GOOGLE_FONTS.includes(name)),
)];

export const getGoogleFontCssUrl = (families: Array<string | undefined>) => (
  `https://fonts.googleapis.com/css2?${googleFontNames(families)
    .map(name => `family=${name.replace(/ /g, '+')}`)
    .join('&')}&display=swap`
);

export const ensureGoogleFontStylesheet = (families: Array<string | undefined>) => {
  if (typeof document === 'undefined') return Promise.resolve();
  families.forEach(family => {
    const name = getElementFontName(family);
    if (GOOGLE_FONTS.includes(name)) requestedStylesheetFamilies.add(name);
  });
  return Promise.all([...requestedStylesheetFamilies].map(name => {
    const loaded = stylesheetLoads.get(name);
    if (loaded) return loaded;

    const id = `vidi-google-font-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const existing = document.getElementById(id) as HTMLLinkElement | null;
    if (existing?.sheet) return Promise.resolve();

    const link = existing ?? document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    const load = new Promise<void>(resolve => {
      const finish = () => {
        link.removeEventListener('load', finish);
        link.removeEventListener('error', finish);
        resolve();
      };
      link.addEventListener('load', finish, { once: true });
      link.addEventListener('error', finish, { once: true });
      link.href = getGoogleFontCssUrl([name]);
      if (!existing) document.head.appendChild(link);
    });
    stylesheetLoads.set(name, load);
    return load;
  }));
};

export const isElementFontFamily = (value: unknown): value is ElementFontFamily => (
  typeof value === 'string'
  && (value in LEGACY_FONT_NAMES || ELEMENT_FONT_OPTIONS.some(option => option.value === value))
);

export const getElementFontName = (family: ElementFontFamily = 'clean') => (
  LEGACY_FONT_NAMES[family] ?? (isElementFontFamily(family) ? family : LEGACY_FONT_NAMES.clean)
);

export const getElementFontOption = (family: ElementFontFamily = 'clean') => {
  const fontName = getElementFontName(family);
  return ELEMENT_FONT_OPTIONS.find(option => option.value === fontName) ?? ELEMENT_FONT_OPTIONS[0];
};

export const getElementFontFamily = (family: ElementFontFamily = 'clean') => {
  const fontName = getElementFontName(family).replace(/["\\]/g, '');
  return `"${fontName}", "Noto Sans JP", system-ui, sans-serif`;
};
