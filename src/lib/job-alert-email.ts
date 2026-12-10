/**
 * Shared daily job-alert email bodies (Resend broadcasts + SES parallel list).
 */

import { catalogFieldForDisplay } from '@/lib/catalog-placeholder';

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
const UTM = 'utm_source=newsletter&utm_medium=email&utm_campaign=daily-job-alerts';

export const JOB_ALERT_FONT_STACK =
  "'Inter', Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export function jobAlertSubject(jobCount: number): string {
  return `${jobCount} new Web3 roles today`;
}

export function buildJobAlertHtml(jobs: JobAlertListing[]): string {
  const jobsHTML = jobs
    .map((job) => {
      const salary = catalogFieldForDisplay(job.salary);
      const salarySuffix = salary ? ` - ${salary}` : '';
      return `
   <div style="padding: 14px 0; border-bottom: 1px solid #e5e7eb;">
    <a href="${job.url}" style="text-decoration: none; color: #111827; font-size: 16px; font-weight: 600;">
     ${job.title}
    </a>
    <div style="margin-top: 4px; font-size: 13px; color: #6b7280;">
     ${job.company}${salarySuffix}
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
       <div style="font-size: 18px; font-weight: 700; letter-spacing: 0.2px;">Hashtag Web3</div>
       <div style="font-size: 13px; color: #6b7280; margin-top: 4px;">Daily Job Alerts</div>
      </div>
      <div style="padding: 18px 0;">
       <div style="font-size: 20px; font-weight: 700; margin-bottom: 14px;">${jobs.length} new roles today</div>
       ${jobsHTML}
       <div style="margin-top: 18px;">
        <a href="${browse}?${UTM}&utm_content=browse-all"
          style="display: inline-block; color: #111827; text-decoration: underline; font-weight: 600;">
         View more jobs at hashtagweb3.com →
        </a>
       </div>
       <div style="margin-top: 22px; padding: 18px; background-color: #f8fafc; border-radius: 10px; text-align: center;">
        <div style="font-size: 15px; font-weight: 700; color: #111827;">60,000+ get instant job alerts</div>
        <div style="margin-top: 14px;">
         <a href="https://t.me/web3hiring"
           style="display: inline-block; background-color: #111827; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 28px; border-radius: 8px;">
          Subscribe on Telegram
         </a>
        </div>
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
    .map((job) => {
      const salaryLabel = catalogFieldForDisplay(job.salary);
      const salary = salaryLabel ? ` | ${salaryLabel}` : '';
      return `${job.title} - ${job.company}${salary}\n${job.url}`;
    })
    .join('\n\n');
  const browse = siteUrl();
  return `HASHTAG WEB3 DAILY JOB ALERTS\n\n${jobs.length} new roles today:\n\n${lines}\n\n---\n60,000+ get instant job alerts: https://t.me/web3hiring\nView more jobs at: ${browse}?${UTM}&utm_content=browse-all\nUnsubscribe: ${RESEND_UNSUBSCRIBE_PLACEHOLDER}`;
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