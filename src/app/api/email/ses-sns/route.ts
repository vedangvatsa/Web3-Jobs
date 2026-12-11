/**
 * SNS HTTPS endpoint for SES bounce/complaint events.
 * Lives under /api/email/* because FAH currently serves /api/email/unsubscribe but
 * returns 404 for /api/webhooks/ses-sns on the same revision (keep webhooks path as alias).
 */
export { POST } from '../../webhooks/ses-sns/route';