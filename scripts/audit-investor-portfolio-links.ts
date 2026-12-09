/**
 * Audits investor notable-portfolio chips against resolvePortfolioCompanySlug.
 * Writes content/investor-portfolio-link-gaps.json (unlinked + newly linkable).
 */
import * as fs from 'fs';
import * as path from 'path';
import {
  isLinkableEmployerSlug,
  resolvePortfolioCompanySlugDetails,
} from '../src/lib/portfolio-company-slug';

type InvestorRow = {
  slug: string;
  name: string;
  portfolioCompanies?: Array<{ name: string; companySlug?: string }>;
};

const ROOT = process.cwd();
const investors = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'content/investors-runtime.json'), 'utf8'),
) as InvestorRow[];

type GapRow = {
  investorSlug: string;
  investorName: string;
  portfolioName: string;
  storedCompanySlug: string | null;
  storedLinkable: boolean;
  suggestedSlug: string | null;
  matchKind: string;
  uiWouldLinkBeforeFix: boolean;
  uiWouldLinkAfterFix: boolean;
  noSiteEmployer: boolean;
};

const gaps: GapRow[] = [];
const newlyLinkable: GapRow[] = [];
let totalPortfolio = 0;
let linkedBefore = 0;
let linkedAfter = 0;

for (const inv of investors) {
  for (const item of inv.portfolioCompanies ?? []) {
    totalPortfolio += 1;
    const stored = item.companySlug?.toLowerCase().trim() || null;
    const storedLinkable = Boolean(stored && isLinkableEmployerSlug(stored));
    const { slug: suggestedSlug, kind } = resolvePortfolioCompanySlugDetails(item);
    const uiBefore = storedLinkable;
    const uiAfter = Boolean(suggestedSlug);
    if (uiBefore) linkedBefore += 1;
    if (uiAfter) linkedAfter += 1;

    const row: GapRow = {
      investorSlug: inv.slug,
      investorName: inv.name,
      portfolioName: item.name,
      storedCompanySlug: stored,
      storedLinkable,
      suggestedSlug,
      matchKind: kind,
      uiWouldLinkBeforeFix: uiBefore,
      uiWouldLinkAfterFix: uiAfter,
      noSiteEmployer: !suggestedSlug,
    };

    if (!uiAfter) {
      gaps.push(row);
    } else if (!uiBefore) {
      newlyLinkable.push(row);
    }
  }
}

const out = {
  generatedAt: new Date().toISOString(),
  totals: {
    portfolioEntries: totalPortfolio,
    linkedBeforeStoredSlugOnly: linkedBefore,
    linkedAfterResolver: linkedAfter,
    newlyLinkableCount: newlyLinkable.length,
    unlinkedCount: gaps.length,
  },
  newlyLinkable,
  unlinked: gaps,
};

const outPath = path.join(ROOT, 'content/investor-portfolio-link-gaps.json');
fs.writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`);

console.log(JSON.stringify(out.totals, null, 2));
console.log(`Wrote ${outPath}`);
const coindcx = newlyLinkable.find((r) => r.investorSlug === 'coindcx-vc' && /bitoasis/i.test(r.portfolioName));
if (coindcx) {
  console.log('coindcx-vc BitOasis:', coindcx);
}