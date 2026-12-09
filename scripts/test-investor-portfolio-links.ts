import assert from 'node:assert/strict';
import {
  resolvePortfolioCompanySlug,
  resolvePortfolioCompanySlugDetails,
} from '../src/lib/portfolio-company-slug';

assert.equal(
  resolvePortfolioCompanySlug({ name: 'BitOasis' }),
  'bitoasis',
  'BitOasis should link to /bitoasis',
);
assert.equal(
  resolvePortfolioCompanySlug({ name: 'Liminal Custody', companySlug: 'liminal-custody' }),
  'liminal-custody',
  'Liminal Custody stored slug',
);
assert.equal(resolvePortfolioCompanySlug({ name: 'Ava Protocol' }), null);
assert.equal(
  resolvePortfolioCompanySlugDetails({ name: 'Bitoasis' }).slug,
  'bitoasis',
);

console.log('test-investor-portfolio-links: ok');