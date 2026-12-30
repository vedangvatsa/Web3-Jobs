import companyLogosIndexJson from '../../content/company-logos-index.json';
import verifiedBrandingJson from '../../content/company-branding.json';

const verifiedBranding: Record<string, { website: string; logo?: string }> = verifiedBrandingJson;

const availableLogoPaths = new Set<string>(companyLogosIndexJson as string[]);

const COMPANY_LOGO_ALIASES: Record<string, string> = {
  '1inch-network': '1inch',
  'kappa-lab-ltd': 'kappa-lab-ltd',
  'kappa-lab': 'kappa-lab-ltd',
  'kappalab': 'kappa-lab-ltd',
  'kappalab-ltd': 'kappa-lab-ltd',
  'chainlink': 'chainlink-labs',
  'ethena-labs': 'ethena',
  'hedera-hashgraph': 'hedera',
  'ava-labs': 'ava',
  'animoca-brands': 'animoca-brands',
  'animocabrands': 'animoca-brands',
  'animoca': 'animoca-brands',
  'bnb-chain': 'bnb-chain',
  'bnbchain': 'bnb-chain',
  'pioneer-services': 'bnb-chain',
  'pancakeswap': 'pancakeswap',
  'aster': 'aster',
  'asterdex': 'aster',
  'aster-dex': 'aster',
  'delta': 'delta-exchange',
  'delta-exchange': 'delta-exchange',
  'coindcx': 'coindcx',
  'coin-dcx': 'coindcx',
  'baton-corporation': 'pump-fun',
  'baton': 'pump-fun',
  'pump-fun': 'pump-fun',
  'pumpdotfun': 'pump-fun',
  'pumpfun': 'pump-fun',
  'aztec-labs-privacy-l2': 'aztec',
  'aztec-labs': 'aztec',
  'symbiotic-restaking': 'symbiotic',
  'symbiotic': 'symbiotic',
  'wynd-network': 'wynd-labs',
  'grass-wynd-labs-depin': 'wynd-labs',
  'wynd-labs': 'wynd-labs',
  'helius-solana-infra': 'helius',
  'helius': 'helius',
  'mavryk-dynamics': 'mavryk',
  'mavryk': 'mavryk',
  'liminal': 'liminal-custody',
  'liminal-custody-tech': 'liminal-custody',
  'liminal-custody': 'liminal-custody',
  'microstrategy': 'strategy',
  'strategy': 'strategy',
  'pricewaterhousecoopers': 'pwc',
  'pwc': 'pwc',
  'franklintempleton': 'franklin-templeton',
  'franklin-templeton': 'franklin-templeton',
  'ritual-ai-web3': 'ritual',
  'ritual': 'ritual',
  'nomic-foundation': 'nomic-foundation',
  'nomic': 'nomic-foundation',
  'nomicfoundation': 'nomic-foundation',
  'hyperliquid': 'hyperliquid-labs',
  'hyperliquid-labs': 'hyperliquid-labs',
  'hyperliquidlabs': 'hyperliquid-labs',
  'a16z-crypto': 'a16z',
  'a16zcrypto': 'a16z',
  'a16z': 'a16z',
  'grass': 'wynd-labs',
  'bob': 'bob-build-on-bitcoin',
  'bob-build-on-bitcoin': 'bob-build-on-bitcoin',
  'provable': 'provable-aleo',
  'provable-aleo': 'provable-aleo',
  'wincent': 'wincent-market-maker',
  'wincent-market-maker': 'wincent-market-maker',
  'grayscale': 'grayscale-investments',
  'grayscale-investments': 'grayscale-investments',
  'offchain-labs': 'arbitrum',
  'offchainlabs': 'arbitrum',
  'arbitrum': 'arbitrum',
  'arbitrum-offchain-labs': 'arbitrum',
  'dune-analytics': 'dune',
  'duneanalytics': 'dune',
  'arbitrum-opco': 'arbitrum',
  'mantra-chain': 'mantra',
  mantra: 'mantra',
};

const COMPANY_FAVICON_DOMAINS: Record<string, string> = {
  'altitude-development-partners': 'altitudedp.com',
  'altitudedp': 'altitudedp.com',
  'dfns': 'dfns.co',
  'ckba': 'ckba.build',
  'very-ai': 'very.org',
  'ramp': 'ramp.com',
  'ramp-network': 'rampnetwork.com',
  'rain': 'rain.xyz',
  'brale': 'brale.xyz',
  'moon': 'paywithmoon.com',
  'mavryk': 'mavrykdynamics.com',
  'mavryk-dynamics': 'mavrykdynamics.com',
  'sygnum-bank': 'www.sygnum.com',
  'sygnum': 'www.sygnum.com',
  'mudrex': 'mudrex.com',
  'molecule': 'molecule.xyz',
  'stronghold': 'stronghold.co',
  'douro-labs': 'dourolabs.xyz',
  '6sense': '6sense.com',
  'affirm': 'affirm.com',
  'airbnb': 'airbnb.com',
  'algolia': 'algolia.com',
  'alpaca': 'alpaca.markets',
  'anthropic': 'anthropic.com',
  'axios': 'axios.com',
  'bitwarden': 'bitwarden.com',
  'bugcrowd': 'bugcrowd.com',
  'bybit': 'bybit.com',
  'censys': 'censys.com',
  'cloudflare': 'cloudflare.com',
  'coinbase': 'coinbase.com',
  'cointracker': 'www.cointracker.com',
  'collibra': 'collibra.com',
  'cresta': 'cresta.com',
  'cribl': 'cribl.io',
  'databricks': 'databricks.com',
  'datadog': 'datadoghq.com',
  'descript': 'descript.com',
  'dropbox': 'dropbox.com',
  'fivetran': 'fivetran.com',
  'five9': 'five9.com',
  'fleetio': 'fleetio.com',
  'gemini': 'gemini.com',
  'gitlab': 'gitlab.com',
  'gofundme': 'gofundme.com',
  'hopskipdrive': 'hopskipdrive.com',
  'hubspot': 'hubspot.com',
  'instacart': 'instacart.com',
  'jetbrains': 'jetbrains.com',
  'jfrog': 'jfrog.com',
  'jumio': 'jumio.com',
  'justworks': 'justworks.com',
  'karat': 'karat.com',
  'launchdarkly': 'launchdarkly.com',
  'leaflink': 'leaflink.com',
  'life360': 'life360.com',
  'liftoff': 'liftoff.io',
  'mercury': 'mercury.com',
  'mixpanel': 'mixpanel.com',
  'monzo': 'monzo.com',
  'mozilla': 'mozilla.org',
  'natera': 'natera.com',
  'neo4j': 'neo4j.com',
  'nextiva': 'nextiva.com',
  'openai': 'openai.com',
  'pagerduty': 'pagerduty.com',
  'pandadoc': 'pandadoc.com',
  'pinterest': 'pinterest.com',
  'qualtrics': 'qualtrics.com',
  'reddit': 'redditinc.com',
  'salesloft': 'salesloft.com',
  'samsara': 'samsara.com',
  'seatgeek': 'seatgeek.com',
  'sezzle': 'sezzle.com',
  'shakepay': 'shakepay.com',
  'shieldai': 'shield.ai',
  'skydio': 'skydio.com',
  'smartsheet': 'smartsheet.com',
  'snorkel-ai': 'snorkel.ai',
  'stockx': 'stockx.com',
  'tailscale': 'tailscale.com',
  'typeform': 'typeform.com',
  'upstart': 'upstart.com',
  'venice-ai': 'venice.ai',
  'vercel': 'vercel.com',
  'veriff': 'veriff.com',
  'waymo': 'waymo.com',
  'webflow': 'webflow.com',
  'ziprecruiter': 'ziprecruiter.com',
  'google': 'google.com',
  'mantra-chain': 'mantrachain.io',
  'mantra': 'mantrachain.io',
  'skip-protocol': 'skip.money',
  'kiln': 'kiln.fi',
  'arch-network': 'arch.network',
  'somnia': 'somnia.network',
  'anagram': 'anagram.xyz',
  'grayscale': 'grayscale.com',
  'grayscale-investments': 'grayscale.com',
  'dakota': 'dakota.io',
  'fintax': 'fintax.ai',
  'story-protocol': 'story.foundation',
  'bitway': 'bitway.io',
  'paribu': 'paribu.com',
  'gensyn': 'gensyn.ai',
  'gsr': 'gsr.io',
  'gsr-markets': 'gsr.io',
  'gsrmarkets': 'gsr.io',
  'securitize': 'securitize.io',
  'cournot': 'yzilabs.com',
  'mercuryo': 'mercuryo.io',
  'open-standard': 'joinopenstandard.com',
  'mysten-labs': 'mystenlabs.com',
  'subzero-labs': 'subzero.xyz',
  'transak': 'transak.com',
  'telcoin': 'www.telco.in',
  'aspora': 'aspora.com',
  'augustus': 'augustus.com',
  'mural': 'muralpay.com',
  'wormhole-labs': 'wormholelabs.xyz',
  'drw': 'drw.com',
  'coinspaid': 'coinspaid.com',
  'btse': 'btse.com',
  'relay': 'relay.link',
  'relay-link': 'relay.link',
  'merkle-science': 'merklescience.com',
  'strike': 'strike.me',
  'coinflow': 'coinflow.cash',
  'injective-labs': 'injective.com',
  arca: 'arcawealth.com',
  nibiru: 'nibiru.fi',
  sfox: 'sfox.com',
  xion: 'xion.burnt.com',
  dtcpay: 'dtcpay.com',
  'chaincode-labs': 'chaincode.com',
  '3commas': '3commas.io',
  'geo-browser': 'geobrowser.io',
  'aptos-foundation': 'aptosfoundation.org',
  'hivemind-capital': 'hivemind.capital',
  overmind: 'overmind.pro',
  capco: 'capco.com',
  okta: 'okta.com',
  metropolis: 'metropolis.io',
  'betsson-group': 'betsson.com',
  project44: 'project44.com',
  'akuna-capital': 'akunacapital.com',
  'sparksoft-corporation': 'sparksoftcorp.com',
  'future-works': 'future.co',
  disco: 'disco.xyz',
  'ideo-colab-ventures': 'ideocolab.com',
  xsolla: 'xsolla.com',
  meter: 'meter.com',
  toogeza: 'toogeza.com',
  ebanx: 'ebanx.com',
  lithic: 'lithic.com',
  brex: 'brex.com',
  form3: 'form3.tech',
  thunes: 'thunes.com',
  jeeves: 'tryjeeves.com',
  nium: 'nium.com',
  airwallex: 'airwallex.com',
  'binance-us': 'binance.us',
  flex: 'flex.one',
  formance: 'formance.com',
  karta: 'karta.io',
  latitude: 'latitude.sh',
  lemfi: 'lemfi.com',
  meow: 'meow.co',
  openrouter: 'openrouter.ai',
  paymentology: 'paymentology.com',
  persona: 'withpersona.com',
  slash: 'slash.com',
  sokin: 'sokin.com',
  solidgate: 'solidgate.com',
  whop: 'whop.com',
  'startale-group': 'startale.com',
  deblock: 'deblock.com',
  bakkt: 'bakkt.com',
  fipto: 'fipto.com',
};

function faviconUrlForDomain(domain: string): string {
  const cleanDomain = domain.replace(/^www\./i, '');
  if (cleanDomain === 'very.org') return 'https://very.org/favicon-32x32.png';
  return `https://t0.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${cleanDomain}&size=128`;
}

const LOGO_PATHS = (slug: string): string[] => {
  const candidates = [slug];
  const alias = COMPANY_LOGO_ALIASES[slug.toLowerCase()];

  if (alias) candidates.push(alias);

  return candidates.flatMap((candidate) => {
    const lower = candidate.toLowerCase();
    // Prefer PNG first — sharper on job cards and company pages than webp/svg.
    return [
      `/logo/companies/${candidate}.png`,
      `/logo/companies/${lower}.png`,
      `/logo/job/${candidate}.png`,
      `/logo/job/${lower}.png`,
      `/logo/partners/${candidate}.png`,
      `/logo/partners/${lower}.png`,
      `/logo/companies/${candidate}.webp`,
      `/logo/companies/${lower}.webp`,
      `/logo/job/${candidate}.webp`,
      `/logo/job/${lower}.webp`,
      `/logo/partners/${candidate}.webp`,
      `/logo/partners/${lower}.webp`,
      `/logo/companies/${candidate}.jpg`,
      `/logo/companies/${candidate}.svg`,
      `/logo/job/${candidate}.jpg`,
      `/logo/job/${candidate}.svg`,
    ];
  });
};

/**
 * Company slugs whose circle.com-style favicon is preferred over the file
 * logo — on company pages AND job cards. (The homepage "companies like"
 * strip keeps using explicit file paths and is unaffected.)
 */
export const FAVICON_FIRST_SLUGS: ReadonlySet<string> = new Set([
  'very-ai',
  'circle',
  'google',
  'cointracker',
  'gsr',
  'gsr-markets',
  'gsrmarkets',
  'injective-labs',
  'chainlink',
]);

export function resolveCompanyLogo(companySlug: string): string | null {
  if (companySlug === 'axiom-onchain-trading') return null;
  if (verifiedBranding[companySlug]) return verifiedBranding[companySlug].logo || null;
  for (const relPath of LOGO_PATHS(companySlug)) {
    if (availableLogoPaths.has(relPath)) {
      return relPath;
    }
  }
  return null;
}

export function getCompanyFaviconUrl(website: string | null | undefined): string | null {
  if (!website || !website.trim()) return null;
  try {
    const host = new URL(website.startsWith('http') ? website : `https://${website}`).hostname.replace(/^www\./i, '');
    const branding = Object.values(verifiedBranding).find(row => new URL(row.website).hostname.replace(/^www\./i, '') === host);
    if (branding?.logo) return branding.logo;
    const targetHost = host.includes('franklintempleton.com') ? 'careers.franklintempleton.com' : host;
    return faviconUrlForDomain(targetHost);
  } catch {
    return null;
  }
}

/**
 * Derives a best-guess favicon URL from a company slug when no website URL is available.
 * e.g. "decent-xyz" -> https://decent.xyz favicon
 *      "coin-metrics" -> https://coinmetrics.io favicon (guessed from .com)
 */
export function getCompanyFaviconUrlBySlug(companySlug: string): string | null {
  if (companySlug === 'axiom-onchain-trading') return null;
  const normalizedSlug = companySlug.toLowerCase();
  if (verifiedBranding[normalizedSlug]) return verifiedBranding[normalizedSlug].logo || null;
  const alias = COMPANY_LOGO_ALIASES[normalizedSlug];
  const domain = COMPANY_FAVICON_DOMAINS[normalizedSlug] ?? (alias ? COMPANY_FAVICON_DOMAINS[alias] : null);
  if (domain) return faviconUrlForDomain(domain);

  if (companySlug === 'franklin-templeton' || companySlug === 'franklintempleton') {
    return faviconUrlForDomain('careers.franklintempleton.com');
  }
  if (['arbitrum', 'offchain-labs', 'offchainlabs', 'arbitrum-offchain-labs'].includes(companySlug)) {
    return faviconUrlForDomain('arbitrum.io');
  }
  // Convert slug back to a plausible domain (slug without hyphens + .com)
  return faviconUrlForDomain(companySlug.replace(/-/g, '') + '.com');
}
