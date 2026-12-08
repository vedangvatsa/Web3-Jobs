import slugTypesJson from '../../content/slug-types.json';
import legacyGrantSlugsJson from '../../content/grants/legacy-slugs.json';
import legacyKolSlugsJson from '../../content/kols/legacy-slugs.json';
import legacyArchiveJson from '../../content/legacy-slugs-archive.json';
import jobsRuntimeJson from '../../content/jobs-runtime.json';
import investorsRuntimeJson from '../../content/investors-runtime.json';
import kolsRuntimeJson from '../../content/kols-runtime.json';
import type { Job } from '@/types';
import { getPopupSlugs } from '@/lib/popups';
import { resolveLearnRoute } from '@/lib/learn-routes';
import { hasLiveJobRootOwner } from '@/lib/job-root-ownership';
import type { ArchivedSlugRecord } from '@/lib/job-guides';

export type SlugType = 'event' | 'company' | 'popup' | 'glossary' | 'resource' | 'article' | 'job' | 'learn' | 'grant' | 'api' | 'cbdc' | 'investor' | 'kol';

type SlugTypesData = {
  events: string[];
  companies: string[];
  glossary: string[];
  resources: string[];
  articles: string[];
  popups: string[];
  grants?: string[];
  apis?: string[];
  cbdcs?: string[];
};

const data = (slugTypesJson as SlugTypesData) || {
  events: [],
  companies: [],
  glossary: [],
  resources: [],
  articles: [],
  popups: [],
  grants: [],
  apis: [],
  cbdcs: [],
};

const eventSet = new Set(data.events);
const companySet = new Set(data.companies);
const popupSet = new Set([...(data.popups ?? []), ...getPopupSlugs()].map((s) => s.toLowerCase().trim()));
const glossarySet = new Set(data.glossary);
const resourceSet = new Set(data.resources);
const articleSet = new Set(data.articles);
const grantSet = new Set((data.grants ?? []).map((s) => s.toLowerCase().trim()));
const apiSet = new Set((data.apis ?? []).map((s) => s.toLowerCase().trim()));
const cbdcSet = new Set((data.cbdcs ?? []).map((s) => s.toLowerCase().trim()));
const legacyGrantSlugSet = new Set(
  Object.keys(legacyGrantSlugsJson as Record<string, string>).map((s) => s.toLowerCase().trim()),
);
const legacyKolSlugSet = new Set(
  Object.keys(legacyKolSlugsJson as Record<string, string>).map((s) => s.toLowerCase().trim()),
);
const legacyKolTargetSet = new Set(
  Object.values(legacyKolSlugsJson as Record<string, string>).map((s) => s.toLowerCase().trim()),
);

const legacyArchive = legacyArchiveJson as Record<string, ArchivedSlugRecord>;
const legacyJobSlugSet = new Set(
  Object.keys(legacyArchive).map((s) => s.toLowerCase().trim()),
);
const investorSlugSet = new Set(
  (Array.isArray(investorsRuntimeJson) ? investorsRuntimeJson : []).map((inv: { slug?: string }) => (inv.slug || '').toLowerCase().trim()).filter(Boolean),
);
const kolSlugSet = new Set(
  (Array.isArray(kolsRuntimeJson) ? kolsRuntimeJson : []).map((kol: { slug?: string }) => (kol.slug || '').toLowerCase().trim()).filter(Boolean),
);

export function classifySlug(slug: string): SlugType {
  const norm = slug.toLowerCase().trim();
  if (resolveLearnRoute(norm)) return 'learn';
  if (eventSet.has(norm)) return 'event';
  if (companySet.has(norm)) return 'company';
  if (popupSet.has(norm)) return 'popup';
  if (cbdcSet.has(norm)) return 'cbdc';
  // An archive reservation alone cannot shadow published content. Keep job
  // precedence only while its canonical posting or identity-verified alias resolves.
  if (legacyJobSlugSet.has(norm) && (
    (!glossarySet.has(norm) && !resourceSet.has(norm) && !articleSet.has(norm))
    || hasLiveJobRootOwner(norm, legacyArchive[norm], jobsRuntimeJson as Job[])
  )) return 'job';
  if (glossarySet.has(norm)) return 'glossary';
  if (resourceSet.has(norm)) return 'resource';
  if (articleSet.has(norm)) return 'article';
  if (grantSet.has(norm) || legacyGrantSlugSet.has(norm)) return 'grant';
  if (apiSet.has(norm)) return 'api';
  if (investorSlugSet.has(norm)) return 'investor';
  if (kolSlugSet.has(norm) || legacyKolTargetSet.has(norm) || legacyKolSlugSet.has(norm)) return 'kol';
  return 'job';
}
