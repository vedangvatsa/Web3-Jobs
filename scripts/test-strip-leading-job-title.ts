#!/usr/bin/env tsx
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  descriptionPlainStartsWithTitle,
  headingEchoesJobTitle,
  stripLeadingDuplicateJobTitleFromHtml,
} from '../src/lib/strip-leading-job-title';
import { sanitizeJobDescriptionHtml } from '../src/lib/sanitize-html';

test('headingEchoesJobTitle matches reordered intern title (int67)', () => {
  assert.equal(
    headingEchoesJobTitle(
      'Systems Build Intern - Waterloo University year 4+ only',
      'Build Systems Intern - Waterloo University year 4+ only',
    ),
    true,
  );
});

test('stripLeadingDuplicateJobTitleFromHtml removes echoed title h3', () => {
  const title = 'Systems Build Intern - Waterloo University year 4+ only';
  const html =
    '<h3><strong>Build Systems Intern - Waterloo University year 4+ only</strong></h3>' +
    '<h3><strong>Remote - Winter Session</strong></h3><p>Body copy.</p>';
  const stripped = stripLeadingDuplicateJobTitleFromHtml(html, title);
  assert.doesNotMatch(stripped, /Build Systems Intern/i);
  assert.match(stripped, /Remote - Winter Session/);
  assert.match(stripped, /Body copy/);
});

test('sanitizeJobDescriptionHtml strips leading title when jobTitle is passed', () => {
  const title = 'Staff Engineer - Platform';
  const html = '<p><strong>Staff Engineer - Platform</strong></p><p>Real overview.</p>';
  const cleaned = sanitizeJobDescriptionHtml(html, 'Acme', title);
  assert.doesNotMatch(cleaned, /Staff Engineer - Platform/);
  assert.match(cleaned, /Real overview/);
});

test('descriptionPlainStartsWithTitle detects stored shard openings', () => {
  const title = 'Staff Engineer - Platform';
  const html = '<h2>Staff Engineer — Platform</h2><p>Details follow.</p>';
  assert.equal(descriptionPlainStartsWithTitle(title, html), true);
});