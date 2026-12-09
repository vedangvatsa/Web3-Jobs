/**
 * Detect and remove job-description openings that repeat the page title
 * (common ATS pattern: title as first <h1>/<h3> or plain-text line).
 */
import * as cheerio from 'cheerio';

export function normalizeComparableJobTitleText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u2013\u2014\u2212–—]/g, '-')
    .replace(/[^\w\s-+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactHeadingNorm(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function normalizedTitleTokenKey(text: string): string {
  return normalizeComparableJobTitleText(text).split(/\s+/).filter(Boolean).sort().join('');
}

/** Same title after whitespace/dash/case normalization, or same word multiset (reordered ATS titles). */
export function jobTitlesEquivalent(a: string, b: string): boolean {
  return headingEchoesJobTitle(a, b) || headingEchoesJobTitle(b, a);
}

/** True when ATS copy repeats the page title as a heading or opening line. */
export function headingEchoesJobTitle(jobTitle: string, headingText: string): boolean {
  if (!jobTitle?.trim() || !headingText?.trim()) return false;
  const cleaned = headingText.replace(/\s+/g, ' ').trim();
  if (cleaned.length >= 120) return false;
  const titleNorm = compactHeadingNorm(jobTitle);
  const headNorm = compactHeadingNorm(cleaned);
  if (titleNorm.length < 8 || headNorm.length < 8) return false;
  if (headNorm.includes(titleNorm) || titleNorm.includes(headNorm)) return true;
  return normalizedTitleTokenKey(jobTitle) === normalizedTitleTokenKey(cleaned);
}

function stripTagsToPlain(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function blockText($: cheerio.CheerioAPI, el: cheerio.AnyNode): string {
  return $(el).text().replace(/\s+/g, ' ').trim();
}

function isTitleEchoBlock($: cheerio.CheerioAPI, el: cheerio.AnyNode, title: string): boolean {
  if (el.type !== 'tag') return false;
  const tag = el.tagName?.toLowerCase();
  if (!tag) return false;

  if (/^h[1-6]$/.test(tag)) {
    return headingEchoesJobTitle(title, blockText($, el));
  }

  if (tag === 'p') {
    const text = blockText($, el);
    if (!text || text.length > 200) return false;
    return headingEchoesJobTitle(title, text);
  }

  if (tag === 'div') {
    const className = ($(el).attr('class') || '').toLowerCase();
    const children = $(el).children().toArray().filter((child) => {
      if (child.type !== 'tag') return false;
      return child.tagName && !/^(br|hr)$/i.test(child.tagName);
    });
    if (children.length === 1 && children[0].type === 'tag' && /^h[1-6]$/.test(children[0].tagName)) {
      return headingEchoesJobTitle(title, blockText($, children[0]));
    }
    if (className.includes('content-intro') && children.length === 1) {
      return isTitleEchoBlock($, children[0], title);
    }
  }

  return false;
}

function contentRoot($: cheerio.CheerioAPI): cheerio.Cheerio<cheerio.AnyNode> {
  const body = $('body');
  if (body.length) return body;
  return $.root();
}

function firstMeaningfulBlockText(html: string): string {
  const $ = cheerio.load(html || '', { decodeEntities: false });
  for (const el of contentRoot($).children().toArray()) {
    if (el.type === 'text' && !String(el.data || '').trim()) continue;
    if (el.type !== 'tag') continue;
    const text = blockText($, el);
    if (text) return text;
  }
  return '';
}

/** True when stored HTML still opens with the catalog title (before render-time strip). */
export function descriptionPlainStartsWithTitle(title: string, html: string): boolean {
  if (!title?.trim() || !html?.trim()) return false;

  const plain = stripTagsToPlain(html);
  const nTitle = normalizeComparableJobTitleText(title);
  const nPlain = normalizeComparableJobTitleText(plain);
  if (nPlain.startsWith(nTitle)) {
    const tail = nPlain.slice(nTitle.length).trim();
    if (!tail || tail.length < 40) return true;
  }

  const lead = firstMeaningfulBlockText(html);
  if (lead && headingEchoesJobTitle(title, lead)) return true;

  return false;
}

export function stripLeadingDuplicateJobTitleFromHtml(html: string, title: string): string {
  if (!html?.trim() || !title?.trim()) return html;

  const $ = cheerio.load(html, { decodeEntities: false });
  const host = contentRoot($);
  let removed = true;

  while (removed) {
    removed = false;
    const children = host.children().toArray();
    if (children.length === 0) break;

    const first = children[0];
    if (first.type === 'text' && !String(first.data || '').trim()) {
      $(first).remove();
      removed = true;
      continue;
    }
    if (first.type !== 'tag') break;

    if (isTitleEchoBlock($, first, title)) {
      $(first).remove();
      removed = true;
    }
  }

  const out = host.html()?.trim() || '';
  return out || html.trim();
}