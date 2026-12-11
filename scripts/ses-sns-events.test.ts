import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPermanentBounce, parseSesNotificationMessage } from '@/lib/ses-sns-events';

test('parseSesNotificationMessage: permanent bounce', () => {
  const parsed = parseSesNotificationMessage({
    notificationType: 'Bounce',
    bounce: {
      bounceType: 'Permanent',
      bouncedRecipients: [{ emailAddress: 'Bad@Example.com' }],
    },
  });
  assert.ok(parsed);
  assert.equal(parsed!.notificationType, 'Bounce');
  assert.deepEqual(parsed!.emails, ['bad@example.com']);
  assert.equal(isPermanentBounce(parsed!), true);
});

test('parseSesNotificationMessage: complaint', () => {
  const parsed = parseSesNotificationMessage({
    notificationType: 'Complaint',
    complaint: {
      complainedRecipients: [{ emailAddress: 'a@b.co' }],
    },
  });
  assert.ok(parsed);
  assert.equal(parsed!.notificationType, 'Complaint');
  assert.deepEqual(parsed!.emails, ['a@b.co']);
});