import { NextRequest, NextResponse } from 'next/server';
import { verifyUnsubscribeToken } from '@/lib/email-unsubscribe';
import { recordSesJobAlertPermanentSuppression } from '@/lib/ses-account-suppression';
import { unsubscribeEmailInResend } from '@/lib/resend-unsubscribe';

export const dynamic = 'force-dynamic';

function result(message: string, status = 200) {
  return new NextResponse(message, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}

async function unsubscribe(token: string | null) {
  const email = token ? verifyUnsubscribeToken(token) : null;
  if (!email) return result('Invalid unsubscribe link.', 400);

  await recordSesJobAlertPermanentSuppression(email, 'UNSUBSCRIBE');

  if (process.env.RESEND_API_KEY) {
    try {
      const ok = await unsubscribeEmailInResend(email);
      if (!ok) {
        console.warn('[unsubscribe] Resend contact update failed; SES suppression recorded for', email);
      }
    } catch (err) {
      console.error('[unsubscribe] Resend', err);
    }
  }

  return result('You have been unsubscribed from Hashtag Web3 job alerts.');
}

export async function GET(request: NextRequest) {
  return unsubscribe(request.nextUrl.searchParams.get('token'));
}

export async function POST(request: NextRequest) {
  return unsubscribe(request.nextUrl.searchParams.get('token'));
}