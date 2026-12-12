/**
 * Shared email list hygiene (generic/catch-all locals). Keep in sync with clean-email-list.mjs.
 */

export const FILTER_BROAD = true;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const GENERIC_LOCAL_PARTS = new Set([
  'info', 'hello', 'contact', 'contacts', 'support', 'sales', 'team', 'office', 'admin',
  'administrator', 'careers', 'jobs', 'job', 'hr', 'hiring', 'recruiters', 'recruiter',
  'recruitment', 'noreply', 'no-reply', 'donotreply', 'do-not-reply', 'newsletter',
  'marketing', 'billing', 'help', 'helpdesk', 'enquiries', 'enquiry', 'inquiry',
  'inquiries', 'service', 'services', 'mail', 'email', 'all', 'everyone', 'staff',
  'general', 'press', 'media', 'pr', 'legal', 'privacy', 'security', 'abuse',
  'postmaster', 'webmaster', 'hostmaster', 'feedback', 'customerservice', 'customer',
  'customers', 'partners', 'partner', 'business', 'ops', 'operations', 'finance',
  'accounts', 'accounting', 'payroll', 'dev', 'engineering', 'tech', 'it', 'hrteam',
  'people', 'talent', 'talents', 'career', 'work', 'jobsapply', 'apply', 'intern',
  'interns', 'officeadmin', 'reception', 'frontdesk', 'concierge', 'orders', 'order',
  'returns', 'refunds', 'subscription', 'subscriptions', 'unsubscribe', 'list',
  'listserve', 'listserv', 'community', 'social', 'events', 'event', 'education',
  'academy', 'training', 'learn', 'school', 'university', 'admissions', 'admission',
  'registrar', 'alumni', 'students', 'student', 'faculty', 'department', 'dept',
  'board', 'ceo', 'founders', 'founder', 'management', 'exec', 'executive',
  'hello-world',
]);

const GENERIC_PREFIXES = [
  'noreply',
  'no-reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'bounce',
  'unsubscribe',
];

const TEST_LOCAL_RE =
  /^(test|testing|demo|sample|fake|dummy|example|null|void|nobody|noone|user\d*|admin@test|email@test)/i;

const GENERIC_NORMALIZED = new Set(
  [...GENERIC_LOCAL_PARTS].map(p => p.replace(/-/g, '')),
);

export function baseLocal(local) {
  const plus = local.indexOf('+');
  if (plus === -1) return local;
  return local.slice(0, plus);
}

export function splitEmail(email) {
  const at = email.lastIndexOf('@');
  if (at <= 0) return null;
  return { local: email.slice(0, at), domain: email.slice(at + 1) };
}

export function genericReason(local, filterBroad = FILTER_BROAD) {
  const base = baseLocal(local);

  if (GENERIC_LOCAL_PARTS.has(base)) {
    return 'generic_exact';
  }

  for (const pref of GENERIC_PREFIXES) {
    if (base === pref || base.startsWith(`${pref}.`) || base.startsWith(`${pref}-`) || base.startsWith(`${pref}_`)) {
      return 'generic_prefix';
    }
  }

  if (filterBroad) {
    const baseNorm = base.replace(/[._-]/g, '');
    if (GENERIC_NORMALIZED.has(baseNorm)) {
      return 'generic_broad_normalized';
    }
    for (const g of GENERIC_LOCAL_PARTS) {
      if (
        base === g ||
        base.startsWith(`${g}.`) ||
        base.startsWith(`${g}-`) ||
        base.startsWith(`${g}_`)
      ) {
        if (base.length <= g.length + 20) {
          return 'generic_broad_variant';
        }
      }
    }
    if (TEST_LOCAL_RE.test(base)) {
      return 'test_pattern';
    }
  }

  return null;
}

export function isEligibleContact(email, { unsubscribed = false } = {}) {
  if (unsubscribed) return { ok: false, reason: 'unsubscribed' };
  if (!EMAIL_RE.test(email)) return { ok: false, reason: 'invalid' };
  const parts = splitEmail(email);
  if (!parts) return { ok: false, reason: 'invalid' };
  const g = genericReason(parts.local, FILTER_BROAD);
  if (g) return { ok: false, reason: g };
  return { ok: true };
}