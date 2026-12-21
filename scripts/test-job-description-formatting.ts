import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as cheerio from 'cheerio';
import type { Job } from '../src/types';
import { buildSynthesizedJobContent, headingEchoesJobTitle } from '../src/lib/job-guides';
import { getJobContentKey } from '../src/lib/job-slugs';
import { readJobDescriptionStore } from './lib/job-description-store';
import { descriptionFormattingIssues } from './lib/description-format-checks';
import { sanitizeJobDescriptionHtml } from '../src/lib/sanitize-html';
import { formatJobStructuredContent } from '../src/lib/job-structured-content';

const fixture: Job = {
  id: 'formatting-fixture', slug: 'formatting-fixture', title: 'Account Executive',
  company: 'Example', source: 'test', date: '2026-09-20',
  link: 'https://example.com/careers/account-executive',
};
const zones = [
  'Zone A: $155,445.33 - $174,893.33',
  'Zone B: $144,560.00 - $162,656.00',
  'Zone C: $136,794.67 - $153,920.00',
  'Zone D: $128,960.00 - $145,080.00',
];
const note = 'Amounts listed above include target variable compensation.';
const guidelines = 'Candidates may submit up to 9 active applications within a 60-day period.';
const ai = 'We may use automated AI tools to evaluate job applications for efficiency and consistency.';
const raw = `${zones.map(text => `<p>${text}</p>`).join('')}<p>${note}</p>` +
  `<div><p><strong>Application Guidelines</strong></p><p>${guidelines}</p>` +
  `<p><strong>Use of AI in Our Hiring Process</strong></p><p>${ai}</p></div>`;
const html = buildSynthesizedJobContent(fixture, raw);
const $ = cheerio.load(html);
const paragraphs = $('p').map((_, el) => $(el).text().trim()).get();
for (const text of [...zones, note, guidelines, ai]) {
  assert.ok(paragraphs.includes(text), `Expected separate paragraph: ${text}`);
}
assert.deepEqual($('h3').map((_, el) => $(el).text()).get(), [
  'Application Guidelines', 'Use of AI in Our Hiring Process',
]);
assert.doesNotMatch(html, /###BLOCK###|###HEADING###/);

const gsDisability =
  '<p>Responsibilities include trading and client coverage across global markets.</p>' +
  '<p>We are committed to reasonable accommodations during our recruiting process. Learn more: https://www.goldmansachs.com/careers/footer/disability-statement.html</p>';
const gsHtml = buildSynthesizedJobContent(fixture, gsDisability);
const gsPage = cheerio.load(gsHtml);
assert.equal(gsPage('a').length, 0, 'No hyperlinks should remain in sanitized job content');
assert.ok(!gsHtml.includes('https://www.goldmansachs.com'), 'Bare Learn more: URL must not render in output');

const gsOracle =
  '<p>&nbsp;OUR IMPACT<br>Wealth Management<br>Across Wealth Management, Goldman Sachs helps empower clients.</p>' +
  '<p>ABOUT THIS JOB&nbsp;</p>' +
  '<p>Coaches learn through structured programs.</p>' +
  '<p>o Retirement</p><p>o Investing</p>';
const gsOracleHtml = buildSynthesizedJobContent({ ...fixture, company: 'Goldman Sachs' }, gsOracle);
const gsOraclePage = cheerio.load(gsOracleHtml);
assert.ok(gsOraclePage('h3').toArray().some((el) => /OUR IMPACT/i.test(gsOraclePage(el).text())), 'GS OUR IMPACT heading');
assert.equal(gsOraclePage('p').filter((_, el) => /^o\s/i.test(gsOraclePage(el).text())).length, 0, 'GS o-bullets not bare paragraphs');
assert.ok(gsOraclePage('li').length >= 2, 'GS o-bullets become list items');

const cached = cheerio.load(buildSynthesizedJobContent(fixture,
  `<div class="space-y-6"><p>${zones.join(' ')} ${note}Application Guidelines ${guidelines}</p>` +
  `<p>Use of AI in Our Hiring Process ${ai}</p></div>`));
const cachedParagraphs = cached('p').map((_, el) => cached(el).text()).get();
for (const text of [...zones, note, guidelines, ai]) {
  assert.ok(cachedParagraphs.includes(text), `Cached layout must keep a separate paragraph: ${text}`);
}
assert.deepEqual(cached('h3').map((_, el) => cached(el).text()).get(), [
  'Application Guidelines', 'Use of AI in Our Hiring Process',
]);
assert.doesNotMatch(cached.html(), /compensation\.Application/);

const trailingGuidelines = buildSynthesizedJobContent(fixture,
  '<p>We hire across engineering and operations with a structured interview loop for every listed role.</p>' +
  '<p><strong>Application Guidelines</strong></p>');
const trailingPage = cheerio.load(trailingGuidelines);
assert.ok(
  trailingPage('h3').toArray().some((el) => trailingPage(el).text() === 'Application Guidelines'),
  'Trailing Application Guidelines heading must remain an h3',
);

const cachedStrongHeading = cheerio.load(buildSynthesizedJobContent(fixture,
  '<div class="space-y-6"><p>Zone A: $155,445.33 - $174,893.33</p>' +
  '<p><strong>Application Guidelines</strong></p><p>Candidates may submit up to 9 active applications within a 60-day period.</p></div>'));
assert.ok(
  cachedStrongHeading('h3').toArray().some((el) => cachedStrongHeading(el).text() === 'Application Guidelines'),
  'Cached Application Guidelines strong paragraph must become an h3',
);

const independent = [
  'Build and maintain production systems with a distributed engineering team',
  'collaborate with colleagues to deliver the product roadmap and support customers',
];
const parsed = cheerio.load(buildSynthesizedJobContent(fixture,
  independent.map(text => `<p>${text}</p>`).join('')));
assert.deepEqual(parsed('p').map((_, el) => parsed(el).text().trim()).get(), independent);

const structured = `<p>${independent.join('. ')}.</p><h3><br><strong>How We Work</strong></h3>` +
  '<ol start="3"><li>Submit application<ul><li>Attach resume</li><li>Include portfolio</li></ul></li><li value="7">Attend interview</li></ol>' +
  '<table><thead><tr><th>Location</th><th>Pay</th></tr></thead><tbody><tr><td>London</td><td>GBP 100,000</td></tr></tbody></table>' +
  '<pre><code># Not a section heading\nconst value = "&lt;div&gt;";\n  return value;</code></pre>';
const renderedStructure = buildSynthesizedJobContent(fixture, sanitizeJobDescriptionHtml(structured));
const dom = cheerio.load(renderedStructure);
assert.equal(dom('ol').attr('start'), '3');
assert.equal(dom('ol > li[value="7"]').text().trim(), 'Attend interview');
assert.equal(dom('ol > li > ul > li').length, 2);
assert.equal(dom('table tr').length, 2);
assert.equal(dom('td').last().text(), 'GBP 100,000');
assert.equal(dom('pre code').text(), '# Not a section heading\nconst value = "<div>";\n  return value;');
assert.ok(dom('h3').toArray().some(el => dom(el).text() === 'How We Work'));
assert.deepEqual(descriptionFormattingIssues(renderedStructure), []);
const malformedList = '<ul><div><p><strong>Requirements</strong></p><li>First</li><h3>Second section</h3><li>Second</li></div></ul>';
const repairedList = formatJobStructuredContent(malformedList);
assert.deepEqual(descriptionFormattingIssues(repairedList), []);
assert.equal(cheerio.load(repairedList)('li').length, 2);
assert.equal(formatJobStructuredContent(repairedList), repairedList, 'Structured formatting must be idempotent');
assert.ok(descriptionFormattingIssues('<h3></h3><p>## Heading</p><ul><p>Invalid item</p></ul>').length >= 3);

const binanceSource = '<div><strong>About Binance Accelerator Program</strong></div>' +
  '<div>The internship includes backend development, testing and documentation for the KYB system.</div>' +
  '<div><strong>Who may apply</strong></div><div>Current university students and recent graduates.</div>' +
  '<div><em>*Terms of employment / engagement shall be subject to contract and local applicable laws</em></div>' +
  '<h3>Responsibilities</h3><ul><li>Maintain the KYB backend system</li>' +
  '<li>Demonstrate strong troubleshooting skills to solve problems reported by the QA team<br>Assist the CS team to solve customer problems and classify them for system improvement</li></ul>' +
  '<h3>Requirements</h3><ul><li>Solid Java foundation</li><li>Familiar with MySQL</li></ul>' +
  '<div><span style="font-size: 16px;">Why Binance</span></div>' +
  '<div>• Competitive salary and company benefits</div><div>• Work-from-home arrangement</div>' +
  '<div><em>By submitting a job application, you confirm that you have read and agree to our&nbsp;<a href="https://www.binance.com/en/candidate/privacy/notice">Candidate Privacy Notice</a>.</em></div>';
for (const source of [binanceSource, sanitizeJobDescriptionHtml(binanceSource, 'Binance')]) {
  const rendered = buildSynthesizedJobContent({ ...fixture, company: 'Binance' }, source);
  const binance = cheerio.load(rendered);
  const responsibilities = binance('h3').filter((_, heading) => binance(heading).text() === 'Key Responsibilities').next('ul');
  assert.equal(responsibilities.children('li').length, 2);
  assert.equal(responsibilities.children('li').last().find('br').length, 1, 'Employer line breaks inside responsibilities must survive');
  assert.equal(binance('h3').filter((_, heading) => binance(heading).text() === 'Why Binance').next('ul').children('li').length, 2);
  assert.equal(binance('p > em').filter((_, note) => binance(note).text().startsWith('Terms of employment')).length, 1);
  assert.doesNotMatch(binance.root().text(), /By submitting a job application|agree to our\s*\./);
  assert.deepEqual(descriptionFormattingIssues(rendered), []);
}
const quotedNote = cheerio.load(buildSynthesizedJobContent({ ...fixture, company: 'Binance' },
  binanceSource + '<blockquote><p><em>*A source footnote inside quoted material.</em></p></blockquote>'));
assert.equal(quotedNote('blockquote em').text(), '*A source footnote inside quoted material.');
assert.doesNotMatch(quotedNote.html(), /###STRUCTURE:/);

// Footnote <em>*…</em> becomes a STRUCTURE placeholder; if adjacent text is
// fused onto the same line, the marker must still render as structured HTML
// and never appear in visible copy (mgr280-style job-markup-leak).
const fusedStructureSource =
  '<p>Product feedback: share what clients need to help us improve our products and processes.</p>' +
  '<p><em>*Structured footnote that must render without leaking markers.</em></p>' +
  '<ul><li>Nested<ul><li>Item</li></ul></li></ul>';
const fusedStructureHtml = buildSynthesizedJobContent(fixture, fusedStructureSource);
assert.doesNotMatch(fusedStructureHtml, /###STRUCTURE:/);
assert.doesNotMatch(cheerio.load(fusedStructureHtml).root().text(), /###STRUCTURE:/);
assert.deepEqual(descriptionFormattingIssues(fusedStructureHtml), []);

const jobs: Job[] = JSON.parse(fs.readFileSync('content/jobs-cache.json', 'utf8'));
const store = readJobDescriptionStore();
let checked = 0;
for (const job of jobs.filter(job => job.active !== false)) {
  const source = store.descriptions[getJobContentKey(job)] || job.description || '';
  if (!/Zone A:|Application Guidelines|Use of AI in Our Hiring Process/.test(source)) continue;
  const original = cheerio.load(source);
  const output = cheerio.load(buildSynthesizedJobContent(job, source));
  const renderedParagraphs = output('p').map((_, el) => output(el).text()).get();
  const originalZones = original('p').map((_, el) => original(el).text().trim()).get()
    .filter(text => /^Zone [A-D]:/.test(text))
    .flatMap(text => text.match(/Zone [A-D]:\s*\(?\$[\d,.]+\s*[-–—]\s*\$[\d,.]+\)?/g) || []);
  for (const zone of originalZones) {
    const label = zone.match(/^Zone [A-D]:/)![0];
    const row = renderedParagraphs.find(text => text.startsWith(label));
    assert.ok(row, `${job.slug}: missing standalone ${label}`);
    assert.equal((row.match(/Zone [A-D]:/g) || []).length, 1, `${job.slug}: salary rows fused: ${row}; source: ${zone}`);
    const amounts = zone.match(/\$[\d,.]+/g) || [];
    for (const amount of amounts) assert.ok(row.includes(amount), `${job.slug}: lost salary ${amount}`);
  }
  for (const heading of ['Application Guidelines', 'Use of AI in Our Hiring Process']) {
    const sourceHeading = original('strong,b,h1,h2,h3,h4').toArray()
      .some(el => original(el).text().trim() === heading);
    if (sourceHeading) {
      assert.ok(output('h3').toArray().some(el => output(el).text() === heading),
        `${job.slug}: lost heading ${heading}`);
    }
  }
  checked++;
}
assert.ok(checked > 0, 'Expected matching employer descriptions');

assert.equal(
  headingEchoesJobTitle(
    'Systems Build Intern - Waterloo University year 4+ only',
    'Build Systems Intern - Waterloo University year 4+ only',
  ),
  true,
  'Reordered title tokens should still count as a title echo',
);
const braveInt67: Job = {
  id: '8412598',
  slug: 'int67',
  title: 'Systems Build Intern - Waterloo University year 4+ only',
  company: 'Brave',
  source: 'Greenhouse: Brave [brave]',
  date: '2026-11-23',
  link: 'https://job-boards.greenhouse.io/brave/jobs/8412598',
};
const braveTitleEchoSource =
  '<h3><strong>Build Systems Intern - Waterloo University year 4+ only</strong></h3>' +
  '<h3><strong>Remote - Winter Session</strong></h3><p>About Brave</p>' +
  '<p>Brave is on a mission to protect the human right to privacy online with a browser that blocks trackers by default and rewards attention fairly.</p>' +
  '<p>You will work with build tooling and CI pipelines alongside experienced engineers during the winter session.</p>';
const braveInt67Html = buildSynthesizedJobContent(braveInt67, braveTitleEchoSource);
const $braveInt67 = cheerio.load(braveInt67Html);
const braveHeadings = $braveInt67('h3').map((_, el) => $braveInt67(el).text()).get();
assert.deepEqual(braveHeadings, ['Remote - Winter Session'], 'Title-echo h3 should not render under page H1');

const mudrexCseSource =
  '<p><strong><strong>About Mudrex</strong></strong> Mudrex is one of India\'s leading crypto investment platforms.</p>' +
  '<p><strong><strong>The role of Customer</strong></strong><span> Success at Mudrex is the front line of customer trust. You\'ll own end-to-end interactions across chat, email, calls, and social.</span></p>' +
  '<p><strong><strong>What you\'ll do</strong></strong></p>' +
  '<ul><li>Resolve customer queries across chat, email, calls, and social channels</li></ul>' +
  '<p><strong><strong>Added Advantage </strong></strong>if experience is in fintech, crypto/Web3, trading platforms, or wealth management.</p>';
const mudrexRendered = buildSynthesizedJobContent({ ...fixture, company: 'Mudrex', title: 'Customer Success Executive' }, mudrexCseSource);
const $mudrex = cheerio.load(mudrexRendered);
const mudrexHeadings = $mudrex('h3').map((_, el) => $mudrex(el).text()).get();
assert.deepEqual(mudrexHeadings, ['About Mudrex', 'Key Responsibilities']);
assert.ok(
  $mudrex('p').toArray().some((el) => $mudrex(el).text().startsWith('The role of Customer Success at Mudrex is')),
  'Nested strong mid-phrase must not split into phantom heading',
);
assert.ok(
  $mudrex('p').toArray().some((el) => $mudrex(el).text().startsWith('Added Advantage if experience is in fintech')),
  'Added Advantage nested strong must remain intact inline in paragraph',
);

console.log(`Job formatting regression passed: fixtures and ${checked} matching published descriptions.`);
