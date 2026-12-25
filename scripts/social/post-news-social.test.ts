import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fallbackCaptions,
  pickNextNewsArticle,
  queuePostToBuffer,
  fetchChannelRecentTexts,
  loadNewsState,
  saveNewsState,
  NewsArticle,
  NewsSocialReceipt,
} from './post-news-social';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const mockArticle: NewsArticle = {
  slug: 'test-crypto-bill',
  title: 'Hong Kong Lawmakers Pass Crypto Tax Reporting Bill for 2027 Collection',
  description: 'Service providers must collect user data starting in 2027 under the new framework approved by legislators.',
  category: 'News',
  publishedDate: '2026-11-08',
};

test('fallbackCaptions produces short, concise 1-2 line captions with zero hashtags', () => {
  const captions = fallbackCaptions(mockArticle);

  assert.ok(captions.summary.length > 0 && captions.summary.length <= 210);
  assert.ok(captions.xFullText.length <= 280, `X caption too long: ${captions.xFullText.length}`);
  assert.ok(captions.xFullText.includes('https://hashtagweb3.com/test-crypto-bill'));
  assert.ok(!captions.xFullText.includes('#'), 'Must not contain any hashtags');
  assert.ok(!captions.linkedInFullText.includes('#'), 'Must not contain any hashtags');
  assert.ok(captions.linkedInFullText.includes('https://hashtagweb3.com/test-crypto-bill/li'));
});

test('pickNextNewsArticle selects the newest unposted article', () => {
  const articles: NewsArticle[] = [
    { ...mockArticle, slug: 'story-1', publishedDate: '2026-11-08' },
    { ...mockArticle, slug: 'story-2', publishedDate: '2026-11-07' },
  ];

  const history: NewsSocialReceipt[] = [
    { slug: 'story-1', platform: 'x', channelId: 'c1', postId: 'p1', status: 'queued', queuedAt: '2026-11-08' },
    { slug: 'story-1', platform: 'linkedin', channelId: 'c2', postId: 'p2', status: 'queued', queuedAt: '2026-11-08' },
  ];

  const picked = pickNextNewsArticle(articles, history, 'all');
  assert.equal(picked?.slug, 'story-2');
});

test('pickNextNewsArticle respects liveBufferSlugs when local history is empty', () => {
  const articles: NewsArticle[] = [
    { ...mockArticle, slug: 'story-1', publishedDate: '2026-11-08' },
    { ...mockArticle, slug: 'story-2', publishedDate: '2026-11-07' },
  ];

  const emptyHistory: NewsSocialReceipt[] = [];
  const liveSlugs = new Set(['story-1']);

  const picked = pickNextNewsArticle(articles, emptyHistory, 'all', undefined, liveSlugs);
  assert.equal(picked?.slug, 'story-2', 'Must skip story-1 because it is already live in Buffer');
});

test('pickNextNewsArticle skips ledger gaps when each Buffer channel already has the slug', () => {
  const articles: NewsArticle[] = [
    { ...mockArticle, slug: 'stuck-story', publishedDate: '2026-12-03' },
    { ...mockArticle, slug: 'fresh-story', publishedDate: '2026-12-06' },
  ];

  const history: NewsSocialReceipt[] = [
    {
      slug: 'stuck-story',
      platform: 'linkedin',
      channelId: 'c-li',
      postId: 'p-li',
      status: 'queued',
      queuedAt: '2026-12-03',
    },
  ];

  const picked = pickNextNewsArticle(articles, history, 'all', undefined, {
    x: new Set(['stuck-story']),
    linkedin: new Set(['stuck-story']),
  });
  assert.equal(picked?.slug, 'fresh-story');
});

test('pickNextNewsArticle returns null when all articles are posted', () => {
  const articles: NewsArticle[] = [
    { ...mockArticle, slug: 'story-1', publishedDate: '2026-11-08' },
  ];

  const history: NewsSocialReceipt[] = [
    { slug: 'story-1', platform: 'x', channelId: 'c1', postId: 'p1', status: 'queued', queuedAt: '2026-11-08' },
    { slug: 'story-1', platform: 'linkedin', channelId: 'c2', postId: 'p2', status: 'queued', queuedAt: '2026-11-08' },
  ];

  const picked = pickNextNewsArticle(articles, history, 'all');
  assert.equal(picked, null);
});

test('pickNextNewsArticle honors forced slug override', () => {
  const articles: NewsArticle[] = [
    { ...mockArticle, slug: 'story-1', publishedDate: '2026-11-08' },
    { ...mockArticle, slug: 'story-2', publishedDate: '2026-11-07' },
  ];

  const history: NewsSocialReceipt[] = [
    { slug: 'story-2', platform: 'x', channelId: 'c1', postId: 'p1', status: 'queued', queuedAt: '2026-11-08' },
  ];

  const picked = pickNextNewsArticle(articles, history, 'all', 'story-2');
  assert.equal(picked?.slug, 'story-2');
});

test('queuePostToBuffer sends mode: addToQueue and schedulingType: automatic', async () => {
  let capturedBody: any = null;
  const mockFetch: typeof fetch = async (url, init) => {
    assert.equal(url, 'https://api.buffer.com/graphql');
    capturedBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({
      data: {
        createPost: {
          post: {
            id: 'post-buffer-999',
            status: 'scheduled',
          },
        },
      },
    }), { status: 200 });
  };

  const postId = await queuePostToBuffer({
    token: 'test-token',
    channelId: 'channel-x-123',
    text: 'Test headline\n\nhttps://example.com',
    fetchFn: mockFetch,
  });

  assert.equal(postId, 'post-buffer-999');
  assert.equal(capturedBody.variables.input.channelId, 'channel-x-123');
  assert.equal(capturedBody.variables.input.mode, 'addToQueue');
  assert.equal(capturedBody.variables.input.schedulingType, 'automatic');
});

test('queuePostToBuffer attaches linkAttachment for LinkedIn', async () => {
  let capturedBody: any = null;
  const mockFetch: typeof fetch = async (url, init) => {
    capturedBody = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({
      data: {
        createPost: {
          post: {
            id: 'post-li-888',
            status: 'scheduled',
          },
        },
      },
    }), { status: 200 });
  };

  const postId = await queuePostToBuffer({
    token: 'test-token',
    channelId: 'channel-li-456',
    text: 'Test LinkedIn copy',
    linkAttachment: {
      url: 'https://hashtagweb3.com/test-story',
      title: 'Test Story Title',
      description: 'Test Story Description',
    },
    fetchFn: mockFetch,
  });

  assert.equal(postId, 'post-li-888');
  assert.equal(capturedBody.variables.input.channelId, 'channel-li-456');
  assert.equal(capturedBody.variables.input.mode, 'addToQueue');
  assert.deepEqual(capturedBody.variables.input.metadata, {
    linkedin: {
      linkAttachment: {
        url: 'https://hashtagweb3.com/test-story',
        title: 'Test Story Title',
        description: 'Test Story Description',
      },
    },
  });
});

test('queuePostToBuffer surfaces API and GraphQL errors', async () => {
  const errorFetch: typeof fetch = async () => {
    return new Response(JSON.stringify({
      errors: [{ message: 'Channel token expired' }],
    }), { status: 200 });
  };

  await assert.rejects(
    queuePostToBuffer({
      token: 'bad-token',
      channelId: 'ch1',
      text: 'text',
      fetchFn: errorFetch,
    }),
    /Buffer GraphQL error: Channel token expired/,
  );
});

test('fetchChannelRecentTexts retrieves post texts from Buffer GraphQL', async () => {
  const mockFetch: typeof fetch = async (url, init) => {
    assert.equal(url, 'https://api.buffer.com');
    return new Response(JSON.stringify({
      data: {
        posts: {
          edges: [
            { node: { text: 'Headline one https://hashtagweb3.com/story-1/li' } },
            { node: { text: 'Headline two https://hashtagweb3.com/story-2/li' } },
          ],
        },
      },
    }), { status: 200 });
  };

  const texts = await fetchChannelRecentTexts('mock-token', 'ch-123', 'org-123', mockFetch);
  assert.equal(texts.length, 2);
  assert.ok(texts[0].includes('story-1'));
  assert.ok(texts[1].includes('story-2'));
});

test('loadNewsState and saveNewsState roundtrip cleanly', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'news-state-'));
  const tempFile = path.join(tempDir, 'state.json');

  assert.deepEqual(loadNewsState(tempFile), { history: [] });

  const sampleState = {
    history: [
      {
        slug: 'dcmaccess',
        platform: 'x' as const,
        channelId: 'ch-x',
        postId: 'post-1',
        status: 'queued',
        queuedAt: '2026-11-09T00:00:00Z',
      },
    ],
  };

  saveNewsState(tempFile, sampleState);
  assert.deepEqual(loadNewsState(tempFile), sampleState);

  fs.rmSync(tempDir, { recursive: true });
});

test('queuePostToBuffer fails fast when Buffer quota is exhausted', async () => {
  let calls = 0;
  const mockFetch: typeof fetch = async () => {
    calls++;
    return new Response('Too many requests', {
      status: 429,
      headers: {
        'retry-after': '380307',
        'x-ratelimit-limit': '3000',
        'x-ratelimit-remaining': '0',
        'x-ratelimit-reset': '1798581544',
      },
    });
  };

  await assert.rejects(
    queuePostToBuffer({
      token: 'tok',
      channelId: 'ch1',
      text: 'text',
      fetchFn: mockFetch,
    }),
    /HTTP 429 \(retry-after 380307s, remaining 0\/3000, resets 2026-12-29T21:59:04\.000Z\)/,
  );
  assert.equal(calls, 1);
});
