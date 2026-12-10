import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {
  RESEND_DAILY1000_SEGMENT_ID,
  RESEND_GENERAL_SEGMENT_ID,
  maxSegmentContactsThreshold,
  minSegmentContactsThreshold,
  resolveBroadcastTarget,
} from './resend-broadcast-guards';
import { runDailyBroadcast } from '../src/lib/resend-daily';
import type { Job } from '../src/types';

test('resolveBroadcastTarget defaults to Daily1000 without env', () => {
  const target = resolveBroadcastTarget({});
  assert.equal(target.segmentId, RESEND_DAILY1000_SEGMENT_ID);
  assert.match(target.label, /Daily1000/);
});

test('resolveBroadcastTarget prefers RESEND_SEGMENT_ID over legacy audience id', () => {
  const custom = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const target = resolveBroadcastTarget({
    RESEND_SEGMENT_ID: custom,
    RESEND_AUDIENCE_ID: RESEND_GENERAL_SEGMENT_ID,
  });
  assert.equal(target.segmentId, custom);
});

test('resolveBroadcastTarget refuses General segment id', () => {
  assert.throws(
    () => resolveBroadcastTarget({ RESEND_SEGMENT_ID: RESEND_GENERAL_SEGMENT_ID }),
    /Refusing General segment/,
  );
});

test('min and max contact thresholds default for Free plan', () => {
  assert.equal(minSegmentContactsThreshold({}), 500);
  assert.equal(maxSegmentContactsThreshold({}), 1000);
  assert.equal(minSegmentContactsThreshold({ RESEND_MIN_SEGMENT_CONTACTS: '750' }), 750);
  assert.equal(maxSegmentContactsThreshold({ RESEND_MAX_SEGMENT_CONTACTS: '999' }), 999);
});

test('runDailyBroadcast refuses when segment subscriber count exceeds max cap', async (t) => {
  const env = { ...process.env };
  Object.assign(process.env, {
    RESEND_API_KEY: 'offline-test-key',
    RESEND_SEGMENT_ID: 'offline-segment',
    RESEND_MIN_SEGMENT_CONTACTS: '1',
    RESEND_MAX_SEGMENT_CONTACTS: '1000',
  });
  t.after(() => {
    process.env = env;
  });

  const job: Job = {
    id: 'source-1',
    slug: 'engineer1',
    title: 'Software Engineer',
    company: 'Example',
    source: 'Employer',
    date: new Date(Date.now() - 3600000).toISOString(),
    active: true,
    link: 'https://careers.example.com/roles/engineer1',
  };

  const contacts = Array.from({ length: 1001 }, (_, i) => ({
    id: `c-${i}`,
    unsubscribed: false,
  }));

  const read = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', ((file: fs.PathOrFileDescriptor, ...args: unknown[]) => {
    if (/\.resend-broadcast-(?:sent|last)\.json$/.test(String(file))) {
      return String(file).includes('-sent.') ? '[]' : 'null';
    }
    return Reflect.apply(read, fs, [file, ...args]);
  }) as typeof fs.readFileSync);
  t.mock.method(fs, 'writeFileSync', () => {
    throw new Error('should not write on refused send');
  });

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url === 'https://hashtagweb3.com/data/jobs-runtime.json') return Response.json([job]);
    if (url.startsWith('https://careers.example.com/roles/')) {
      return new Response(
        '<html><head><title>Software Engineer at Example</title></head><body><h1>Software Engineer</h1><p>Build distributed systems.</p><a href="apply">Apply</a></body></html>',
        { status: 200, headers: { 'content-type': 'text/html' } },
      );
    }
    if (url.startsWith('https://api.resend.com/broadcasts?')) return Response.json({ data: [] });
    if (url.startsWith('https://api.resend.com/segments/offline-segment/contacts')) {
      const u = new URL(url);
      const after = u.searchParams.get('after');
      const start = after ? Number(after.replace('c-', '')) + 1 : 0;
      const slice = contacts.slice(start, start + 100);
      return Response.json({
        data: slice,
        has_more: start + slice.length < contacts.length,
      });
    }
    assert.equal(url, 'https://api.resend.com/broadcasts');
    assert.fail('broadcast should not be created when over max cap');
  });

  await assert.rejects(runDailyBroadcast({ forceSend: true }), /more than 1000 subscribed/);
});