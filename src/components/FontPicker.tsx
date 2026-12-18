import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ELEMENT_FONT_CATEGORIES,
  ELEMENT_FONT_OPTIONS,
  ensureGoogleFontStylesheet,
  getElementFontFamily,
  getElementFontName,
  getElementFontOption,
} from '../core/engine/elementFonts';
import type { ElementFontFamily } from '../core/engine/renderOptions';
import { useOutsideDismiss } from '../hooks/useOutsideDismiss';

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

  const isOpen = open && enabled;

  const selected = getElementFontOption(value);
  const selectedFontError = fontLoadError?.family === selected.value ? fontLoadError.message : null;
  const fontLoading = enabled && selected.source === 'google'
    && !selectedFontError
    && (pendingFont === selected.value || !loadedGoogleFonts.includes(selected.value));

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return ELEMENT_FONT_OPTIONS.filter(option => option.label.toLowerCase().includes(normalizedQuery));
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
    if (previewFontLoads.current.has(font.value)) return;
    const load = ensureGoogleFontStylesheet([font.value])
      .then(() => document.fonts?.load(`400 24px "${getElementFontName(font.value)}"`, 'VIDI あAa'))
      .then(() => {
        previewLoadedFontSet.current.add(font.value);
      })
      .catch(() => {
        previewFontLoads.current.delete(font.value);
      });
    previewFontLoads.current.set(font.value, load);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const font = getElementFontOption(value);
    if (font.source !== 'google' || typeof document === 'undefined' || !document.fonts) return undefined;
    if (loadedFontSet.current.has(font.value)) return undefined;

    let cancelled = false;
    let timeoutId: number | undefined;
    const startedAt = performance.now();
    const fontName = getElementFontName(font.value);

    void ensureGoogleFontStylesheet([font.value])
      .then(() => document.fonts.load(`600 32px "${fontName}"`, 'VIDI あAa'))
      .then(loadedFaces => {
        if (loadedFaces.length === 0 && !document.fonts.check(`600 32px "${fontName}"`, 'VIDI あAa')) {
          throw new Error(`Google Font is unavailable: ${fontName}`);
        }
        if (cancelled) return;
        loadedFontSet.current.add(font.value);
        setLoadedGoogleFonts(fonts => (fonts.includes(font.value) ? fonts : [...fonts, font.value]));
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
        timeoutId = window.setTimeout(() => {
          setPendingFont(current => (current === font.value ? null : current));
        }, Math.max(0, 400 - (performance.now() - startedAt)));
      });

    return () => {
      cancelled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [enabled, value]);

  useEffect(() => {
    if (!isOpen || !optionsRef.current) return undefined;
    const visibleOptions = optionRefs.current;
    if (typeof IntersectionObserver === 'undefined') {
      filteredOptions.forEach(font => loadFontPreview(font.value));
      return undefined;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const fontValue = (entry.target as HTMLElement).dataset.fontValue;
          if (fontValue) loadFontPreview(fontValue);
        }
      });
    }, { root: optionsRef.current, rootMargin: '64px 0px' });
    visibleOptions.forEach(option => observer.observe(option));
    return () => observer.disconnect();
  }, [filteredOptions, isOpen, loadFontPreview]);

  useLayoutEffect(() => {
    if (isOpen) selectedOptionRef.current?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, query, selected.value]);

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    // Prefer measured height so an upward-opening popup does not float when search narrows the list
    const measuredHeight = menuRef.current?.getBoundingClientRect().height;
    const menuHeight = Math.min(measuredHeight && measuredHeight > 0 ? measuredHeight : 330, window.innerHeight - 24);
    const top = rect.bottom + 4 + menuHeight <= window.innerHeight - 8
      ? rect.bottom + 4
      : Math.max(12, rect.top - menuHeight - 4);
    const width = Math.max(rect.width, 240);
    const left = Math.min(rect.left, Math.max(12, window.innerWidth - width - 12));
    setMenuPosition(prev => (
      prev.top === top && prev.left === left && prev.width === width ? prev : { top, left, width }
    ));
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
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);
    const ro = menuRef.current && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updateMenuPosition)
      : null;
    if (menuRef.current && ro) ro.observe(menuRef.current);
    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
      ro?.disconnect();
    };
  }, [enabled, groupedOptions.length, open, query, updateMenuPosition]);

  const selectFont = (font: (typeof ELEMENT_FONT_OPTIONS)[number]) => {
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
        disabled={!enabled}
        aria-haspopup="listbox"
        aria-expanded={open && enabled}
        aria-busy={fontLoading}
        onClick={() => {
          if (!enabled) return;
          setOpen(!isOpen);
        }}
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
          {tip('Failed to load Google Font', 'Googleフォントの読み込みに失敗しました')}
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
              <div className="font-picker-empty">{tip('No fonts found', '該当するフォントがありません')}</div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
