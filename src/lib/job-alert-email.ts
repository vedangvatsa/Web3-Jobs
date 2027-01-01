/**
 * Shared daily job-alert email bodies (Resend broadcasts + SES parallel list).
 */

import { sanitizeCompanyForSocial, shortenJobTitleForSocial } from '@/lib/social-share-constants.mjs';

export interface JobAlertListing {
  title: string;
  company: string;
  location: string;
  salary?: string;
  url: string;
  tags: string[];
}

export const RESEND_UNSUBSCRIBE_PLACEHOLDER = '{{{RESEND_UNSUBSCRIBE_URL}}}';

const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || 'https://hashtagweb3.com';

export const JOB_ALERT_FONT_STACK =
  "'Inter', Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export function jobAlertSubject(jobCount: number): string {
  return `${jobCount} new Web3 roles today`;
}

function formatJobAlertLine(job: JobAlertListing): string {
  const company = sanitizeCompanyForSocial(job.company);
  const title = shortenJobTitleForSocial(job.title);
  return `${company} is hiring ${title}`;
}

export function buildJobAlertHtml(jobs: JobAlertListing[]): string {
  const jobsHTML = jobs
    .map((job) => {
      const headline = formatJobAlertLine(job);
      return `
   <div style="padding: 14px 0; border-bottom: 1px solid #e5e7eb;">
    <div style="color: #111827; font-size: 16px; font-weight: 600;">
     ${headline}
    </div>
   </div>
  `;
    })
    .join('');

  const browse = siteUrl();

  return `
   <!DOCTYPE html>
   <html>
    <head>
     <meta charset="utf-8">
     <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: ${JOB_ALERT_FONT_STACK}; line-height: 1.5; color: #111827; background-color: #ffffff; margin: 0; padding: 0;">
     <div style="max-width: 640px; margin: 0 auto; padding: 24px;">
      <div style="padding: 8px 0 18px 0; border-bottom: 2px solid #111827;">
       <div style="font-size: 20px; font-weight: 700; letter-spacing: 0.2px; color: #111827;">Daily Job Alerts by Hashtag Web3</div>
      </div>
      <div style="padding: 18px 0;">
       <div style="font-size: 20px; font-weight: 700; margin-bottom: 14px;">${jobs.length} new roles today</div>
       ${jobsHTML}
       <div style="margin-top: 22px; text-align: center;">
        <a href="${browse}"
          style="display: inline-block; background-color: #111827; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 28px; border-radius: 8px;">
         View all open roles →
        </a>
       </div>
       <div style="margin-top: 18px; font-size: 12px; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 12px; text-align: center;">
        <p style="margin: 8px 0; font-size: 11px;">
         <a href="${RESEND_UNSUBSCRIBE_PLACEHOLDER}" style="color: #9ca3af; text-decoration: underline;">Unsubscribe</a>
        </p>
       </div>
      </div>
     </div>
    </body>
   </html>
  `;
}

export function buildJobAlertText(jobs: JobAlertListing[]): string {
  const lines = jobs
    .map((job) => `- ${formatJobAlertLine(job)}`)
    .join('\n');
  const browse = siteUrl();
  return `Daily Job Alerts by Hashtag Web3\n\n${jobs.length} new roles today:\n\n${lines}\n\nView all roles and apply directly:\n${browse}\n\n---\nUnsubscribe: ${RESEND_UNSUBSCRIBE_PLACEHOLDER}`;
}

export function personalizeJobAlertBodies(
  html: string,
  text: string,
  unsubscribeUrl: string,
): { html: string; text: string } {
  const safe = unsubscribeUrl.trim();
  return {
    html: html.split(RESEND_UNSUBSCRIBE_PLACEHOLDER).join(safe),
    text: text.split(RESEND_UNSUBSCRIBE_PLACEHOLDER).join(safe),
  };
}