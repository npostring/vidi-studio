import { createPortal } from 'react-dom';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ELEMENT_FONT_CATEGORIES,
  ELEMENT_FONT_OPTIONS,
  ensureGoogleFontStylesheet,
  getElementFontFamily,
  getElementFontName,
  getElementFontOption,
} from '../core/engine/elementFonts';
import type { ElementFontFamily } from '../core/engine/renderOptions';

type FontPickerProps = {
  tip: (en: string, ja: string) => string;
  value?: ElementFontFamily;
  onChange: (value: ElementFontFamily) => void;
};

export function FontPicker({ tip, value, onChange }: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [loadedGoogleFonts, setLoadedGoogleFonts] = useState<string[]>([]);
  const [pendingFont, setPendingFont] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0, width: 0 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionsRef = useRef<HTMLDivElement | null>(null);
  const selectedOptionRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef(new Map<string, HTMLButtonElement>());
  const previewFontLoads = useRef(new Map<string, Promise<void>>());
  const loadedFontSet = useRef(new Set<string>());
  const selected = getElementFontOption(value);
  const fontLoading = selected.source === 'google'
    && (pendingFont === selected.value || !loadedGoogleFonts.includes(selected.value));
  const filteredOptions = ELEMENT_FONT_OPTIONS.filter(option => (
    option.label.toLowerCase().includes(query.trim().toLowerCase())
  ));
  const groupedOptions = ELEMENT_FONT_CATEGORIES.map(category => ({
    category,
    options: filteredOptions.filter(option => option.category === category),
  })).filter(group => group.options.length > 0);

  const loadFontPreview = useCallback((value: string) => {
    const font = getElementFontOption(value);
    if (font.source !== 'google' || loadedFontSet.current.has(font.value)) return;
    const existing = previewFontLoads.current.get(font.value);
    if (existing) return;
    const load = ensureGoogleFontStylesheet([font.value])
      .then(() => document.fonts?.load(`400 24px "${getElementFontName(font.value)}"`, 'VIDI あAa'))
      .catch(() => undefined)
      .then(() => {
        loadedFontSet.current.add(font.value);
        setLoadedGoogleFonts(fonts => fonts.includes(font.value) ? fonts : [...fonts, font.value]);
      });
    previewFontLoads.current.set(font.value, load);
  }, []);

  useEffect(() => {
    const font = getElementFontOption(value);
    if (font.source !== 'google' || typeof document === 'undefined' || !document.fonts) return undefined;

    let cancelled = false;
    let timeoutId: number | undefined;
    const startedAt = performance.now();
    void ensureGoogleFontStylesheet([value])
      .then(() => document.fonts.load(`600 32px "${getElementFontName(value)}"`, 'VIDI あAa'))
      .catch(() => undefined)
      .finally(() => {
        if (cancelled) return;
        const finish = () => {
          loadedFontSet.current.add(font.value);
          setLoadedGoogleFonts(fonts => fonts.includes(font.value) ? fonts : [...fonts, font.value]);
          setPendingFont(current => current === font.value ? null : current);
        };
        timeoutId = window.setTimeout(finish, Math.max(0, 500 - (performance.now() - startedAt)));
      });

    return () => {
      cancelled = true;
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [value]);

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

  useEffect(() => {
    if (!open) return undefined;
    updateMenuPosition();
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const reposition = () => updateMenuPosition();
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, updateMenuPosition]);

  const selectFont = (font: typeof ELEMENT_FONT_OPTIONS[number]) => {
    setPendingFont(font.source === 'google' && font.value !== selected.value ? font.value : null);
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
      >
        <span className="font-picker-value" style={{ fontFamily: getElementFontFamily(value) }}>{selected.label}</span>
        {fontLoading ? <span className="font-picker-loading" aria-label={tip('Loading font', 'フォントを読み込み中')} /> : (
          <svg className="font-picker-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="m5 8 7 7 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      {open && createPortal(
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
                    <span style={{ fontFamily: getElementFontFamily(font.value) }}>{font.label}</span>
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
