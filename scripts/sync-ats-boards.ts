import fs from "fs";
import path from "path";

const jobsPath = path.join(process.cwd(), "content/jobs-runtime.json");
const raw = JSON.parse(fs.readFileSync(jobsPath, "utf8"));
const isArray = Array.isArray(raw);
const jobs: any[] = isArray ? raw : raw.jobs;

const existingLinks = new Set(
  jobs.map((j) => (j.link || "").trim().toLowerCase().replace(/\/+$/, ""))
);
const existingKeys = new Set(
  jobs.map(
    (j) =>
      `${(j.company || "").trim().toLowerCase()}|||${(j.title || "").trim().toLowerCase()}`
  )
);

const ashbyMap = new Map<string, string>();
const ghMap = new Map<string, string>();

for (const j of jobs) {
  const url = j.link || j.applyUrl || "";
  const aMatch = url.match(/jobs\.ashbyhq\.com\/([^/?#]+)/i);
  if (aMatch && !ashbyMap.has(aMatch[1].toLowerCase())) {
    ashbyMap.set(aMatch[1].toLowerCase(), j.company);
  }
  const gMatch = url.match(/(?:boards|job-boards)\.greenhouse\.io\/([^/?#]+)/i);
  if (gMatch && !ghMap.has(gMatch[1].toLowerCase())) {
    ghMap.set(gMatch[1].toLowerCase(), j.company);
  }
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

async function runPool<T>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<void>
): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: limit }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx]);
    }
  });
  await Promise.all(workers);
}

async function main() {
  let added = 0;
  const ashbyEntries = [...ashbyMap.entries()];
  const ghEntries = [...ghMap.entries()];

  await runPool(ashbyEntries, 10, async ([slug, companyName]) => {
    try {
      const res = await fetch(
        `https://api.ashbyhq.com/posting-api/job-board/${slug}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!res.ok) return;
      const data: any = await res.json();
      for (const j of data.jobs || []) {
        const link = (j.jobUrl || "").trim();
        const normLink = link.toLowerCase().replace(/\/+$/, "");
        const key = `${companyName.toLowerCase()}|||${(j.title || "").trim().toLowerCase()}`;
        if ((normLink && existingLinks.has(normLink)) || existingKeys.has(key))
          continue;
        existingLinks.add(normLink);
        existingKeys.add(key);
        jobs.push({
          id: `ashby-${slug}-${j.id}`,
          title: j.title,
          company: companyName,
          link,
          applyUrl: j.applyUrl || link,
          date: (j.publishedAt || new Date().toISOString()).slice(0, 10),
          dateVerified: true,
          source: "ashby",
          location: j.location || (j.isRemote ? "Remote" : "Unspecified"),
          isRemote: Boolean(j.isRemote),
          department: j.department || "Engineering",
          active: true,
          slug: `${slug}-${slugify(j.title)}-${String(j.id).slice(0, 6)}`,
        });
        added++;
      }
    } catch {
      // ignore transient network errors per board
    }
  });

  await runPool(ghEntries, 10, async ([slug, companyName]) => {
    try {
      const res = await fetch(
        `https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!res.ok) return;
      const data: any = await res.json();
      for (const j of data.jobs || []) {
        const link = (j.absolute_url || "").trim();
        const normLink = link.toLowerCase().replace(/\/+$/, "");
        const key = `${companyName.toLowerCase()}|||${(j.title || "").trim().toLowerCase()}`;
        if ((normLink && existingLinks.has(normLink)) || existingKeys.has(key))
          continue;
        existingLinks.add(normLink);
        existingKeys.add(key);
        const loc = (j.location && j.location.name) || "Unspecified";
        jobs.push({
          id: `gh-${slug}-${j.id}`,
          title: j.title,
          company: companyName,
          link,
          applyUrl: link,
          date: (j.updated_at || new Date().toISOString()).slice(0, 10),
          dateVerified: true,
          source: "greenhouse",
          location: loc,
          isRemote: /remote/i.test(loc),
          department: "Engineering",
          active: true,
          slug: `${slug}-${slugify(j.title)}-${String(j.id).slice(0, 6)}`,
        });
        added++;
      }
    } catch {
      // ignore transient network errors per board
    }
  });

  if (added > 0) {
    fs.writeFileSync(
      jobsPath,
      JSON.stringify(isArray ? jobs : { ...raw, jobs }, null, 2) + "\n"
    );
  }
  console.log(
    `[sync-ats-boards] checked ${ashbyEntries.length} Ashby + ${ghEntries.length} Greenhouse boards; added ${added} new jobs (total: ${jobs.length})`
  );
}

main();
