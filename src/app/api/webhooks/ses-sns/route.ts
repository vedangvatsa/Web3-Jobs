import { NextRequest, NextResponse } from 'next/server';
import {
  isPermanentBounce,
  parseSesNotificationMessage,
} from '@/lib/ses-sns-events';
import { recordSesJobAlertPermanentSuppression } from '@/lib/ses-account-suppression';

export const dynamic = 'force-dynamic';

type SnsEnvelope = {
  Type?: string;
  MessageId?: string;
  Token?: string;
  TopicArn?: string;
  Message?: string;
  SubscribeURL?: string;
};

async function confirmSubscription(envelope: SnsEnvelope): Promise<NextResponse> {
  const url = envelope.SubscribeURL?.trim();
  if (!url || !url.startsWith('https://')) {
    return new NextResponse('Missing SubscribeURL', { status: 400 });
  }
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) {
    return new NextResponse(`Subscription confirm failed: ${res.status}`, { status: 502 });
  }
  return new NextResponse('ok', { status: 200 });
}

async function handleNotification(envelope: SnsEnvelope): Promise<NextResponse> {
  let inner: unknown;
  try {
    inner = JSON.parse(envelope.Message || '');
  } catch {
    return new NextResponse('Invalid Message JSON', { status: 400 });
  }

  const parsed = parseSesNotificationMessage(inner);
  if (!parsed) {
    return new NextResponse('ignored', { status: 200 });
  }

  if (parsed.notificationType === 'Bounce' && !isPermanentBounce(parsed)) {
    return new NextResponse('transient bounce ignored', { status: 200 });
  }

  const reason = parsed.notificationType === 'Complaint' ? 'COMPLAINT' : 'BOUNCE';
  for (const email of parsed.emails) {
    await recordSesJobAlertPermanentSuppression(email, reason);
  }

  return new NextResponse('ok', { status: 200 });
}

export async function POST(request: NextRequest) {
  let envelope: SnsEnvelope;
  try {
    envelope = (await request.json()) as SnsEnvelope;
  } catch {
    return new NextResponse('Invalid JSON', { status: 400 });
  }

  const type = envelope.Type;
  if (type === 'SubscriptionConfirmation') {
    return confirmSubscription(envelope);
  }
  if (type === 'UnsubscribeConfirmation') {
    return new NextResponse('ok', { status: 200 });
  }
  if (type === 'Notification') {
    return handleNotification(envelope);
  }

  return new NextResponse('unknown type', { status: 400 });
}