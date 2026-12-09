/**
 * Primary-org strings that substring-match crypto brand tokens but are different companies.
 * Used by legitimacy audit and Crunchbase import funnel (mirrored in stream-crunchbase-people-csv.py).
 */
export type WrongOrgHit = {
  slug: string;
  name: string;
  primaryOrganization: string;
  reason: string;
};

/** Substring match in lowercased primary org → wrong company (not the Web3 entity). */
export const ORG_HOMONYM_DENY_SUBSTRINGS: ReadonlyArray<{ key: string; reason: string }> = [
  { key: 'dcg software', reason: 'DCG Software Value (not Digital Currency Group)' },
  { key: 'dragonfly therapeutic', reason: 'Dragonfly Therapeutics (not Dragonfly Capital)' },
  { key: 'dragonfly therapeutics', reason: 'Dragonfly Therapeutics (not Dragonfly Capital)' },
  { key: 'jupiter power', reason: 'Jupiter Power (not Jupiter DEX)' },
  { key: 'jupiter veterinary', reason: 'Jupiter Veterinary (not Jupiter DEX)' },
  { key: 'jupiter research foundation', reason: 'Jupiter Research Foundation (not Jupiter DEX)' },
  { key: 'kraken robotic', reason: 'Kraken Robotic Systems (not Kraken exchange)' },
  { key: 'kraken robotics', reason: 'Kraken Robotics (not Kraken exchange)' },
  { key: 'pantera silver', reason: 'Pantera Silver (not Pantera Capital)' },
  { key: 'alchemy real estate', reason: 'Alchemy Real Estate (not Alchemy Web3)' },
  { key: 'morganna', reason: "Morganna's Alchemy (not Alchemy Web3)" },
  { key: 'natural alchemy', reason: 'Tata Natural Alchemy (not Alchemy Web3)' },
  { key: 'new alchemy distilling', reason: 'New Alchemy Distilling (not Alchemy Web3)' },
  { key: 'solana company', reason: 'Solana Company (not Solana Labs/blockchain)' },
  { key: 'nascent biotech', reason: 'Nascent Biotech (not Nascent VC)' },
  { key: 'nascent objects', reason: 'Nascent Objects (not Nascent VC)' },
  { key: 'compound photonics', reason: 'Compound Photonics (not Compound Finance)' },
];

export function primaryOrgHomonymReason(primaryOrganization: string | undefined): string | null {
  const org = (primaryOrganization || '').toLowerCase();
  if (!org) return null;
  for (const { key, reason } of ORG_HOMONYM_DENY_SUBSTRINGS) {
    if (org.includes(key)) return reason;
  }
  return null;
}

export function isWrongOrgHomonym(primaryOrganization: string | undefined): boolean {
  return primaryOrgHomonymReason(primaryOrganization) !== null;
}