import { lazy, Suspense } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { EmojiStyle } from 'emoji-picker-react';
import { ColorPalette } from './ColorPalette';
import changelogMarkdownJa from '../../CHANGELOG.md?raw';
import changelogMarkdownEn from '../../CHANGELOG_EN.md?raw';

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

function renderMarkdownish(text: string) {
  return text.split('\n').map((line, i) => {
    if (line.startsWith('### ') || line.startsWith('#### ')) {
      const Heading = line.startsWith('#### ') ? 'h4' : 'h3';
      return <Heading key={i} className={`terms-${Heading}`}>{line.replace(/^####?\s/, '')}</Heading>;
    }
    if (line.trim() === '---') {
      return <hr key={i} className="terms-hr" />;
    }

    let content = line;
    let isBullet = false;
    let isNumbered = false;
    const indentLevel = Math.min(3, Math.floor((line.match(/^\s*/)?.[0].replace(/\t/g, '  ').length ?? 0) / 2));
    // Bullet or numbered list detection
    if (line.trim().startsWith('* ') || line.trim().startsWith('- ')) {
      content = line.trim().replace(/^[*-]\s/, '');
      isBullet = true;
    } else if (line.trim().match(/^\d+\.\s/)) {
      isNumbered = true;
    }

    // Bold processing: **text** -> <strong>text</strong>
    const parts = content.split(/(\*\*.*?\*\*)/g);
    const elements = parts.flatMap((part, j) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return [<strong key={j}>{part.slice(2, -2)}</strong>];
      }
      
      // Link processing: [text](url)
      const linkParts = part.split(/(\[.*?\]\(.*?\))/g);
      return linkParts.map((lp, k) => {
        const m = lp.match(/\[(.*?)\]\((.*?)\)/);
        if (m) {
          const href = m[2].trim();
          if (/^(https?:\/\/|mailto:)/i.test(href)) {
            return <a key={`${j}-${k}`} href={href} target="_blank" rel="noreferrer" className="info-link">{m[1]}</a>;
          }
          return m[1];
        }
        return lp.split(/(`[^`]+`)/g).map((segment, codeIndex) => (
          segment.startsWith('`') && segment.endsWith('`')
            ? <code key={`${j}-${k}-${codeIndex}`} className="terms-code">{segment.slice(1, -1)}</code>
            : segment
        ));
      });
    });

    if (isBullet) {
      return <li key={i} className={`terms-li terms-li--bullet terms-li--depth-${indentLevel}`}>{elements}</li>;
    }
    if (isNumbered) {
      return <li key={i} className={`terms-li terms-li--numbered terms-li--depth-${indentLevel}`}>{elements}</li>;
    }

    return <p key={i} className="terms-p">{elements}</p>;
  });
}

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
}) => (
  <div className="app-modal-overlay" onClick={onClose}>
    <div className={cardClassName ? `app-modal-card ${cardClassName}` : 'app-modal-card'} onClick={e => e.stopPropagation()}>
      <div className="app-modal-header">
        <h2 className="app-modal-title">{title}</h2>
        <button className="app-modal-close" onClick={onClose} aria-label={closeLabel}>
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

export function FloatingOverlays({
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
  const infoModal = infoTermsModalOpen
    ? { title: infoTermsTitle, body: infoTermsBody, close: () => setInfoTermsModalOpen(false) }
    : privacyPolicyModalOpen
      ? { title: privacyPolicyTitle, body: privacyPolicyBody, close: () => setPrivacyPolicyModalOpen(false) }
      : null;

  return (
    <>
      {colorPickerTrack !== null && colorPickerPos && (
        <div
          className="color-popup color-popup--floating"
          style={{ left: colorPickerPos.x, top: colorPickerPos.y }}
          onClick={e => e.stopPropagation()}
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
        </div>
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
          {renderMarkdownish(infoModal.body)}
        </ModalDialog>
      )}
      {changelogModalOpen && (
        <ModalDialog
          title={changelogTitle}
          closeLabel={tip('Close', '閉じる')}
          cardClassName="app-modal-card--changelog"
          onClose={() => setChangelogModalOpen(false)}
        >
          {renderMarkdownish(getChangelogBody(uiLang))}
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
}
