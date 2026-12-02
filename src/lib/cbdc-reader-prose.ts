/** Phrasing that belongs in CMS notes, not on reader-facing CBDC profiles. */
export const CBDC_META_LEAK_PATTERN =
  /\bthe listing shows\b|\bthe tracker shows\b|\bon file is\b|\bthis listing (?:focuses|covers)\b|\bfields here come from\b|\bsources and verification\b|\btracker row last verified\b|\btracker row\b|\btracker slugs\b|\bsit in a tracker\b|\barchitecture fields\b|\buse the linked announcement for binding\b|\bin tracker data\b|\bpublic architecture summaries\b|\bthe cbdc tracker cites\b|\bis described as a .+ programme in the .+ phase\b|\bis classified as a .+ programme in the .+ stage\b/i;

export function assertNoCbdcMetaLeaks(text: string, slug: string): void {
  if (CBDC_META_LEAK_PATTERN.test(text)) {
    throw new Error(`${slug}: reader-facing copy still contains internal catalog phrasing`);
  }
}