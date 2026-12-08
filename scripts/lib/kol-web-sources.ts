const UA = 'HashtagWeb3-KOL-Enricher/1.0 (+https://hashtagweb3.com)';

export type WebBioHit = {
  text: string;
  sourceUrl: string;
  sourceKind: 'wikipedia' | 'wikidata';
};

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  return res.json();
}

function titleFromSearchItem(item: { title?: string } | undefined): string | null {
  const t = item?.title?.trim();
  return t || null;
}

async function wikipediaExtract(title: string): Promise<{ extract: string; url: string } | null> {
  const enc = encodeURIComponent(title.replace(/ /g, '_'));
  const api = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&titles=${enc}&format=json&origin=*`;
  const data = (await fetchJson(api)) as {
    query?: { pages?: Record<string, { extract?: string; title?: string; missing?: string }> };
  };
  const page = data?.query?.pages && Object.values(data.query.pages)[0];
  if (!page || page.missing || !page.extract || page.extract.length < 80) return null;
  return { extract: page.extract.trim(), url: `https://en.wikipedia.org/wiki/${enc}` };
}

async function wikipediaSearch(name: string, org?: string): Promise<WebBioHit | null> {
  const queries = [`${name} cryptocurrency`, `${name} ${org ?? ''}`.trim(), name].filter(Boolean);
  for (const q of queries) {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=3&format=json&origin=*`;
    const data = (await fetchJson(searchUrl)) as { query?: { search?: Array<{ title?: string }> } };
    const hits = data?.query?.search ?? [];
    for (const hit of hits) {
      const title = titleFromSearchItem(hit);
      if (!title) continue;
      const nameParts = name.toLowerCase().split(/\s+/);
      const titleLow = title.toLowerCase();
      if (!nameParts.every((p) => titleLow.includes(p))) continue;
      const ex = await wikipediaExtract(title);
      if (ex) return { text: ex.extract, sourceUrl: ex.url, sourceKind: 'wikipedia' };
    }
  }
  return null;
}

async function wikidataDescription(name: string): Promise<WebBioHit | null> {
  const url = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(name)}&language=en&limit=3&format=json&origin=*`;
  const data = (await fetchJson(url)) as {
    search?: Array<{ id?: string; label?: string; description?: string }>;
  };
  const nameLow = name.toLowerCase();
  for (const ent of data?.search ?? []) {
    if (!ent.description || ent.description.length < 40) continue;
    if (ent.label && ent.label.toLowerCase() !== nameLow && !nameLow.includes(ent.label.toLowerCase())) continue;
    const id = ent.id;
    if (!id) continue;
    return {
      text: `${ent.label ?? name}: ${ent.description}`,
      sourceUrl: `https://www.wikidata.org/wiki/${id}`,
      sourceKind: 'wikidata',
    };
  }
  return null;
}

export async function fetchPublicBioSnippets(name: string, org?: string): Promise<WebBioHit[]> {
  const out: WebBioHit[] = [];
  try {
    const wiki = await wikipediaSearch(name, org);
    if (wiki) out.push(wiki);
    if (!wiki) {
      const wd = await wikidataDescription(name);
      if (wd) out.push(wd);
    }
  } catch {
    /* network errors — caller falls back to CSV stub */
  }
  return out;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}