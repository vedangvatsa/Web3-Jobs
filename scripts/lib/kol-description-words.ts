/** Word count for KOL page description quality gates. */
export function descriptionWordCount(text: string): number {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export const MIN_KOL_DESCRIPTION_WORDS = 100;