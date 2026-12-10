import test from 'node:test';
import assert from 'node:assert/strict';
import { selectJobAlertCandidates } from '../src/lib/resend-daily';
import { isWorldwideRemoteJob } from '../src/lib/job-location';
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