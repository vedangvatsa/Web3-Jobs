import test from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runDailyBroadcast } from '../src/lib/resend-daily';
import { runDailyJobAlertsParallel } from '../src/lib/daily-job-alerts-parallel';
import type { Job } from '../src/types';

function harness(t: TestContext, jobs: Job[]) {
  const env = { ...process.env };
  Object.assign(process.env, { RESEND_API_KEY: 'offline-test-key', RESEND_SEGMENT_ID: 'offline-segment', RESEND_MIN_SEGMENT_CONTACTS: '1' });
  t.after(() => { process.env = env; });
  const read = fs.readFileSync;
  const writes: string[] = [];
  const states = new Map<string, string>();
  t.mock.method(fs, 'readFileSync', ((file: fs.PathOrFileDescriptor, ...args: unknown[]) => {
    if (/\.resend-broadcast-(?:sent|last)\.json$/.test(String(file))) return states.get(String(file)) || (String(file).includes('-sent.') ? '[]' : 'null');
    return Reflect.apply(read, fs, [file, ...args]);
  }) as typeof fs.readFileSync);
  t.mock.method(fs, 'writeFileSync', ((file: fs.PathOrFileDescriptor, data: string) => {
    assert.match(String(file), /\.resend-broadcast-(?:sent|last)\.json$/);
    writes.push(String(file)); states.set(String(file), data);
  }) as typeof fs.writeFileSync);
  const bodies: Record<string, unknown>[] = [];
  const h = {
    jobs,
    bodies,
    writes,
    employerStatus: 200,
    employerGets: 0,
    disappearBeforeSend: false,
    getsByUrl: new Map<string, number>(),
    statusFor: null as null | ((url: string, attempt: number) => number),
  };
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url === 'https://hashtagweb3.com/data/jobs-runtime.json') return Response.json(h.disappearBeforeSend && h.employerGets > 0 ? [] : h.jobs);
    if (url.startsWith('https://careers.example.com/roles/')) {
      h.employerGets++;
      assert.equal(init?.method, 'GET');
      const attempt = (h.getsByUrl.get(url) || 0) + 1;
      h.getsByUrl.set(url, attempt);
      const status = h.statusFor ? h.statusFor(url, attempt) : h.employerStatus;
      const matched = h.jobs.find((job) => url === job.link);
      const title = matched?.title || 'Software Engineer';
      const companyName = typeof matched?.company === 'string' ? matched.company : 'Example';
      return new Response(`<html><head><title>${title} at ${companyName}</title></head><body><h1>${title}</h1><p>Build distributed systems at ${companyName}. Work with the infrastructure team.</p><a href="apply">Apply now</a></body></html>`, { status, headers: { 'content-type': 'text/html' } });
    }
    if (url.startsWith('https://api.resend.com/broadcasts?')) return Response.json({ data: [] });
    if (url.startsWith('https://api.resend.com/segments/offline-segment/contacts')) return Response.json({ data: [{ id: 'test-contact', unsubscribed: false }], has_more: false });
    assert.equal(url, 'https://api.resend.com/broadcasts');
    assert.equal(init?.method, 'POST');
    bodies.push(JSON.parse(String(init.body)));
    return Response.json({ id: 'test-broadcast-id' });
  });
  return h;
}

const fresh = (): Job => ({ id: 'source-1', slug: 'engineer1', title: 'Software Engineer', company: 'Example', source: 'Employer', date: new Date(Date.now() - 3600000).toISOString(), active: true, link: 'https://careers.example.com/roles/engineer1' });

test('forced email broadcasts do not send expired, unknown, invalid, future or inactive jobs', async t => {
  const job = fresh();
  const h = harness(t, [{ ...job, date: '2024-03-09T05:33:00.298Z' }, { ...job, date: '' }, { ...job, date: 'bad-date' },
    { ...job, date: new Date(Date.now() + 86400000).toISOString() }, { ...job, active: false }, { ...job, dateVerified: false }]);
  assert.equal((await runDailyBroadcast({ forceSend: true })).status, 'empty');
  assert.equal(h.bodies.length, 0); assert.equal(h.writes.length, 0); assert.equal(h.employerGets, 0);
});

test('email selection refuses dead applications and final send rechecks removal from the live catalog', async t => {
  const h = harness(t, [fresh()]);
  for (const status of [404, 410, 403, 503]) {
    h.employerStatus = status;
    assert.equal((await runDailyBroadcast({ forceSend: true })).status, 'empty');
  }
  h.employerStatus = 200; h.employerGets = 0; h.disappearBeforeSend = true;
  await assert.rejects(runDailyBroadcast({ forceSend: true }), /absent from the live catalog/);
  assert.equal(h.bodies.length, 0); assert.equal(h.writes.length, 0);
});

test('fresh email has complete role bodies, a fresh employer GET before delivery and deduplicated receipts', async t => {
  const h = harness(t, [fresh(), { ...fresh(), id: 'stale', slug: 'marketing4', date: '2024-03-09T05:33:00.298Z' }]);
  const result = await runDailyBroadcast({ forceSend: true });
  assert.equal(result.status, 'sent'); assert.equal(result.broadcastId, 'test-broadcast-id');
  assert.equal(h.employerGets, 2); assert.equal(h.bodies.length, 1);
  const body = h.bodies[0];
  assert.equal(body.subject, '1 new Web3 roles today'); assert.equal(body.send, true);
  assert.equal(body.segment_id, 'offline-segment');
  for (const value of [body.html, body.text]) {
    assert.match(String(value), /Software Engineer/); assert.match(String(value), /Example/);
    assert.match(String(value), /https:\/\/hashtagweb3.com\/engineer1\?utm_source=newsletter/);
    assert.match(String(value), /RESEND_UNSUBSCRIBE_URL/); assert.doesNotMatch(String(value), /marketing4/);
  }
  assert.equal(h.writes.length, 2);
  assert.equal((await runDailyBroadcast({ forceSend: true })).status, 'empty');
  assert.equal(h.bodies.length, 1);
});

test('email dry runs do not create or delete provider drafts', async t => {
  const h = harness(t, [fresh()]);
  assert.equal((await runDailyBroadcast({ dryRun: true })).status, 'dry-run');
  assert.equal(h.bodies.length, 0); assert.equal(h.writes.length, 0);
});

test('a final employer 403 drops that role and still sends the rest', async t => {
  const good = fresh();
  const bad = { ...fresh(), id: 'source-2', slug: 'closed2', title: 'Protocol Engineer', company: 'Other', link: 'https://careers.example.com/roles/closed2' };
  const h = harness(t, [good, bad]);
  h.statusFor = (url, attempt) => url.endsWith('/closed2') && attempt > 1 ? 403 : 200;
  const result = await runDailyBroadcast({ forceSend: true });
  assert.equal(result.status, 'sent');
  assert.equal(result.jobs, 1);
  assert.equal(h.bodies.length, 1);
  const body = h.bodies[0];
  assert.match(String(body.html), /Software Engineer/);
  assert.doesNotMatch(String(body.html), /Protocol Engineer/);
  assert.equal(result.delivery?.jobs.length, 1);
});

test('a final employer 403 on the only selected role skips the send', async t => {
  const h = harness(t, [fresh()]);
  h.statusFor = (_url, attempt) => attempt > 1 ? 403 : 200;
  assert.equal((await runDailyBroadcast({ forceSend: true })).status, 'empty');
  assert.equal(h.bodies.length, 0);
  assert.equal(h.writes.length, 0);
});

test('parallel Resend and SES keep the digest when one final employer check returns 403', async t => {
  const good = fresh();
  const bad = { ...fresh(), id: 'source-2', slug: 'closed2', title: 'Protocol Engineer', company: 'Other', link: 'https://careers.example.com/roles/closed2' };
  const emptyList = path.join(os.tmpdir(), `ses-empty-${Date.now()}.txt`);
  fs.writeFileSync(emptyList, '');
  const h = harness(t, [good, bad]);
  h.statusFor = (url, attempt) => url.endsWith('/closed2') && attempt > 1 ? 403 : 200;
  process.env.SES_JOB_ALERTS_RECIPIENTS_FILE = emptyList;
  delete process.env.SES_JOB_ALERTS_RECIPIENTS;
  delete process.env.SES_JOB_ALERTS_RECIPIENTS_S3_URI;
  const { resend, ses } = await runDailyJobAlertsParallel({ forceSend: true });
  assert.equal(resend.status, 'sent');
  assert.equal(resend.jobs, 1);
  assert.equal(ses.status, 'not-configured');
  assert.equal(h.bodies.length, 1);
  assert.match(String(h.bodies[0].html), /Software Engineer/);
  assert.doesNotMatch(String(h.bodies[0].html), /Protocol Engineer/);
});
