import slugTypes from '../../content/slug-types.json';
import legacyGrantSlugsJson from '../../content/grants/legacy-slugs.json';
import legacyKolSlugsJson from '../../content/kols/legacy-slugs.json';
import investorsRuntimeJson from '../../content/investors-runtime.json';
import kolsRuntimeJson from '../../content/kols-runtime.json';
import { isKnownJobPath } from './job-age-path';
import { normalizeJobAgePath } from './job-age-page-cache';
import { stripSocialPathSuffix } from './social-share';

const knownSlugs = new Set<string>(Object.values(slugTypes).flat().map(slug => slug.toLowerCase()));
const legacyGrantSlugs = new Set(
  Object.keys(legacyGrantSlugsJson as Record<string, string>).map((slug) => slug.toLowerCase()),
);
const legacyKolSlugs = new Set(
  Object.keys(legacyKolSlugsJson as Record<string, string>).map((slug) => slug.toLowerCase()),
);
const investorSlugs = new Set(
  (Array.isArray(investorsRuntimeJson) ? investorsRuntimeJson : [])
    .map((inv: { slug?: string }) => (inv.slug ? inv.slug.toLowerCase() : ''))
    .filter(Boolean),
);
const kolSlugs = new Set(
  (Array.isArray(kolsRuntimeJson) ? kolsRuntimeJson : [])
    .map((kol: { slug?: string }) => (kol.slug ? kol.slug.toLowerCase() : ''))
    .filter(Boolean),
);

// classifySlug defaults to "job", including slugs that have never existed.
export function isMissingRootPagePath(pathname: string): boolean {
  const path = stripSocialPathSuffix(normalizeJobAgePath(pathname));
  if (!/^\/[^/]+$/.test(path)) return false;
  const slug = path.slice(1).toLowerCase();
  return !knownSlugs.has(slug) && !legacyGrantSlugs.has(slug) && !legacyKolSlugs.has(slug) && !investorSlugs.has(slug) && !kolSlugs.has(slug) && !isKnownJobPath(path);
}
