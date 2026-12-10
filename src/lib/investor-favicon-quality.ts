import * as crypto from 'crypto';
import * as fs from 'fs';

/** MD5 of gstatic generic globe (128×128 mirror). */
export const KNOWN_BAD_INVESTOR_FAVICON_MD5 = '3392efd35e1f96bcd07ac86fcf52725e';

/** MD5 of Google s2 default placeholder (128×128 mirror). */
export const KNOWN_BAD_INVESTOR_FAVICON_MD5_S2 = 'eeb6ceb7fb933761aff8c1b0faa5df33';

/** MD5 of Clearbit missing-logo placeholder (128×128 mirror). */
export const KNOWN_BAD_INVESTOR_FAVICON_MD5_CLEARBIT = '098881a0f125ed8545b918a603603c0e';

const KNOWN_BAD_MD5 = new Set([
  KNOWN_BAD_INVESTOR_FAVICON_MD5,
  KNOWN_BAD_INVESTOR_FAVICON_MD5_S2,
  KNOWN_BAD_INVESTOR_FAVICON_MD5_CLEARBIT,
]);

export function investorFaviconFileMd5(filePath: string): string | null {
  try {
    const buf = fs.readFileSync(filePath);
    return crypto.createHash('md5').update(buf).digest('hex');
  } catch {
    return null;
  }
}

export function isKnownBadInvestorFaviconFile(filePath: string): boolean {
  const md5 = investorFaviconFileMd5(filePath);
  return md5 != null && KNOWN_BAD_MD5.has(md5);
}