import test from 'node:test';
import assert from 'node:assert/strict';
import { selectJobAlertCandidates } from '../src/lib/resend-daily';
import { isWorldwideRemoteJob } from '../src/lib/job-location';
import {
  freezeFirstSeenListingDate,
  greenhouseBoardPostingDate,
  preserveOriginalJobDate,
  type JobDateHistory,
} from '../src/lib/job-source-date';
import { getJobIdentity } from '../src/lib/job-slugs';
import type { Job } from '../src/types';

const NOW = Date.parse('2026-06-15T12:00:00.000Z');

function base(overrides: Partial<Job> & Pick<Job, 'id' | 'title' | 'company'>): Job {
  return {
    link: 'https://careers.example.com/roles/x',
    source: 'Test',
    date: '2026-06-14T00:00:00.000Z',
    active: true,
    dateVerified: true,
    ...overrides,
  };
}

test('isWorldwideRemoteJob matches resolveJobLocation worldwide only', () => {
  assert.equal(
    isWorldwideRemoteJob(base({ id: 'ww', title: 'Engineer — Remote Worldwide', company: 'A' })),
    true,
  );
  assert.equal(
    isWorldwideRemoteJob(base({ id: 'us', title: 'Engineer', company: 'B', location: 'Remote', isRemote: true })),
    false,
  );
  assert.equal(
    isWorldwideRemoteJob(base({ id: 'ny', title: 'Engineer', company: 'C', location: 'New York, NY' })),
    false,
  );
});

test('selectJobAlertCandidates ranks worldwide remote before newer non-worldwide jobs', () => {
  const olderWorldwide = base({
    id: 'ww-old',
    title: 'Backend Engineer (Remote, Global)',
    company: 'WorldCo',
    date: '2026-06-10T00:00:00.000Z',
  });
  const newerOnsite = base({
    id: 'onsite-new',
    title: 'Protocol Engineer',
    company: 'ChainCo',
    location: 'San Francisco, CA',
    date: '2026-06-14T23:00:00.000Z',
  });
  const selected = selectJobAlertCandidates([newerOnsite, olderWorldwide], new Set(), 10, NOW);
  assert.deepEqual(selected.map((j) => j.id), ['ww-old', 'onsite-new']);
});

test('selectJobAlertCandidates sorts by date within each worldwide tier', () => {
  const wwNewer = base({
    id: 'ww-new',
    title: 'Staff Engineer — Worldwide Remote',
    company: 'A',
    date: '2026-06-14T00:00:00.000Z',
  });
  const wwOlder = base({
    id: 'ww-old',
    title: 'Staff Engineer — Global Remote',
    company: 'B',
    date: '2026-06-12T00:00:00.000Z',
  });
  const selected = selectJobAlertCandidates([wwOlder, wwNewer], new Set(), 10, NOW);
  assert.deepEqual(selected.map((j) => j.id), ['ww-new', 'ww-old']);
});

test('selectJobAlertCandidates applies two-per-company cap after full sort', () => {
  const jobs = [
    base({ id: 'c1a', title: 'Remote Worldwide — Role A', company: 'SameCo', date: '2026-06-14T00:00:00.000Z' }),
    base({ id: 'c1b', title: 'Remote Worldwide — Role B', company: 'SameCo', date: '2026-06-13T00:00:00.000Z' }),
    base({ id: 'c1c', title: 'Remote Worldwide — Role C', company: 'SameCo', date: '2026-06-12T00:00:00.000Z' }),
    base({ id: 'other', title: 'Engineer', company: 'OtherCo', location: 'Berlin, Germany', date: '2026-06-11T00:00:00.000Z' }),
  ];
  const selected = selectJobAlertCandidates(jobs, new Set(), 10, NOW);
  assert.deepEqual(selected.map((j) => j.id), ['c1a', 'c1b', 'other']);
});

test('a job included yesterday is not selected today, and a new slug is', () => {
  const repeated = base({
    id: '5413464008',
    slug: 'cmp315',
    title: 'Compliance Officer, Japan',
    company: 'Mesh',
    location: 'Tokyo, Japan',
    date: '2026-06-15T00:00:00.000Z',
  });
  const sameSlugNewId = base({
    id: '999',
    slug: 'cmp315',
    title: 'Compliance Officer, Japan',
    company: 'Mesh',
    location: 'Tokyo, Japan',
    date: '2026-06-15T04:00:00.000Z',
  });
  const fresh = base({
    id: 'fresh-1',
    slug: 'eng999',
    title: 'Protocol Engineer',
    company: 'OtherCo',
    location: 'Berlin, Germany',
    date: '2026-06-14T12:00:00.000Z',
  });
  const selected = selectJobAlertCandidates(
    [repeated, sameSlugNewId, fresh],
    new Set(['5413464008', 'slug:cmp315']),
    10,
    NOW,
  );
  assert.deepEqual(selected.map((job) => job.slug), ['eng999']);
});

test('legacy sent ids still exclude the same posting the next day', () => {
  const sentYesterday = base({
    id: '5413459008',
    slug: 'sls672',
    title: 'Director, Japan Business Development and Responsible Director',
    company: 'Mesh',
    location: 'Tokyo, Japan',
    date: '2026-06-15T00:00:00.000Z',
  });
  const genuine = base({
    id: 'fresh-2',
    slug: 'eng1000',
    title: 'Staff Engineer',
    company: 'NewCo',
    location: 'Berlin, Germany',
    date: '2026-06-14T08:00:00.000Z',
  });
  const selected = selectJobAlertCandidates([sentYesterday, genuine], new Set(['5413459008']), 10, NOW);
  assert.deepEqual(selected.map((job) => job.slug), ['eng1000']);
});

test('Greenhouse board fetch-day stamps are not daily digest candidates', () => {
  const stamped = base({
    id: '5413464008',
    slug: 'cmp315',
    title: 'Compliance Officer, Japan',
    company: 'Mesh',
    location: 'Tokyo, Japan',
    date: '2026-06-15',
    dateSource: 'Greenhouse board open listing',
  });
  const real = base({
    id: 'real-1',
    slug: 'eng1001',
    title: 'Engineer',
    company: 'OtherCo',
    location: 'Berlin, Germany',
    date: '2026-06-14T00:00:00.000Z',
    dateSource: 'Greenhouse.first_published',
  });
  const selected = selectJobAlertCandidates([stamped, real], new Set(), 10, NOW);
  assert.deepEqual(selected.map((job) => job.id), ['real-1']);
});

test('greenhouse board ingest keeps first_published instead of the fetch day', () => {
  const posting = greenhouseBoardPostingDate('2026-09-02T00:32:05-04:00');
  assert.equal(posting.date, '2026-09-02T00:32:05-04:00');
  assert.equal(posting.dateSource, 'Greenhouse.first_published');
  assert.equal(posting.dateVerified, true);
  assert.deepEqual(greenhouseBoardPostingDate(''), { date: '', dateVerified: false });
});

test('open listing dates do not move forward on later ingests', () => {
  const history: JobDateHistory = {};
  const job = base({
    id: 'rev1',
    slug: 'an1',
    title: 'Analyst',
    company: 'Revolut',
    link: 'https://www.revolut.com/careers/position/analyst-rev1/',
    date: '',
    dateVerified: false,
  });
  const first = freezeFirstSeenListingDate(job, [], history, 'Revolut Careers open listing', new Date('2026-12-09T08:00:00.000Z'));
  assert.equal(first.date, '2026-12-09');
  const next = freezeFirstSeenListingDate(
    { ...job, date: '2026-12-14', dateVerified: true, dateSource: 'Revolut Careers open listing' },
    [first],
    history,
    'Revolut Careers open listing',
    new Date('2026-12-14T08:00:00.000Z'),
  );
  assert.equal(next.date, '2026-12-09');
  assert.equal(history[getJobIdentity(job)].date, '2026-12-09');
});

test('a later Greenhouse fetch day cannot replace first_published', () => {
  const job = base({
    id: '5413464008',
    slug: 'cmp315',
    title: 'Compliance Officer, Japan',
    company: 'Mesh',
    link: 'https://job-boards.greenhouse.io/mesh/jobs/5413464008',
    date: '2026-09-02T00:32:05-04:00',
    dateSource: 'Greenhouse.first_published',
    source: 'Greenhouse: Mesh [mesh]',
  });
  const poisoned: JobDateHistory = {
    [getJobIdentity(job)]: { date: '2026-12-14', dateVerified: true, dateSource: 'Greenhouse board open listing' },
  };
  const recovered = preserveOriginalJobDate(job, poisoned);
  assert.equal(recovered.date, '2026-09-02T00:32:05-04:00');
  assert.equal(recovered.dateSource, 'Greenhouse.first_published');
  const stamped = preserveOriginalJobDate(
    { ...job, date: '2026-12-15', dateSource: 'Greenhouse board open listing' },
    poisoned,
  );
  assert.equal(stamped.date, '2026-09-02T00:32:05-04:00');
});

test('selectJobAlertCandidates deduplicates same company + title across multiple postings', () => {
  const dup1 = base({
    id: 'b1',
    slug: 'infra134',
    title: 'Senior Software Engineer, Service Infrastructure - Compute & Observability',
    company: 'Block',
    location: 'New York, NY',
  });
  const dup2 = base({
    id: 'b2',
    slug: 'infra133',
    title: 'Senior Software Engineer, Service Infrastructure - Compute & Observability',
    company: 'Block',
    location: 'San Francisco, CA',
  });
  const other = base({
    id: 'b3',
    slug: 'pm900',
    title: 'Product Manager',
    company: 'Block',
  });
  const selected = selectJobAlertCandidates([dup1, dup2, other], new Set(), 10, NOW);
  assert.deepEqual(selected.map((j) => j.id), ['b1', 'b3']);
});