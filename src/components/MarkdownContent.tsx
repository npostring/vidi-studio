import { memo, type ReactNode } from 'react';

type MarkdownContentProps = {
  text: string;
  onNavigateHash?: (hash: string) => void;
};

const renderInlineSegments = (
  content: string,
  onNavigateHash?: (hash: string) => void,
): ReactNode[] => {
  const parts = content.split(/(\*\*.*?\*\*)/g);
  return parts.flatMap((part, j) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return [<strong key={j}>{part.slice(2, -2)}</strong>];
    }

    const linkParts = part.split(/(\[.*?\]\(.*?\))/g);
    return linkParts.map((lp, k) => {
      const m = lp.match(/\[(.*?)\]\((.*?)\)/);
      if (m) {
        const label = m[1];
        const href = m[2].trim();
        if (/^(https?:\/\/|mailto:)/i.test(href)) {
          return (
            <a key={`${j}-${k}`} href={href} target="_blank" rel="noreferrer" className="info-link">
              {label}
            </a>
          );
        }
        if (href.startsWith('#') && onNavigateHash) {
          return (
            <a
              key={`${j}-${k}`}
              href={href}
              className="info-link"
              onClick={e => {
                e.preventDefault();
                onNavigateHash(href);
              }}
            >
              {label}
            </a>
          );
        }
        if (/^[a-z0-9._/-]+\.txt$/i.test(href) && !href.includes('..')) {
          const baseUrl = import.meta.env.BASE_URL || '/';
          const resolvedHref = `${baseUrl.replace(/\/?$/, '/')}${href.replace(/^\//, '')}`;
          return (
            <a key={`${j}-${k}`} href={resolvedHref} target="_blank" rel="noreferrer" className="info-link">
              {label}
            </a>
          );
        }
        return label;
      }

      return lp.split(/(`[^`]+`)/g).map((segment, codeIndex) => (
        segment.startsWith('`') && segment.endsWith('`')
          ? <code key={`${j}-${k}-${codeIndex}`} className="terms-code">{segment.slice(1, -1)}</code>
          : segment
      ));
    });
  });
};

export const MarkdownContent = memo(function MarkdownContent({
  text,
  onNavigateHash,
}: MarkdownContentProps) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listType: 'bullet' | 'numbered' | null = null;
  let listItems: ReactNode[] = [];
  let listStartKey = 0;

  const flushList = () => {
    if (!listType || listItems.length === 0) return;
    if (listType === 'bullet') {
      blocks.push(<ul key={`ul-${listStartKey}`} className="terms-list terms-list--bullet">{listItems}</ul>);
    } else {
      blocks.push(<ol key={`ol-${listStartKey}`} className="terms-list terms-list--numbered">{listItems}</ol>);
    }
    listType = null;
    listItems = [];
  };

  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed === '') {
      flushList();
      return;
    }
    if (line.startsWith('### ') || line.startsWith('#### ')) {
      flushList();
      const Heading = line.startsWith('#### ') ? 'h4' : 'h3';
      blocks.push(
        <Heading key={i} className={`terms-${Heading}`}>
          {line.replace(/^####?\s/, '')}
        </Heading>,
      );
      return;
    }
    if (trimmed === '---') {
      flushList();
      blocks.push(<hr key={i} className="terms-hr" />);
      return;
    }

    const indentLevel = Math.min(3, Math.floor((line.match(/^\s*/)?.[0].replace(/\t/g, '  ').length ?? 0) / 2));
    if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
      if (listType !== 'bullet') {
        flushList();
        listType = 'bullet';
        listStartKey = i;
      }
      const content = trimmed.replace(/^[*-]\s/, '');
      listItems.push(
        <li key={i} className={`terms-li terms-li--bullet terms-li--depth-${indentLevel}`}>
          {renderInlineSegments(content, onNavigateHash)}
        </li>,
      );
      return;
    }

    if (/^\d+\.\s/.test(trimmed)) {
      if (listType !== 'numbered') {
        flushList();
        listType = 'numbered';
        listStartKey = i;
      }
      listItems.push(
        <li key={i} className={`terms-li terms-li--numbered terms-li--depth-${indentLevel}`}>
          {renderInlineSegments(trimmed, onNavigateHash)}
        </li>,
      );
      return;
    }

    flushList();
    blocks.push(
      <p key={i} className="terms-p">
        {renderInlineSegments(line, onNavigateHash)}
      </p>,
    );
  });

  flushList();
  return <>{blocks}</>;
});
