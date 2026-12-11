/** Sentinel values in the job catalog that should be hidden in UI and email. */
const CATALOG_PLACEHOLDER_VALUES = new Set([
  'not specified',
  'n/a',
  'na',
  'tbd',
  'unknown',
  '-',
  '—',
]);

export function isCatalogPlaceholder(value?: string | null): boolean {
  if (value == null) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return CATALOG_PLACEHOLDER_VALUES.has(trimmed.toLowerCase());
}

/** Returns a trimmed display string, or undefined when the field is a catalog placeholder. */
export function catalogFieldForDisplay(value?: string | null): string | undefined {
  if (isCatalogPlaceholder(value)) return undefined;
  return value!.trim();
}