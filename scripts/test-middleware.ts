import { NextRequest } from 'next/server';
import { middleware } from '../src/middleware';
import jobs from '../content/jobs-runtime.json';
import { isJobAgeEligible } from '../src/lib/job-age-policy.mjs';

const currentSlug = jobs.find(job => isJobAgeEligible(job))?.slug || 'jobs';

async function runMiddlewareTests() {
  console.log('🧪 Running automated middleware regression & integration tests...\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      passed++;
      console.log(`  ✅ PASS: ${testName}`);
    } else {
      failed++;
      console.error(`  ❌ FAIL: ${testName}`);
      if (detail) console.error(`     Detail: ${detail}`);
    }
  }

  // 1. Test Social UTM Suffix Redirects for Root and Nested Routes
  const socialTests = [
    { input: '/x', expectedBase: '/', utm_source: 'x' },
    { input: '/tg', expectedBase: '/', utm_source: 'telegram' },
    { input: '/li', expectedBase: '/', utm_source: 'linkedin' },
    { input: '/th', expectedBase: '/', utm_source: 'threads' },
    { input: `/${currentSlug}/tg`, expectedBase: `/${currentSlug}`, utm_source: 'telegram' },
    { input: `/${currentSlug}/x`, expectedBase: `/${currentSlug}`, utm_source: 'x' },
    { input: '/jobs/li', expectedBase: '/jobs', utm_source: 'linkedin' },
    { input: '/company/binance/th', expectedBase: '/company/binance', utm_source: 'threads' },
  ];

  console.log('2. Testing Social UTM Suffix Shortcuts...');
  for (const t of socialTests) {
    try {
      const req = new NextRequest(`https://hashtagweb3.com${t.input}`, {
        headers: {
          'user-agent': 'Mozilla/5.0',
          'sec-fetch-mode': 'navigate',
          'sec-fetch-dest': 'document',
          'sec-fetch-user': '?1',
        },
      });
      const res = await middleware(req);

      assert(res.status === 307, `Redirect status 307 for ${t.input}`);
      const location = res.headers.get('location');
      const expectedUrl = `https://hashtagweb3.com${t.expectedBase}?utm_source=${t.utm_source}&utm_medium=social&utm_campaign=share`;
      assert(
        location === expectedUrl,
        `Location header for ${t.input}`,
        `Got "${location}", expected "${expectedUrl}"`
      );
    } catch (err: any) {
      assert(false, `No runtime error for ${t.input}`, err?.message || String(err));
    }
  }

  // 2. Test Social Crawlers (Twitterbot, TelegramBot, etc.) receive rewrite 200 without redirect loop
  console.log('\n2. Testing Social Link Preview Bots (Twitterbot, TelegramBot, etc.)...');
  const crawlerBots = [
    { name: 'Twitterbot', ua: 'Twitterbot/1.0' },
    { name: 'TelegramBot', ua: 'TelegramBot (like TwitterBot)' },
    { name: 'LinkedInBot', ua: 'LinkedInBot/1.0' },
    { name: 'Meta-ExternalAgent', ua: 'Meta-ExternalAgent/1.0' },
    { name: 'Meta-ExternalFetcher', ua: 'Meta-ExternalFetcher/1.1' },
    { name: 'BufferBot', ua: 'BufferBot/1.0' },
    { name: 'redditbot', ua: 'redditbot/1.0' },
    { name: 'Applebot', ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot/0.1)' },
  ];

  for (const bot of crawlerBots) {
    try {
      const req = new NextRequest(`https://hashtagweb3.com/${currentSlug}/tg`, {
        headers: { 'user-agent': bot.ua },
      });
      const res = await middleware(req);
      const rewrite = res.headers.get('x-middleware-rewrite') || '';
      assert(
        res.status === 200 && rewrite.endsWith(`/preview/${currentSlug}.html`),
        `Social crawler preview rewrite for ${bot.name}`
      );
    } catch (err: any) {
      assert(false, `No runtime error for crawler ${bot.name}`, err?.message || String(err));
    }
  }

  console.log('\n2a. Testing headless fetchers without Sec-Fetch on suffixed job URLs...');
  try {
    const req = new NextRequest(`https://hashtagweb3.com/${currentSlug}/x?og=4`, {
      headers: { 'user-agent': 'node-fetch/1.0' },
    });
    const res = await middleware(req);
    const rewrite = res.headers.get('x-middleware-rewrite') || '';
    assert(
      res.status === 200 && rewrite.endsWith(`/preview/${currentSlug}.html`),
      'Headless GET on a current job rewrites to its preview shell',
      `Got "${rewrite}"`
    );
  } catch (err: any) {
    assert(false, 'Headless suffixed job URL runtime execution', err?.message || String(err));
  }

  console.log('\n2b. Testing crawler handling for platform-suffixed job URLs...');
  const suffixedCrawlerTests = [
    { name: 'Facebook', ua: 'facebookexternalhit/1.1', path: `/${currentSlug}/fb?og=2`, expectedOgPath: `/${currentSlug}` },
    { name: 'Threads', ua: 'Meta-ExternalAgent/1.1', path: `/${currentSlug}/th?og=2`, expectedOgPath: `/${currentSlug}` },
    { name: 'WhatsApp', ua: 'WhatsApp/2.23.20.0', path: '/clarity-act/wa', expectedOgPath: '/clarity-act' },
  ];
  for (const test of suffixedCrawlerTests) {
    try {
      const req = new NextRequest(`https://hashtagweb3.com${test.path}`, {
        headers: { 'user-agent': test.ua },
      });
      const res = await middleware(req);
      const rewrite = res.headers.get('x-middleware-rewrite') || '';
      const rewriteUrl = new URL(rewrite);
      assert(
        res.status === 200 &&
          rewriteUrl.pathname === `/preview${test.expectedOgPath}.html`,
        `Suffixed ${test.name} crawler rewrites to canonical page metadata`,
        `Got "${rewrite}"`
      );
    } catch (err: any) {
      assert(false, `No runtime error for suffixed ${test.name} crawler`, err?.message || String(err));
    }
  }

  // 3. Test ?mode=agent Rewrite
  console.log('\n3. Testing ?mode=agent rewrite...');
  try {
    const req = new NextRequest('https://hashtagweb3.com/jobs?mode=agent');
    const res = await middleware(req);
    assert(
      res.status === 200 && Boolean(res.headers.get('x-middleware-rewrite')?.includes('/agent-view.json')),
      '?mode=agent rewrites to /agent-view.json'
    );
  } catch (err: any) {
    assert(false, '?mode=agent runtime execution', err?.message || String(err));
  }

  // 4. Test AI Bot UAs and Accept: text/markdown logic
  console.log('\n4. Testing AI Agent / Markdown Content Negotiation...');
  try {
    const knownMdReq = new NextRequest('https://hashtagweb3.com/auth', {
      headers: { 'user-agent': 'GPTBot/1.0' },
    });
    const knownMdRes = await middleware(knownMdReq);
    assert(
      knownMdRes.headers.get('x-middleware-rewrite')?.endsWith('/auth.md'),
      'GPTBot on /auth rewrites to /auth.md'
    );

    const unknownMdReq = new NextRequest('https://hashtagweb3.com/some-path-that-does-not-exist', {
      headers: { 'user-agent': 'GPTBot/1.0' },
    });
    const unknownMdRes = await middleware(unknownMdReq);
    assert(
      !unknownMdRes.headers.get('x-middleware-rewrite'),
      'GPTBot unknown paths continue to the route-level 404 handler'
    );
  } catch (err: any) {
    assert(false, 'AI bot markdown negotiation runtime execution', err?.message || String(err));
  }

  // 5. Test /api path passthrough
  console.log('\n5. Testing /api/ path passthrough...');
  try {
    const apiReq = new NextRequest('https://hashtagweb3.com/api/email/unsubscribe');
    const apiRes = await middleware(apiReq);
    assert(
      apiRes.status === 200,
      '/api/email/unsubscribe passes middleware with status 200'
    );
  } catch (err: any) {
    assert(false, '/api/ path passthrough runtime execution', err?.message || String(err));
  }

  console.log('\n6. Testing static catalog and content asset passthrough...');
  for (const assetPath of ['/data/jobs-runtime.json', '/data/events-runtime.json', '/job-shards/job-shard-00.json', '/job-description-shards/job-descriptions-00.json', '/articles-data/taiko-labs.json', '/data/missing.json']) {
    for (const userAgent of ['Mozilla/5.0', 'GPTBot/1.0', 'LinkedInBot/1.0']) {
      const response = await middleware(new NextRequest(`https://hashtagweb3.com${assetPath}?mode=agent`, {
        headers: { 'user-agent': userAgent, accept: 'text/markdown' },
      }));
      assert(response.headers.get('x-middleware-next') === '1' && !response.headers.has('x-middleware-rewrite'),
        `${assetPath} reaches the static handler (${userAgent})`);
    }
  }

  console.log('\n7. Testing root redirect and RFC rate-limit headers on HTML routes...');
  try {
    const jobsRedirect = await middleware(
      new NextRequest('https://hashtagweb3.com/jobs', {
        headers: { 'user-agent': 'Mozilla/5.0', accept: 'text/html' },
      }),
    );
    assert(jobsRedirect.status === 308, '/jobs redirects with status 308');
    assert(jobsRedirect.headers.get('location') === 'https://hashtagweb3.com/', '/jobs Location is /');
    const jobs = await middleware(
      new NextRequest('https://hashtagweb3.com/', {
        headers: { 'user-agent': 'Mozilla/5.0', accept: 'text/html' },
      }),
    );
    assert(jobs.headers.get('RateLimit-Limit') === '120', 'Jobs page RateLimit-Limit is 120');
    assert(jobs.headers.has('RateLimit-Remaining'), 'Jobs page RateLimit-Remaining present');
    assert(jobs.headers.has('RateLimit-Reset'), 'Jobs page RateLimit-Reset present');
    assert(jobs.headers.get('RateLimit-Policy') === '120;w=60', 'Jobs page RateLimit-Policy matches terms');
  } catch (err: any) {
    assert(false, 'Root redirect and jobs rate-limit headers', err?.message || String(err));
  }

  console.log(`\n========================================`);
  console.log(`Middleware Test Results: ${passed} passed, ${failed} failed.`);
  console.log(`========================================\n`);

  if (failed > 0) {
    console.error('💥 Middleware tests failed! Halting build.');
    process.exit(1);
  } else {
    console.log('✅ All middleware tests passed cleanly!');
  }
}

runMiddlewareTests().catch((err) => {
  console.error('Fatal error running middleware tests:', err);
  process.exit(1);
});
