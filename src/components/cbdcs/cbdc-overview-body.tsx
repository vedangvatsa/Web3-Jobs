import { buildCbdcOverviewMarkdown } from '@/lib/cbdc-display';
import { parseCbdcOverviewBlocks } from '@/lib/cbdc-overview-format';
import type { CbdcProfile } from '@/types';

export function CbdcOverviewBody({ cbdc }: { cbdc: CbdcProfile }) {
  const markdown = buildCbdcOverviewMarkdown(cbdc);
  const { introParagraphs, sections } = parseCbdcOverviewBlocks(markdown);

  return (
    <div className="space-y-6 text-sm leading-relaxed text-muted-foreground">
      {introParagraphs.length > 0 && (
        <div className="space-y-3">
          {introParagraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 56)}>{paragraph}</p>
          ))}
        </div>
      )}

      {sections.map((section) => (
        <section key={section.heading} className="space-y-2.5">
          <h3 className="text-base font-semibold tracking-tight text-foreground">{section.heading}</h3>
          <div className="space-y-3">
            {section.paragraphs.map((paragraph) => (
              <p key={`${section.heading}-${paragraph.slice(0, 40)}`}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}