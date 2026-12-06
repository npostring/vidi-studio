import { createPortal } from 'react-dom';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useOutsideDismiss } from '../hooks/useOutsideDismiss';
import {
  ELEMENT_FONT_CATEGORIES,
  ELEMENT_FONT_OPTIONS,
  ensureGoogleFontStylesheet,
  getGoogleFontCssUrl,
  getElementFontFamily,
  getElementFontName,
  getElementFontOption,
} from '../core/engine/elementFonts';
import type { ElementFontFamily } from '../core/engine/renderOptions';

type FontPickerProps = {
  tip: (en: string, ja: string) => string;
  value?: ElementFontFamily;
  enabled?: boolean;
  onChange: (value: ElementFontFamily) => void;
};

type FontLoadError = {
  family: string;
  message: string;
};

export function FontPicker({ tip, value, enabled = true, onChange }: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loadedGoogleFonts, setLoadedGoogleFonts] = useState<string[]>([]);
  const [pendingFont, setPendingFont] = useState<string | null>(null);
  const [fontLoadError, setFontLoadError] = useState<FontLoadError | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0, width: 0 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionsRef = useRef<HTMLDivElement | null>(null);
  const selectedOptionRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef(new Map<string, HTMLButtonElement>());
  const previewFontLoads = useRef(new Map<string, Promise<void>>());
  const previewLoadedFontSet = useRef(new Set<string>());
  const loadedFontSet = useRef(new Set<string>());
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => { isMountedRef.current = false; };
  }, []);
  const selected = getElementFontOption(value);
  const selectedFontError = fontLoadError?.family === selected.value ? fontLoadError.message : null;
  const fontLoading = enabled && selected.source === 'google'
    && !selectedFontError
    && (pendingFont === selected.value || !loadedGoogleFonts.includes(selected.value));
  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return ELEMENT_FONT_OPTIONS.filter(option => (
      option.label.toLowerCase().includes(normalizedQuery)
    ));
  }, [query]);
  const groupedOptions = useMemo(() => (
    ELEMENT_FONT_CATEGORIES.map(category => ({
      category,
      options: filteredOptions.filter(option => option.category === category),
    })).filter(group => group.options.length > 0)
  ), [filteredOptions]);

  const loadFontPreview = useCallback((fontFamily: string) => {
    if (!enabled) return;
    const font = getElementFontOption(fontFamily);
    if (font.source !== 'google' || previewLoadedFontSet.current.has(font.value) || loadedFontSet.current.has(font.value)) return;
    const existing = previewFontLoads.current.get(font.value);
    if (existing) return;
    const load = ensureGoogleFontStylesheet([font.value])
      .then(() => document.fonts?.load(`400 24px "${getElementFontName(font.value)}"`, 'VIDI あAa'))
      .then(() => {
        previewLoadedFontSet.current.add(font.value);
      })
      .catch(() => {
        // Remove from cache on failure so subsequent attempts can retry
        previewFontLoads.current.delete(font.value);
      });
    previewFontLoads.current.set(font.value, load);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const font = getElementFontOption(value);
    if (font.source !== 'google' || typeof document === 'undefined' || !document.fonts) return undefined;
    if (loadedFontSet.current.has(font.value)) {
      return undefined;
    }

    let cancelled = false;
    let timeoutId: number | undefined;
    const abortController = new AbortController();
    const startedAt = performance.now();
    const fontName = getElementFontName(font.value);
    void fetch(getGoogleFontCssUrl([font.value]), { cache: 'no-store', signal: abortController.signal })
      .then(response => {
        if (!response.ok) throw new Error(`Google Fonts returned HTTP ${response.status}`);
        return response.text();
      })
      .then(() => ensureGoogleFontStylesheet([font.value]).then(() => undefined))
      .then(() => document.fonts.load(`600 32px "${fontName}"`, 'VIDI あAa'))
      .then(loadedFaces => {
        if (loadedFaces.length === 0 && !document.fonts.check(`600 32px "${fontName}"`, 'VIDI あAa')) {
          throw new Error(`Google Font is unavailable: ${fontName}`);
        }
        if (cancelled) return;
        loadedFontSet.current.add(font.value);
        setLoadedGoogleFonts(fonts => fonts.includes(font.value) ? fonts : [...fonts, font.value]);
      })
      .catch(error => {
        if (cancelled) return;
        setFontLoadError({
          family: font.value,
          message: error instanceof Error ? error.message : String(error),
        });
      })
      .finally(() => {
        if (cancelled) return;
        const finish = () => {
          setPendingFont(current => current === font.value ? null : current);
        };
        timeoutId = window.setTimeout(finish, Math.max(0, 500 - (performance.now() - startedAt)));
      });

    return () => {
      cancelled = true;
      abortController.abort();
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [enabled, value]);

  useEffect(() => {
    if (!open || !optionsRef.current) return undefined;
    const visibleOptions = optionRefs.current;
    if (typeof IntersectionObserver === 'undefined') {
      filteredOptions.forEach(font => loadFontPreview(font.value));
      return undefined;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const value = (entry.target as HTMLElement).dataset.fontValue;
          if (value) loadFontPreview(value);
        }
      });
    }, { root: optionsRef.current, rootMargin: '64px 0px' });
    visibleOptions.forEach(option => observer.observe(option));
    return () => observer.disconnect();
  }, [filteredOptions, loadFontPreview, open]);

  useLayoutEffect(() => {
    if (open) selectedOptionRef.current?.scrollIntoView({ block: 'nearest' });
  }, [open, query, selected.value]);

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuHeight = Math.min(330, window.innerHeight - 24);
    const top = rect.bottom + 4 + menuHeight <= window.innerHeight
      ? rect.bottom + 4
      : Math.max(12, rect.top - menuHeight - 4);
    const width = Math.max(rect.width, 240);
    const left = Math.min(rect.left, Math.max(12, window.innerWidth - width - 12));
    setMenuPosition({ top, left, width });
  }, []);

  useOutsideDismiss({
    enabled: open && enabled,
    refs: [triggerRef, menuRef],
    onDismiss: () => setOpen(false),
    closeOnEscape: true,
  });

  useLayoutEffect(() => {
    if (!open || !enabled) return undefined;
    updateMenuPosition();
    const reposition = () => updateMenuPosition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [enabled, open, updateMenuPosition]);

  const selectFont = (font: typeof ELEMENT_FONT_OPTIONS[number]) => {
    const needsLoad = font.source === 'google' && font.value !== selected.value && !loadedFontSet.current.has(font.value);
    setPendingFont(needsLoad ? font.value : null);
    setFontLoadError(null);
    onChange(font.value);
    setQuery('');
    setOpen(false);
  };

  return (
    <div className="font-picker">
      <button
        ref={triggerRef}
        className="font-picker-trigger"
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-busy={fontLoading}
        onClick={() => setOpen(current => !current)}
        title={selectedFontError ?? undefined}
      >
        <span className="font-picker-value" style={{ fontFamily: getElementFontFamily(value) }}>{selected.label}</span>
        {fontLoading ? <span className="font-picker-loading" aria-label={tip('Loading font', 'フォントを読み込み中')} /> : (
          <svg className="font-picker-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m5 8 7 7 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      {selectedFontError && (
        <span className="font-picker-error" role="alert">
          Failed to load Google Font
        </span>
      )}
      {open && enabled && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          className="font-picker-menu"
          style={{ top: menuPosition.top, left: menuPosition.left, width: menuPosition.width }}
          role="listbox"
        >
          <div className="font-picker-search-wrap">
            <span className="font-picker-search-icon" aria-hidden="true">⌕</span>
            <input
              autoFocus
              className="font-picker-search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={tip('Search fonts...', 'フォントを検索…')}
              aria-label={tip('Search fonts', 'フォントを検索')}
            />
          </div>
          <div className="font-picker-options" ref={optionsRef}>
            {groupedOptions.length > 0 ? groupedOptions.map(group => (
              <div key={group.category}>
                <div className="font-picker-group-label">{group.category}</div>
                {group.options.map(font => (
                  <button
                    key={font.value}
                    ref={node => {
                      if (node) optionRefs.current.set(font.value, node);
                      else optionRefs.current.delete(font.value);
                      if (font.value === selected.value) selectedOptionRef.current = node;
                    }}
                    data-font-value={font.value}
                    className={`font-picker-option${font.value === selected.value ? ' selected' : ''}`}
                    type="button"
                    role="option"
                    aria-selected={font.value === selected.value}
                    onClick={() => selectFont(font)}
                  >
                    <span className="font-picker-option-name" style={{ fontFamily: getElementFontFamily(font.value) }}>{font.label}</span>
                    {font.source === 'google' && <span className="font-picker-source">Google</span>}
                  </button>
                ))}
              </div>
            )) : (
              <div className="font-picker-empty">No fonts found</div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
