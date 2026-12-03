/**
 * Minimal, safe Markdown renderer for bundled articles (src/data/blogData.ts).
 * Produces React elements only — no raw HTML is injected.
 *
 * Supports: ## / ### headings (with optional {#anchor-id}), paragraphs,
 * - / * bullet lists, 1. numbered lists, > blockquotes, --- rules,
 * **bold**, *italic*, `code` and [links](https://… or /path).
 */
import React from 'react';

export const slugifyHeading = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_-]+/g, '-');

/** Splits "Heading text {#custom-id}" into text and id. */
export const parseHeading = (raw: string) => {
  const m = raw.match(/^(.*?)\s*\{#([\w-]+)\}\s*$/);
  const text = (m ? m[1] : raw).replace(/\*\*/g, '').trim();
  return { text, id: m ? m[2] : slugifyHeading(text) };
};

/** Headings (level 2 and 3) found in Markdown content, for a table of contents. */
export const markdownHeadings = (md: string) =>
  md
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^#{2,3}\s/.test(l))
    .map((l) => ({ level: l.startsWith('### ') ? 3 : 2, ...parseHeading(l.replace(/^#{2,3}\s+/, '')) }))
    .map(({ level, text, id }) => ({ level, title: text, id }));

const safeHref = (href: string) => (/^(https?:\/\/|\/|#|mailto:)/i.test(href) ? href : undefined);

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyPrefix}-${i++}`;
    if (tok.startsWith('**')) out.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={key}>{tok.slice(1, -1)}</code>);
    else if (tok.startsWith('[')) {
      const lm = tok.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/)!;
      const href = safeHref(lm[2]);
      const external = href?.startsWith('http');
      out.push(
        href ? (
          <a key={key} href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
            {lm[1]}
          </a>
        ) : (
          lm[1]
        )
      );
    } else out.push(<em key={key}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export const MarkdownContent: React.FC<{ content: string; className?: string }> = ({ content, className = '' }) => {
  const blocks = content.replace(/\r\n/g, '\n').trim().split(/\n\s*\n/);
  return (
    <div className={className}>
      {blocks.map((block, bi) => {
        const t = block.trim();
        const k = `b${bi}`;
        if (!t) return null;
        if (/^-{3,}$/.test(t)) return <hr key={k} />;
        if (t.startsWith('### ')) {
          const { text, id } = parseHeading(t.slice(4));
          return (
            <h3 key={k} id={id}>
              {text}
            </h3>
          );
        }
        if (t.startsWith('## ')) {
          const { text, id } = parseHeading(t.slice(3));
          return (
            <h2 key={k} id={id}>
              {text}
            </h2>
          );
        }
        const lines = t.split('\n').map((l) => l.trim());
        if (lines.every((l) => l.startsWith('>'))) {
          return <blockquote key={k}>{renderInline(lines.map((l) => l.replace(/^>\s?/, '')).join(' '), k)}</blockquote>;
        }
        if (lines.every((l) => /^[-*]\s/.test(l))) {
          return (
            <ul key={k}>
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.replace(/^[-*]\s+/, ''), `${k}-${li}`)}</li>
              ))}
            </ul>
          );
        }
        if (lines.every((l) => /^\d+\.\s/.test(l))) {
          return (
            <ol key={k}>
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.replace(/^\d+\.\s+/, ''), `${k}-${li}`)}</li>
              ))}
            </ol>
          );
        }
        return <p key={k}>{renderInline(lines.join(' '), k)}</p>;
      })}
    </div>
  );
};
