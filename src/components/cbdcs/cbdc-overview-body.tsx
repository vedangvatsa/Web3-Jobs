import { Fragment } from 'react';
import { buildCbdcOverviewMarkdown } from '@/lib/cbdc-display';
import { parseCbdcOverviewBlocks } from '@/lib/cbdc-overview-format';
import type { CbdcProfile } from '@/types';

const LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

function safeHttpHref(url: string): string | undefined {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

function renderRichInlineText(text: string) {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  LINK_RE.lastIndex = 0;

  while ((match = LINK_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const label = match[1];
    const href = safeHttpHref(match[2]);
    if (href) {
      nodes.push(
        <a
          key={`${match.index}-${href}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground transition-colors"
        >
          {label}
        </a>
      );
    } else {
      nodes.push(label);
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes.map((node, i) => <Fragment key={i}>{node}</Fragment>);
}

export function CbdcOverviewBody({ cbdc }: { cbdc: CbdcProfile }) {
  const markdown = buildCbdcOverviewMarkdown(cbdc);
  const { introParagraphs, sections } = parseCbdcOverviewBlocks(markdown);

  return (
    <div className="space-y-8 text-[15px] leading-7 text-muted-foreground">
      {introParagraphs.length > 0 && (
        <div className="space-y-4">
          {introParagraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 56)}>{renderRichInlineText(paragraph)}</p>
          ))}
        </div>
      )}

      {sections.map((section) => (
        <section key={section.heading} className="space-y-3 border-t border-border/50 pt-6 first:border-t-0 first:pt-0">
          <h3 className="text-lg font-semibold tracking-tight text-foreground">{section.heading}</h3>
          <div className="space-y-4">
            {section.paragraphs.map((paragraph) => (
              <p key={`${section.heading}-${paragraph.slice(0, 40)}`}>{renderRichInlineText(paragraph)}</p>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}