import type { ElementFontFamily } from './renderOptions';

export type ElementFontOption = {
  value: ElementFontFamily;
  label: string;
  source: 'system' | 'google';
  category: ElementFontCategory;
};

export const ELEMENT_FONT_CATEGORIES = ['System', 'Modern', 'Display', 'Serif', 'Japanese', 'Special'] as const;
export type ElementFontCategory = typeof ELEMENT_FONT_CATEGORIES[number];

const LEGACY_FONT_NAMES: Record<string, string> = {
  clean: 'Space Grotesk',
  system: 'Noto Sans JP',
  serif: 'Noto Serif JP',
  mono: 'IBM Plex Mono',
  display: 'Zen Kaku Gothic New',
};

// Preserve saved projects that used a removed near-duplicate font.
const FONT_ALIASES: Record<string, string> = {
  Figtree: 'Inter',
  Raleway: 'Montserrat',
  'DM Sans': 'Inter',
  Nunito: 'M PLUS Rounded 1c',
  'Work Sans': 'Open Sans',
  'Fira Sans': 'Roboto',
  'Roboto Slab': 'Merriweather',
  'Source Sans 3': 'Open Sans',
  'Plus Jakarta Sans': 'Outfit',
  Rubik: 'Poppins',
  Sora: 'Space Grotesk',
  'BIZ UDMincho': 'Noto Serif JP',
  'JetBrains Mono': 'IBM Plex Mono',
  'Kosugi Maru': 'M PLUS Rounded 1c',
  'Hachi Maru Pop': 'Klee One',
  'Kaisei Decol': 'Noto Serif JP',
  'Kaisei Opti': 'Noto Serif JP',
};

const SYSTEM_FONTS = [
  'Arial',
  'Helvetica',
  'Times New Roman',
  'Georgia',
  'Verdana',
  'Trebuchet MS',
];

const GOOGLE_FONT_GROUPS: Array<{ category: Exclude<ElementFontCategory, 'System'>; names: string[] }> = [
  {
    category: 'Modern',
    names: ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Outfit', 'Space Grotesk'],
  },
  {
    category: 'Display',
    names: ['Anton', 'Bebas Neue', 'Oswald', 'League Spartan', 'Barlow', 'Abril Fatface'],
  },
  {
    category: 'Serif',
    names: ['Merriweather', 'Playfair Display', 'Cormorant Garamond', 'DM Serif Display', 'Cinzel', 'EB Garamond', 'Libre Baskerville'],
  },
  {
    category: 'Japanese',
    names: ['Noto Sans JP', 'Noto Serif JP', 'Zen Kaku Gothic New', 'Zen Maru Gothic', 'M PLUS 1p', 'M PLUS Rounded 1c', 'BIZ UDPGothic', 'Shippori Mincho', 'Sawarabi Gothic'],
  },
  {
    category: 'Special',
    names: ['IBM Plex Mono', 'Bungee', 'Righteous', 'Syne', 'Unbounded', 'Dela Gothic One', 'DotGothic16', 'Klee One', 'Yusei Magic'],
  },
];

const GOOGLE_FONTS = GOOGLE_FONT_GROUPS.flatMap(group => group.names);

const UI_FONT_FAMILIES = ['Noto Sans JP', 'IBM Plex Mono'];
const requestedStylesheetFamilies = new Set(UI_FONT_FAMILIES);
const stylesheetLoads = new Map<string, Promise<void>>();

export const ELEMENT_FONT_OPTIONS: ElementFontOption[] = [
  ...SYSTEM_FONTS.map(value => ({ value, label: value, source: 'system' as const, category: 'System' as const })),
  ...GOOGLE_FONT_GROUPS.flatMap(group => group.names.map(value => ({
    value,
    label: value,
    source: 'google' as const,
    category: group.category,
  }))),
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
  const targetNames = googleFontNames(families);
  if (targetNames.length === 0) return Promise.resolve();
  targetNames.forEach(name => requestedStylesheetFamilies.add(name));
  return Promise.all(targetNames.map(name => {
    const loaded = stylesheetLoads.get(name);
    if (loaded) return loaded;

    const id = `vidi-google-font-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const existing = document.getElementById(id) as HTMLLinkElement | null;
    if (existing?.sheet) return Promise.resolve();
    // Recreate the <link> element if a previous attempt failed, since reassigning the same href will not re-fire events
    if (existing) existing.remove();

    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.crossOrigin = 'anonymous';
    const load = new Promise<void>((resolve, reject) => {
      const timeoutId = window.setTimeout(() => {
        handleError();
      }, 4000);
      const finish = () => {
        window.clearTimeout(timeoutId);
        link.removeEventListener('load', handleLoad);
        link.removeEventListener('error', handleError);
      };
      const handleLoad = () => {
        finish();
        resolve();
      };
      const handleError = () => {
        finish();
        link.remove();
        stylesheetLoads.delete(name);
        requestedStylesheetFamilies.delete(name);
        reject(new Error(`Failed to load Google Font stylesheet: ${name}`));
      };
      link.addEventListener('load', handleLoad, { once: true });
      link.addEventListener('error', handleError, { once: true });
      link.href = getGoogleFontCssUrl([name]);
      document.head.appendChild(link);
    });
    stylesheetLoads.set(name, load);
    return load;
  }));
};

export const isElementFontFamily = (value: unknown): value is ElementFontFamily => (
  typeof value === 'string'
  && (value in LEGACY_FONT_NAMES || value in FONT_ALIASES || ELEMENT_FONT_OPTIONS.some(option => option.value === value))
);

export const getElementFontName = (family: ElementFontFamily = 'Arial') => (
  LEGACY_FONT_NAMES[family]
    ?? FONT_ALIASES[family]
    ?? (isElementFontFamily(family) ? family : 'Arial')
);

export const getElementFontOption = (family: ElementFontFamily = 'Arial') => {
  const fontName = getElementFontName(family);
  return ELEMENT_FONT_OPTIONS.find(option => option.value === fontName) ?? ELEMENT_FONT_OPTIONS[0];
};

export const getElementFontFamily = (family: ElementFontFamily = 'Arial') => {
  const fontName = getElementFontName(family).replace(/["\\]/g, '');
  return `"${fontName}", "Noto Sans JP", system-ui, sans-serif`;
};
