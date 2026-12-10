/** Shared From header for job alerts (Resend broadcasts + SES parallel). */
export const DEFAULT_EMAIL_FROM = 'Alex from Hashtag Web3 <alex@hi.hashtagweb3.com>';

export const DEFAULT_EMAIL_FROM_ADDRESS = 'alex@hi.hashtagweb3.com';

/** @deprecated alias */
export const DEFAULT_JOB_ALERT_FROM = DEFAULT_EMAIL_FROM;

/** @deprecated alias */
export const DEFAULT_JOB_ALERT_EMAIL = DEFAULT_EMAIL_FROM_ADDRESS;

export function parseEmailAddress(fromHeader: string): string {
  const m = fromHeader.match(/<([^>]+)>/);
  return (m ? m[1] : fromHeader).trim();
}

export function assertValidFromHeader(fromHeader: string, label = 'From'): void {
  const bare = parseEmailAddress(fromHeader);
  if (!bare.includes('@')) {
    throw new Error(`${label} must look like an email address (got ${JSON.stringify(fromHeader)})`);
  }
}

export function resolveEmailFrom(env: NodeJS.ProcessEnv = process.env): string {
  return env.EMAIL_FROM?.trim() || DEFAULT_EMAIL_FROM;
}

/** @deprecated alias */
export function resolveJobAlertFrom(env: NodeJS.ProcessEnv = process.env): string {
  return resolveEmailFrom(env);
}

/** @deprecated alias */
export function bareEmailFromFromHeader(fromHeader: string): string {
  return parseEmailAddress(fromHeader);
}