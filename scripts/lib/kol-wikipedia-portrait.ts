const UA = 'HashtagWeb3-KOL-Avatar/1.0 (+https://hashtagweb3.com)';

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) return null;
  return res.json();
}

function nameMatchesTitle(name: string, title: string): boolean {
  const parts = name
    .toLowerCase()
    .replace(/\./g, '')
    .split(/\s+/)
    .filter((p) => p.length > 1);
  const titleLow = title.toLowerCase();
  return parts.length > 0 && parts.every((p) => titleLow.includes(p));
}

function orgTokens(org: string | undefined): string[] {
  if (!org?.trim()) return [];
  return org
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 3 && !['founder', 'capital', 'ventures', 'partners', 'management', 'global'].includes(t));
}

export async function wikipediaExtract(title: string): Promise<{ extract: string; url: string } | null> {
  const enc = encodeURIComponent(title.replace(/ /g, '_'));
  const api = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${enc}&format=json&origin=*`;
  const data = (await fetchJson(api)) as {
    query?: { pages?: Record<string, { extract?: string; title?: string; missing?: string }> };
  };
  const page = data?.query?.pages && Object.values(data.query.pages)[0];
  if (!page || page.missing || !page.extract || page.extract.length < 40) return null;
  return { extract: page.extract.trim(), url: `https://en.wikipedia.org/wiki/${enc}` };
}

/** Require a distinctive org token in the encyclopedia text to avoid homonym portraits. */
export function biographyMatchesOrg(extract: string, title: string, org?: string): boolean {
  const tokens = orgTokens(org);
  if (tokens.length === 0) return false;
  const hay = `${title} ${extract}`.toLowerCase();
  return tokens.some((t) => hay.includes(t));
}

/** Stable Wikimedia Commons / Wikipedia thumbnail URL for a person's page image, if found. */
export async function fetchWikipediaPortraitUrl(
  name: string,
  context?: string,
  options?: { requireOrgMatch?: boolean },
): Promise<{ imageUrl: string; sourceUrl: string } | null> {
  const requireOrg = options?.requireOrgMatch ?? Boolean(context?.trim());
  const queries = [`${name} ${context ?? ''}`.trim(), `${name} ${context ?? ''} cryptocurrency`.trim()].filter(Boolean);
  for (const q of queries) {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=5&prop=pageimages&piprop=thumbnail&pithumbsize=400&format=json&origin=*`;
    const data = (await fetchJson(searchUrl)) as {
      query?: { pages?: Record<string, { title?: string; thumbnail?: { source?: string } }> };
    };
    const pages = data?.query?.pages ?? {};
    for (const page of Object.values(pages)) {
      if (!page.title || !page.thumbnail?.source) continue;
      if (!nameMatchesTitle(name, page.title)) continue;
      const ex = await wikipediaExtract(page.title);
      if (requireOrg && context && (!ex || !biographyMatchesOrg(ex.extract, page.title, context))) continue;
      const imageUrl = page.thumbnail.source.split('?')[0];
      const thumbHost = imageUrl.startsWith('https://upload.wikimedia.org/') || imageUrl.startsWith('https://thumb.wikimedia.org/');
      if (!thumbHost) continue;
      const enc = encodeURIComponent(page.title.replace(/ /g, '_'));
      return { imageUrl, sourceUrl: ex?.url ?? `https://en.wikipedia.org/wiki/${enc}` };
    }
  }
  return null;
}

export async function fetchWikidataPortraitUrl(name: string): Promise<{ imageUrl: string; sourceUrl: string } | null> {
  const searchUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(name)}&language=en&limit=5&format=json&origin=*`;
  const data = (await fetchJson(searchUrl)) as {
    search?: Array<{ id?: string; label?: string }>;
  };
  const nameLow = name.toLowerCase();
  for (const ent of data?.search ?? []) {
    if (!ent.id || !ent.label) continue;
    const labelLow = ent.label.toLowerCase();
    if (labelLow !== nameLow && !nameLow.includes(labelLow) && !labelLow.includes(nameLow)) continue;
    const claimUrl = `https://www.wikidata.org/wiki/Special:EntityData/${ent.id}.json`;
    const entity = (await fetchJson(claimUrl)) as {
      entities?: Record<string, { claims?: { P18?: Array<{ mainsnak?: { datavalue?: { value?: string } } }> } }>;
    };
    const fileName = entity?.entities?.[ent.id]?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    if (!fileName || typeof fileName !== 'string') continue;
    const fileEnc = encodeURIComponent(fileName.replace(/ /g, '_'));
    const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=File:${fileEnc}&prop=imageinfo&iiprop=url&iiurlwidth=400&format=json&origin=*`;
    const commons = (await fetchJson(commonsUrl)) as {
      query?: { pages?: Record<string, { imageinfo?: Array<{ thumburl?: string; url?: string }> }> };
    };
    const page = commons?.query?.pages && Object.values(commons.query.pages)[0];
    const imageUrl = page?.imageinfo?.[0]?.thumburl ?? page?.imageinfo?.[0]?.url;
    if (!imageUrl?.startsWith('https://')) continue;
    return { imageUrl: imageUrl.split('?')[0], sourceUrl: `https://www.wikidata.org/wiki/${ent.id}` };
  }
  return null;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}