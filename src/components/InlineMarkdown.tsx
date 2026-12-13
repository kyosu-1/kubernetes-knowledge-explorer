import { Fragment, type ReactNode } from 'react';

interface InlineMarkdownProps {
  text: string;
  highlight?: string;
}

function renderWithHighlight(text: string, query?: string): ReactNode {
  const q = query?.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? <mark key={idx}>{part}</mark> : part
  );
}

/**
 * Lightweight inline Markdown renderer for official docs & notes:
 * supports `code`, **bold**, _italic_ / *italic*, and (https://...) links while preserving search highlights.
 */
export function InlineMarkdown({ text, highlight }: InlineMarkdownProps) {
  // Tokenize inline code, bold, italic, and bare URLs
  const tokenRegex =
    /(`[^`]+`|\*\*[^*]+\*\*|(?<![\w/])_[^_\n]+_(?![\w])|(?<![\w*])\*[^*\n]+\*(?![\w*])|https?:\/\/[^\s)]+)/g;

  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <Fragment key={key++}>
          {renderWithHighlight(text.slice(lastIndex, match.index), highlight)}
        </Fragment>
      );
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key++} className="inline-code">
          {renderWithHighlight(token.slice(1, -1), highlight)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++}>
          {renderWithHighlight(token.slice(2, -2), highlight)}
        </strong>
      );
    } else if (
      (token.startsWith('_') && token.endsWith('_')) ||
      (token.startsWith('*') && token.endsWith('*'))
    ) {
      nodes.push(
        <em key={key++}>
          {renderWithHighlight(token.slice(1, -1), highlight)}
        </em>
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      nodes.push(
        <a key={key++} href={token} target="_blank" rel="noreferrer" className="inline-url">
          {renderWithHighlight(token, highlight)}
        </a>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(
      <Fragment key={key++}>
        {renderWithHighlight(text.slice(lastIndex), highlight)}
      </Fragment>
    );
  }

  return <>{nodes}</>;
}
