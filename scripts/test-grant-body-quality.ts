#!/usr/bin/env tsx
import grants from '../content/grants/grants.json';
import type { GrantProgram } from '../src/types';
import {
  countGrantDescriptionWords,
  countStoredGrantWords,
  GRANT_DESCRIPTION_MIN_WORDS,
  GRANT_DETAIL_MIN_WORDS,
} from '../src/lib/grant-editorial';
import { isUnusableGrantDescription } from './lib/grant-description-enrich';

const failures: string[] = [];
const descFailures: string[] = [];

for (const grant of grants as GrantProgram[]) {
  const words = countStoredGrantWords(grant);
  if (words < GRANT_DETAIL_MIN_WORDS) {
    failures.push(`${grant.id}: ${words} stored words`);
  }

  const descWords = countGrantDescriptionWords(grant.description || '');
  if (descWords < GRANT_DESCRIPTION_MIN_WORDS) {
    descFailures.push(`${grant.id}: description ${descWords} words`);
  }
  if (isUnusableGrantDescription(grant.description || '', grant)) {
    descFailures.push(`${grant.id}: unusable description copy`);
  }
}

if (failures.length > 0) {
  throw new Error(
    `Grant detail pages below ${GRANT_DETAIL_MIN_WORDS} words (description + sections combined):\n${failures.slice(0, 20).join('\n')}${
      failures.length > 20 ? `\n...and ${failures.length - 20} more` : ''
    }`,
  );
}

if (descFailures.length > 0) {
  throw new Error(
    `Grant card descriptions below ${GRANT_DESCRIPTION_MIN_WORDS} words or junk:\n${descFailures.slice(0, 20).join('\n')}${
      descFailures.length > 20 ? `\n...and ${descFailures.length - 20} more` : ''
    }`,
  );
}

console.log(
  `All ${grants.length} grants meet ${GRANT_DETAIL_MIN_WORDS}-word full-body and ${GRANT_DESCRIPTION_MIN_WORDS}-word description minimums.`,
);