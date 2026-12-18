import { lazy, memo, Suspense, useEffect, useId, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { EmojiStyle } from 'emoji-picker-react';
import changelogMarkdownJa from '../../CHANGELOG.md?raw';
import changelogMarkdownEn from '../../CHANGELOG_EN.md?raw';
import { AnchoredColorPopup } from './AnchoredColorPopup';
import { ColorPalette } from './ColorPalette';
import { MarkdownContent } from './MarkdownContent';

const EmojiPicker = lazy(async () => {
  const mod = await import('emoji-picker-react');
  return { default: mod.default };
});

const getChangelogBody = (uiLang: 'ja' | 'en') => {
  const markdown = uiLang === 'ja' ? changelogMarkdownJa : changelogMarkdownEn;
  const heading = uiLang === 'ja' ? '## 日本語' : '## English';
  const start = markdown.indexOf(heading);
  if (start < 0) return markdown;
  return markdown.slice(start + heading.length).trim();
};

const ModalDialog = ({
  title,
  closeLabel,
  cardClassName,
  onClose,
  children,
}: {
  title: string | null;
  closeLabel: string;
  cardClassName?: string;
  onClose: () => void;
  children: ReactNode;
}) => {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousActive = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      if (previousActive && document.contains(previousActive)) {
        previousActive.focus();
      }
    };
  }, []);

  return (
    <div className="app-modal-overlay" onClick={onClose}>
      <div
        className={cardClassName ? `app-modal-card ${cardClassName}` : 'app-modal-card'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        onClick={e => e.stopPropagation()}
      >
        <div className="app-modal-header">
          <h2 id={titleId} className="app-modal-title">{title}</h2>
          <button
            ref={closeBtnRef}
            type="button"
            className="app-modal-close"
            onClick={onClose}
            aria-label={closeLabel}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="13.5" y1="4.5" x2="4.5" y2="13.5" />
              <line x1="4.5" y1="4.5" x2="13.5" y2="13.5" />
            </svg>
          </button>
        </div>
        <div className="app-modal-body">
          {children}
        </div>
      </div>
    </div>
  );
};

type FloatingOverlaysProps = {
  colorPickerTrack: number | null;
  colorPickerPos: { x: number; y: number } | null;
  colorPickerPalette: number[];
  customColorSlots: Array<number | null>;
  saveCustomColor: (slot: number, color: number | null) => void;
  setTrackColor: (trackId: number, color: number) => void;
  setColorPickerTrack: (value: number | null) => void;
  setColorPickerPos: (value: { x: number; y: number } | null) => void;
  trackColorAdvancedOpen: boolean;
  setTrackColorAdvancedOpen: (value: boolean | ((prev: boolean) => boolean)) => void;
  getResolvedTrackSetting: (trackId: number, fallbackVisualIndex?: number) => { color: number };
  markerEmojiPickerOpen: boolean;
  markerEmojiPickerPos: { x: number; y: number } | null;
  markerEmojiPickerRef: RefObject<HTMLDivElement | null>;
  tip: (en: string, ja: string) => string;
  onSelectEmoji: (emoji: string) => void;
  statusMessage: string;
  infoTermsModalOpen: boolean;
  setInfoTermsModalOpen: (value: boolean) => void;
  infoTermsTitle: string;
  infoTermsBody: string;
  privacyPolicyModalOpen: boolean;
  setPrivacyPolicyModalOpen: (value: boolean) => void;
  privacyPolicyTitle: string;
  privacyPolicyBody: string;
  uiLang: 'ja' | 'en';
  changelogModalOpen: boolean;
  setChangelogModalOpen: (value: boolean) => void;
  changelogTitle: string;
  errorDialogOpen: boolean;
  setErrorDialogOpen: (value: boolean) => void;
  errorDialogTitle: string;
  errorDialogMessage: string | null;
  errorDialogDetails: string | null;
  errorDialogDetailsLabel: string;
  errorDialogCloseLabel: string;
};

export const FloatingOverlays = memo(function FloatingOverlays({
  colorPickerTrack,
  colorPickerPos,
  colorPickerPalette,
  customColorSlots,
  saveCustomColor,
  setTrackColor,
  setColorPickerTrack,
  setColorPickerPos,
  trackColorAdvancedOpen,
  setTrackColorAdvancedOpen,
  getResolvedTrackSetting,
  markerEmojiPickerOpen,
  markerEmojiPickerPos,
  markerEmojiPickerRef,
  tip,
  onSelectEmoji,
  statusMessage,
  infoTermsModalOpen,
  setInfoTermsModalOpen,
  infoTermsTitle,
  infoTermsBody,
  privacyPolicyModalOpen,
  setPrivacyPolicyModalOpen,
  privacyPolicyTitle,
  privacyPolicyBody,
  uiLang,
  changelogModalOpen,
  setChangelogModalOpen,
  changelogTitle,
  errorDialogOpen,
  setErrorDialogOpen,
  errorDialogTitle,
  errorDialogMessage,
  errorDialogDetails,
  errorDialogDetailsLabel,
  errorDialogCloseLabel,
}: FloatingOverlaysProps) {
  const clearLegalHash = () => {
    if (typeof window === 'undefined') return;
    if (window.location.hash === '#terms' || window.location.hash === '#privacy') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  };

  const infoModal = infoTermsModalOpen
    ? {
        title: infoTermsTitle,
        body: infoTermsBody,
        close: () => {
          setInfoTermsModalOpen(false);
          clearLegalHash();
        },
      }
    : privacyPolicyModalOpen
      ? {
          title: privacyPolicyTitle,
          body: privacyPolicyBody,
          close: () => {
            setPrivacyPolicyModalOpen(false);
            clearLegalHash();
          },
        }
      : null;

  const handleNavigateHash = (hash: string) => {
    if (hash === '#privacy') {
      setInfoTermsModalOpen(false);
      setPrivacyPolicyModalOpen(true);
    } else if (hash === '#terms') {
      setPrivacyPolicyModalOpen(false);
      setInfoTermsModalOpen(true);
    }
  };

  return (
    <>
      {colorPickerTrack !== null && colorPickerPos && (
        <AnchoredColorPopup
          anchorPoint={colorPickerPos}
          className="color-popup color-popup--floating"
          placement="below"
        >
          <ColorPalette
            tip={tip}
            palette={colorPickerPalette}
            currentColor={getResolvedTrackSetting(colorPickerTrack).color}
            customColorSlots={customColorSlots}
            onSelectColor={color => {
              setTrackColor(colorPickerTrack, color);
              setColorPickerTrack(null);
              setColorPickerPos(null);
              setTrackColorAdvancedOpen(false);
            }}
            saveCustomColor={saveCustomColor}
            customColorAdvancedOpen={trackColorAdvancedOpen}
            setCustomColorAdvancedOpen={setTrackColorAdvancedOpen}
            colorLabel="Track color"
          />
        </AnchoredColorPopup>
      )}
      {markerEmojiPickerOpen && markerEmojiPickerPos && (
        <div
          className="marker-emoji-picker marker-emoji-picker--floating"
          style={{ left: markerEmojiPickerPos.x, top: markerEmojiPickerPos.y }}
          ref={markerEmojiPickerRef}
          role="menu"
          aria-label={tip('Marker emoji picker', 'マーカー絵文字ピッカー')}
          onClick={e => e.stopPropagation()}
        >
          <Suspense fallback={<div className="emoji-picker-loading">{tip('Loading emoji picker...', '絵文字ピッカーを読み込み中...')}</div>}>
            <EmojiPicker
              onEmojiClick={(emojiData) => onSelectEmoji(emojiData.emoji)}
              emojiStyle={'native' as EmojiStyle}
              autoFocusSearch
              lazyLoadEmojis
              searchPlaceholder={tip('Search emoji...', '絵文字を検索')}
              previewConfig={{ showPreview: false }}
              skinTonesDisabled
              width={320}
              height={360}
            />
          </Suspense>
        </div>
      )}
      {infoModal && (
        <ModalDialog
          title={infoModal.title}
          closeLabel={tip('Close', '閉じる')}
          onClose={infoModal.close}
        >
          <MarkdownContent text={infoModal.body} onNavigateHash={handleNavigateHash} />
        </ModalDialog>
      )}
      {changelogModalOpen && (
        <ModalDialog
          title={changelogTitle}
          closeLabel={tip('Close', '閉じる')}
          cardClassName="app-modal-card--changelog"
          onClose={() => setChangelogModalOpen(false)}
        >
          <MarkdownContent text={getChangelogBody(uiLang)} onNavigateHash={handleNavigateHash} />
        </ModalDialog>
      )}
      {errorDialogOpen && (
        <ModalDialog
          title={errorDialogTitle}
          closeLabel={errorDialogCloseLabel}
          cardClassName="app-modal-card--error"
          onClose={() => setErrorDialogOpen(false)}
        >
          <p className="error-modal-summary">{errorDialogMessage ?? ''}</p>
          {errorDialogDetails && (
            <details className="error-modal-details">
              <summary>{errorDialogDetailsLabel}</summary>
              <pre className="error-modal-message">{errorDialogDetails}</pre>
            </details>
          )}
        </ModalDialog>
      )}
      <span className="status-hidden" aria-live="polite">{statusMessage}</span>
    </>
  );
});
