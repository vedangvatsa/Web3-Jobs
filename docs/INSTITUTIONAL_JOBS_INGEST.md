# Institutional employers (jobs ingest)

Goldman Sachs and JPMorgan Chase use Oracle CE public JSON (`scripts/ingest-oracle-institutional-crypto-jobs.ts`). That path is usually reliable in daily CI.

EY uses `careers.ey.com` HTML search (`scripts/ingest-ey-jobs.ts`). That path is the most stable Big Four automation we run daily.

PwC and Accenture list jobs through Workday CXS. Employers often return HTTP 429 from GitHub Actions, so listings go stale unless manually seeded or refreshed locally.

Deloitte US uses curated SuccessFactors URLs only (`scripts/ingest-deloitte-jobs.ts`). Rows need verified posting dates or the 30-day policy drops them. Deloitte Workday is not ingested.

As of 2026-12-10, daily `refresh-jobs-ingest.yml` does **not** invoke PwC, Deloitte, or Accenture scripts. The scripts remain in-repo for manual runs. Expect some manual maintenance for Big Four roles that are not covered by EY automation.