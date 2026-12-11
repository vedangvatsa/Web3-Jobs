/**
 * Parse SES event notifications delivered via SNS (bounce / complaint).
 */

export type SesSnsBounceComplaint = {
  notificationType: 'Bounce' | 'Complaint';
  emails: string[];
  bounceType?: string;
  bounceSubType?: string;
  complaintFeedbackType?: string;
};

function uniqueEmails(values: string[]): string[] {
  return [...new Set(values.map((e) => e.trim().toLowerCase()).filter(Boolean))];
}

/** Extract recipient emails from an SES JSON notification (already parsed). */
export function parseSesNotificationMessage(message: unknown): SesSnsBounceComplaint | null {
  if (!message || typeof message !== 'object') return null;
  const m = message as Record<string, unknown>;
  const type = m.notificationType;
  if (type === 'Bounce' && m.bounce && typeof m.bounce === 'object') {
    const bounce = m.bounce as Record<string, unknown>;
    const recipients = Array.isArray(bounce.bouncedRecipients) ? bounce.bouncedRecipients : [];
    const emails = uniqueEmails(
      recipients
        .map((r) => (r && typeof r === 'object' ? String((r as { emailAddress?: string }).emailAddress || '') : ''))
        .filter(Boolean),
    );
    if (!emails.length) return null;
    return {
      notificationType: 'Bounce',
      emails,
      bounceType: typeof bounce.bounceType === 'string' ? bounce.bounceType : undefined,
      bounceSubType: typeof bounce.bounceSubType === 'string' ? bounce.bounceSubType : undefined,
    };
  }
  if (type === 'Complaint' && m.complaint && typeof m.complaint === 'object') {
    const complaint = m.complaint as Record<string, unknown>;
    const recipients = Array.isArray(complaint.complainedRecipients) ? complaint.complainedRecipients : [];
    const emails = uniqueEmails(
      recipients
        .map((r) => (r && typeof r === 'object' ? String((r as { emailAddress?: string }).emailAddress || '') : ''))
        .filter(Boolean),
    );
    if (!emails.length) return null;
    return {
      notificationType: 'Complaint',
      emails,
      complaintFeedbackType:
        typeof complaint.complaintFeedbackType === 'string' ? complaint.complaintFeedbackType : undefined,
    };
  }
  return null;
}

/** Hard / permanent bounces should never be retried. */
export function isPermanentBounce(event: SesSnsBounceComplaint): boolean {
  if (event.notificationType !== 'Bounce') return false;
  const t = (event.bounceType || '').toLowerCase();
  const sub = (event.bounceSubType || '').toLowerCase();
  if (t === 'permanent') return true;
  if (sub.includes('suppressed')) return true;
  if (sub.includes('onaccountsuppressionlist')) return true;
  return false;
}