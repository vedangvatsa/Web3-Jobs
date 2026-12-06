import assert from 'node:assert/strict';
import test from 'node:test';
import { abandonPendingJobSocial } from './abandon-pending-job-social';
import type { SocialState } from './job-social-state';

test('abandonPendingJobSocial removes unverified receipts and marks slugs posted', () => {
  const state: SocialState = {
    lastIndex: 3,
    postedSlugs: ['done1'],
    pendingSlugs: ['stuck1', 'stuck2'],
    history: [
      {
        slug: 'done1',
        company: 'A',
        title: 'Eng',
        platform: 'x',
        postedAt: '2026-12-01T00:00:00.000Z',
        postId: '111',
        permalink: 'https://twitter.com/hashtag_web3/status/111',
        verification: 'verified',
        expectedText: 't',
        evidence: { permalink: 'https://twitter.com/hashtag_web3/status/111' },
      },
      {
        slug: 'stuck1',
        company: 'B',
        title: 'Eng',
        platform: 'linkedin',
        postedAt: '2026-12-02T00:00:00.000Z',
        postId: 'buffer-1',
        provider: 'buffer',
        verification: 'pending',
        expectedText: 'copy',
        account: '69c5b139af47dacb695b5feb',
      },
      {
        slug: 'stuck1',
        company: 'B',
        title: 'Eng',
        platform: 'x',
        postedAt: '2026-12-02T00:00:00.000Z',
        verification: 'creating',
        error: 'HTTP 429',
      },
      {
        slug: 'stuck2',
        company: 'C',
        title: 'Eng',
        platform: 'bluesky',
        postedAt: '2026-09-10T06:07:25.631Z',
        postId: 'at://did:plc:example/app.bsky.feed.post/abc',
      },
    ],
  };

  const { state: next, report } = abandonPendingJobSocial(state);
  assert.equal(report.removedEntries, 2);
  assert.deepEqual(next.pendingSlugs, []);
  assert.ok(next.postedSlugs.includes('stuck1'));
  assert.ok(next.postedSlugs.includes('stuck2'));
  assert.equal(next.history.length, 2);
  assert.equal(next.history.filter((e) => e.slug === 'stuck1').length, 0);
});