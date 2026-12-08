import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JOB_LISTING_CACHE_HEADER } from './src/lib/job-age-cache.mjs';
import { PUBLIC_PAGE_ALIASES, SOCIAL_UTM_MAP } from './src/lib/social-share-constants.mjs';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const learnRoutes = JSON.parse(readFileSync(path.join(projectRoot, 'content/learn-routes.json'), 'utf8'));
const eventRedirects = JSON.parse(readFileSync(path.join(projectRoot, 'content/events/redirects.json'), 'utf8'));
const eventCatalog = JSON.parse(readFileSync(path.join(projectRoot, 'content/events-runtime.json'), 'utf8'));
const eventAliases = Object.fromEntries(eventCatalog.flatMap(event => (event.aliases || []).filter(alias => alias !== event.slug).map(alias => [alias, event.slug])));
const canonicalEventRedirects = { ...Object.fromEntries(Object.entries(eventRedirects).map(([alias, target]) => [alias, eventAliases[target] || target])), ...eventAliases };
const imageRedirects = JSON.parse(readFileSync(path.join(projectRoot, 'content/image-redirects.json'), 'utf8'));
const articleLegacySlugs = JSON.parse(
  readFileSync(path.join(projectRoot, 'content/articles/legacy-slugs.json'), 'utf8'),
);
const kolLegacySlugs = JSON.parse(
  readFileSync(path.join(projectRoot, 'content/kols/legacy-slugs.json'), 'utf8'),
);
const nomadToolPaths = JSON.parse(readFileSync(path.join(projectRoot, 'content/nomads/tool-paths.json'), 'utf8'));
const nomadLegacyRoutes = JSON.parse(readFileSync(path.join(projectRoot, 'content/nomads/legacy-routes.json'), 'utf8'));
const nomadCities = JSON.parse(readFileSync(path.join(projectRoot, 'content/nomads/cities.json'), 'utf8'));
const jobPageScopes = JSON.parse(readFileSync(path.join(projectRoot, 'content/job-age-page-scopes.json'), 'utf8'));
const citizenshipPrograms = JSON.parse(readFileSync(path.join(projectRoot, 'content/citizenship.json'), 'utf8')).programs;
const socialSuffixPattern = Object.keys(SOCIAL_UTM_MAP).join('|');
const glossaryCategoryPattern = 'blockchain-fundamentals|cryptocurrencies|defi|nfts|smart-contracts|protocols|governance|security|trading|technical';
const citizenshipRedirects = citizenshipPrograms.flatMap(({ slug }) => [
  { source: `/citizenship/${slug}`, destination: `/citizenship#${slug}`, permanent: true },
  { source: `/citizenship/${slug}/:platform(${socialSuffixPattern})`, destination: `/citizenship/:platform#${slug}`, permanent: true },
]);
function nomadRedirect(source, destination) {
  const [pathname, query] = destination.split('?');
  return { source: `${source}/:suffix*`, destination: `${pathname}/:suffix*${query ? `?${query}` : ''}`, permanent: true };
}
const nomadRedirects = [
  ...Object.entries(nomadLegacyRoutes).map(([source, destination]) => nomadRedirect(source, destination)),
  ...Object.entries(nomadToolPaths).filter(([key]) => !['cities', 'visas'].includes(key)).map(([key, destination]) => nomadRedirect(`/nomads/${key}`, nomadLegacyRoutes[destination] || destination)),
  ...nomadCities.map(({ slug }) => ({ source: `/nomads/cities/${slug}/:suffix*`, destination: `/${slug}/:suffix*`, permanent: true })),
];
const learnRedirects = [
  ...Object.entries(learnRoutes.courses).map(([category, slug]) => ({ source: `/learn/${category}`, destination: `/${slug}`, permanent: true })),
  ...Object.entries(learnRoutes.lessons).map(([lesson, slug]) => ({ source: `/learn/${lesson}`, destination: `/${slug}`, permanent: true })),
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  compress: true,
  serverExternalPackages: ['firebase-admin', '@neynar/nodejs-sdk'],
  // Keep job/event catalogs inside the standalone server image. Without this,
  // FAH cold starts miss content/*.json, fall back to HTTP shard/catalog fetches,
  // and intermittently 404 job URLs (then ISR caches the 404).
  outputFileTracingIncludes: {
    '/*': [
      './content/jobs-runtime.json',
      './content/homepage-jobs.json',
      './content/job-date-history.json',
      './content/job-date-provenance.json',
      './content/job-age-paths.json',
      './content/job-age-page-scopes.json',
      './content/removed-job-listings.json',
      './content/removed-job-paths.json',
      './content/recovered-job-redirects.json',
      './content/events-runtime.json',
      './content/glossary-runtime.json',
      './content/companies-runtime.json',
      './content/company-profiles-runtime.json',
      './content/articles-index.json',
      './content/news-cache.json',
      './content/slug-types.json',
      './content/legacy-slugs-archive.json',
      './content/learn-runtime.json',
      './content/learn-routes.json',
      './content/pseo-resources-runtime.json',
      './content/company-logos-index.json',
      './content/image-redirects.json',
      './content/social-preview-image-cache.json',
      './content/responsive-images.json',
      './content/social-image-info.json',
      './content/latest-articles.json',
      './content/job-shards/**/*',
      './content/job-description-shards/**/*',
      './content/articles/**/*',
      './content/glossary/**/*',
      './public/data/**/*',
      './public/job-shards/**/*',
      './public/job-description-shards/**/*',
      './public/articles-data/**/*',
      './public/logo/**/*',
      './public/events/**/*',
      './public/images/**/*',
      './public/favicon.ico',
      './public/icon.png',
      './public/apple-icon.png',
    ],
  },
  experimental: {
    // Job description shards are served from /public/job-description-shards (CDN), not bundled in the Worker.
    // Trim compile time + client bundles: per-icon/cherry-picked imports.
    optimizePackageImports: [
      'lucide-react',
      '@radix-ui/react-accordion',
      '@radix-ui/react-checkbox',
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-label',
      '@radix-ui/react-popover',
      '@radix-ui/react-progress',
      '@radix-ui/react-radio-group',
      '@radix-ui/react-select',
      '@radix-ui/react-separator',
      '@radix-ui/react-slider',
      '@radix-ui/react-slot',
      '@radix-ui/react-tabs',
      '@radix-ui/react-toast',
    ],
  },
  /* config options here */
  trailingSlash: false,
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.join(projectRoot, 'src'),
    };
    return config;
  },
  async redirects() {
    return [
      // Temporary while some App Hosting backends never forward `/` to Next (edge 404). Remove after FAH root routing fix.
      { source: '/', destination: '/jobs', permanent: false },
      ...Object.entries(imageRedirects).map(([source, destination]) => ({ source, destination, permanent: true })),
      ...learnRedirects,
      ...nomadRedirects,
      ...citizenshipRedirects,
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'www.hashtagweb3.com',
          },
        ],
        destination: 'https://hashtagweb3.com/:path*',
        permanent: true,
      },
      // Same jobs RSS as /jobs/feed.xml (legacy short URL)
      { source: '/feed.xml', destination: '/jobs/feed.xml', permanent: true },
      { source: '/free-apis', destination: '/cryptoapis', permanent: true },
      { source: '/freeapis', destination: '/cryptoapis', permanent: true },
      ...Object.entries(PUBLIC_PAGE_ALIASES).map(([source, destination]) => ({
        source,
        destination,
        permanent: !['/terms-of-use', '/terms', '/tos'].includes(source),
      })),
      { source: '/docs/llms.txt', destination: '/developers/llms.txt', permanent: true },
      {
        source: `/blog/:slug((?!(?:${socialSuffixPattern})(?:/|$)|llms\\.txt$).*)`,
        destination: '/:slug',
        permanent: true,
      },
      {
        source: `/companies/:slug((?!(?:${socialSuffixPattern})(?:/|$)|llms\\.txt$).*)`,
        destination: '/:slug',
        permanent: true,
      },
      {
        source:
          `/glossary/:slug((?!(?:${glossaryCategoryPattern}|${socialSuffixPattern})(?:/|$)).*)`,
        destination: '/:slug',
        permanent: true,
      },
      // Legacy /cbdcs/:slug bookmarks → canonical root CBDC pages (content only on /[slug]).
      { source: '/cbdcs/:slug((?!(?:' + socialSuffixPattern + ')(?:/|$))[^/]+)', destination: '/:slug', permanent: true },
      // Legacy /popups/:slug bookmarks → canonical root popup pages (content only on /[slug]).
      { source: `/popups/:slug((?!(?:${socialSuffixPattern})(?:/|$))[^/]+)`, destination: '/:slug', permanent: true },
      { source: `/jio/:platform(${socialSuffixPattern})`, destination: '/jio-perpetuals/:platform', permanent: true },
      { source: '/veryai', destination: '/very-ai', permanent: true },
      ...Object.entries(canonicalEventRedirects).filter(([source, destination]) => source !== destination).map(([source, destination]) => ({ source: `/${source}`, destination: `/${destination}`, permanent: true })),
      ...Object.entries(articleLegacySlugs).map(([source, destination]) => ({
        source: `/${source}`,
        destination: `/${destination}`,
        permanent: true,
      })),
      ...Object.entries(kolLegacySlugs).map(([source, destination]) => ({
        source: `/${source}`,
        destination: `/${destination}`,
        permanent: true,
      })),
    ]
  },
  async rewrites() {
    return {
      beforeFiles: [
        ...Object.keys(jobPageScopes).map(source => ({
          source,
          has: [{ type: 'header', key: JOB_LISTING_CACHE_HEADER, value: '(?<epoch>\\d+)' }],
          destination: `/job-listing-cache/:epoch${source === '/' ? '' : source}`,
        })),
        { source: '/data/jobs-runtime.json', destination: '/job-catalog/jobs-runtime.json' },
        { source: '/data/catalog-freshness.json', destination: '/job-catalog/catalog-freshness.json' },
        { source: '/data/companies-runtime.json', destination: '/job-catalog/companies-runtime.json' },
        { source: '/job-shards/:file', destination: '/job-catalog/job-shards/:file' },
        { source: '/job-description-shards/:file', destination: '/job-catalog/job-description-shards/:file' },
        { source: '/events', has: [{ type: 'query', key: 'mode', value: 'agent' }], destination: '/agent-view.json' },
        ...['/jobs/feed.json', '/jobs/feed.xml', '/jobs/adzuna.xml', '/jobs/jora.xml', '/jobs/feed-aggregator-us.xml', '/adzuna.xml', '/jooble.xml', '/myjobhelper.xml', '/sitemap.xml'].map(source => ({
          source,
          has: [{ type: 'query', key: 'mode', value: 'agent' }],
          destination: '/agent-view.json',
        })),
        { source: '/sitemap.xml', destination: '/job-catalog/sitemap.xml' },
        { source: '/myjobhelper.xml', destination: '/jobs/feed-aggregator-us.xml' },
        { source: '/adzuna.xml', destination: '/jobs/adzuna.xml' },
        { source: '/sitemap.json', destination: '/job-catalog/sitemap.json' },
        { source: '/.well-known/sitemap.json', destination: '/job-catalog/sitemap.json' },
        // RFC 9727 canonical path; same bytes as api-catalog.linkset.json (no duplicate maintenance).
        { source: '/.well-known/api-catalog', destination: '/.well-known/api-catalog.linkset.json' },
        { source: '/.well-known/openapi.json', destination: '/openapi.json' },
      ],
      afterFiles: [
        { source: '/logo/companies/Chainalysis.webp', destination: '/logo/companies/chainalysis.webp' },
        { source: '/logo/companies/JP_Morgan.webp', destination: '/logo/companies/jp_morgan.webp' },
        { source: '/logo/companies/KPMG.webp', destination: '/logo/companies/kpmg.webp' },
        { source: '/logo/hashtagweb3.png', destination: '/logo/HashtagWeb3.png' },
        { source: '/logo-bimi.svg', destination: '/logo/logo-bimi.svg' },
        { source: '/bimi.svg', destination: '/logo/bimi.svg' },
        { source: '/bimi.png', destination: '/logo/bimi.png' },
      ],
    };
  },
  async headers() {
    const cspHeader = `
      default-src 'self';
      script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://vercel.ai https://us.i.posthog.com https://www.clarity.ms https://c.clarity.ms;
      worker-src 'self' blob:;
      style-src 'self' 'unsafe-inline';
      img-src 'self' blob: data: https:;
      font-src 'self' data:;
      object-src 'none';
      base-uri 'self';
      form-action 'self' https://hashtagweb3.com https://t.me;
      frame-ancestors 'self' https://chatgpt.com https://claude.ai;
      frame-src 'self' https://www.linkedin.com https://linkedin.com https://www.instagram.com https://platform.twitter.com;
      connect-src 'self' https://hashtagweb3.com https://vitals.vercel-insights.com https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://us.i.posthog.com https://api.ashbyhq.com https://boards-api.greenhouse.io https://api.lever.co https://*.clarity.ms https://c.clarity.ms https://basemaps.cartocdn.com https://*.basemaps.cartocdn.com;
    `.replace(/\s{2,}/g, ' ').trim();

    return [
      {
        source: '/.well-known/:path*',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization, Accept' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Vary',
            value: 'Accept, Accept-Encoding',
          },
          {
            key: 'Link',
            value:
              '</sitemap.xml>; rel="sitemap"; type="application/xml", </.well-known/sitemap.json>; rel="sitemap"; type="application/json"',
          },
          {
            key: 'Content-Security-Policy',
            value: cspHeader,
          },
        ],
      },
      ...Object.entries({
        '/jobs/feed.json': 'application/feed+json; charset=utf-8',
        '/jobs/feed.xml': 'application/rss+xml; charset=utf-8',
        '/events/feed.xml': 'application/rss+xml; charset=utf-8',
        '/jobs/adzuna.xml': 'application/xml; charset=utf-8',
        '/jobs/jora.xml': 'application/xml; charset=utf-8',
        '/jobs/feed-aggregator-us.xml': 'application/xml; charset=utf-8',
        '/adzuna.xml': 'application/xml; charset=utf-8',
        '/jooble.xml': 'application/xml; charset=utf-8',
        '/myjobhelper.xml': 'application/xml; charset=utf-8',
      }).map(([source, contentType]) => ({
        source,
        missing: source === '/events/feed.xml' ? [] : [{ type: 'query', key: 'mode', value: 'agent' }],
        headers: [{ key: 'Content-Type', value: contentType }],
      })),
      {
        source: '/news',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/data/:path((?!jobs-runtime\\.json$|companies-runtime\\.json$|catalog-freshness\\.json$).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/events',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/:path((?!og/jobs/).*\\.(?:jpg|jpeg|png|gif|svg|webp|avif|ico))',
        headers: [
          {
            key: 'Cache-Control',
            // Never mark image responses (incl. transient 404s) as immutable;
            // revalidate daily and serve stale up to 30 days while revalidating.
            value: 'public, max-age=86400, stale-while-revalidate=2592000, must-revalidate',
          },
        ],
      },
      // Serve .md files with correct Content-Type for content negotiation (agents/bots)
      {
        source: '/:path*.md',
        headers: [
          { key: 'Content-Type', value: 'text/markdown; charset=UTF-8' },
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
        ],
      },
      // Ensure agent-view endpoint always advertises content negotiation support
      {
        source: '/api/agent-view',
        headers: [
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
        ],
      },
      {
        source: '/.well-known/openapi.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/vnd.oai.openapi+json;version=3.1',
          },
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' },
        ],
      },
      // RFC 9727 API catalog (linkset profile)
      {
        source: '/.well-known/api-catalog',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/linkset+json;profile="https://www.rfc-editor.org/rfc/rfc9727"',
          },
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' },
        ],
      },
      // Machine-readable JSON sitemap for autonomous agents
      {
        source: '/.well-known/sitemap.json',
        headers: [
          { key: 'Content-Type', value: 'application/json; charset=UTF-8' },
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'X-AI-Usage', value: 'indexing=yes, search=yes, inference=yes, citation=yes' },
        ],
      },
      {
        source: '/sitemap.json',
        headers: [
          { key: 'Content-Type', value: 'application/json; charset=UTF-8' },
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'X-AI-Usage', value: 'indexing=yes, search=yes, inference=yes, citation=yes' },
        ],
      },
      // Agent permissions (agents.txt) per https://agents-txt.com and https://veda.ng/aistandards
      {
        source: '/agents.txt',
        headers: [
          { key: 'Content-Type', value: 'text/plain; charset=UTF-8' },
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400' },
          { key: 'X-AI-Usage', value: 'indexing=yes, search=yes, inference=yes, citation=yes' },
        ],
      },
      {
        source: '/.well-known/agents.txt',
        headers: [
          { key: 'Content-Type', value: 'text/plain; charset=UTF-8' },
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400' },
          { key: 'X-AI-Usage', value: 'indexing=yes, search=yes, inference=yes, citation=yes' },
        ],
      },
      // W3C TDM Reservation Protocol (tdmrep.json) per https://www.w3.org/community/reports/tdmrep/CG-FINAL-tdmrep-20240510/
      {
        source: '/.well-known/tdmrep.json',
        headers: [
          { key: 'Content-Type', value: 'application/json; charset=UTF-8' },
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=86400, s-maxage=604800' },
          { key: 'X-AI-Usage', value: 'indexing=yes, search=yes, inference=yes, citation=yes' },
        ],
      },
      {
        source: '/tdmrep.json',
        headers: [
          { key: 'Content-Type', value: 'application/json; charset=UTF-8' },
          { key: 'Vary', value: 'Accept, Accept-Encoding' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=86400, s-maxage=604800' },
          { key: 'X-AI-Usage', value: 'indexing=yes, search=yes, inference=yes, citation=yes' },
        ],
      },
    ];
  },
  images: {
    // Firebase App Hosting does not serve /_next/image (404). Emit the file URL.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
      },
      {
        protocol: 'https',
        hostname: 'thumb.wikimedia.org',
      },
      {
        protocol: 'https',
        hostname: 'picsum.photos',
      },
      {
        protocol: 'https',
        hostname: 'fastly.picsum.photos',
      },
      {
        protocol: 'https',
        hostname: 'i.picsum.photos',
      },
      {
        protocol: 'https',
        hostname: 's.w.org',
      },
      {
        protocol: 'https',
        hostname: 'images.ctfassets.net',
      },
      {
        protocol: 'https',
        hostname: 'cdn.prod.website-files.com',
      },
      {
        protocol: 'https',
        hostname: 'hashtagweb3.com',
      },
      {
        protocol: 'https',
        hostname: 'unavatar.io',
      },
      {
        protocol: 'https',
        hostname: 'pbs.twimg.com',
      },
    ],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    formats: ['image/webp', 'image/avif'],
  },
};

export default nextConfig;
