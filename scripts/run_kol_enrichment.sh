#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

rm -f content/kol-enrichments.json

python3 <<'B1'
import json
from pathlib import Path
E={}
def p2(a,b): return a+'\n\n'+b
def add(h,a,b): E[h.lower().lstrip('@').replace('_','')]=p2(a,b)
add('VitalikButerin',"Vitalik Buterin co-founded Ethereum in 2013 and still drives core protocol research: rollups, EIP-4844 blob data availability, account abstraction, and proof-of-stake economics.","He publishes long essays on vitalik.eth and threads on X that client teams reference during hard forks. He advocated for Ethereum’s Merge and writes about credible neutrality and open-source funding for base layers.")
add('StaniKulechov',"Stani Kulechov launched Aave, the lending protocol that introduced interest-bearing aTokens and flash loans to mainstream DeFi.","He founded Lens Protocol, a decentralized social graph where handles and follower relationships are on-chain. He posts governance votes, liquidity deployments, and Lens client launches on X.")
add('brian_armstrong',"Brian Armstrong co-founded Coinbase in 2012 and serves as CEO. Coinbase went public on Nasdaq in 2021 and operates exchange, custody, staking, and developer APIs.","Armstrong writes about U.S. crypto legislation, Stand With Crypto advocacy, and product moves including Base, Coinbase’s Ethereum layer-2, and institutional prime services.")
add('cobie',"Cobie (Jordan Fish) rose to prominence on Crypto Twitter and the UpOnly podcast for skeptical takes on venture rounds and token listings.","He co-founded Echo for on-chain fundraising and posts trade ideas, market structure threads, and commentary on incentive design in new launches.")
add('HsakaTrades',"Hsaka trades crypto derivatives and posts chart-led commentary on Bitcoin, Ether, and altcoin positioning.","The account focuses on funding rates, open interest, and macro liquidity narratives rather than protocol fundamentals.")
add('zachxbt',"ZachXBT traces stolen crypto, rug pulls, and bridge exploits in public threads that map flows across chains and OTC brokers.","Law firms and victims have cited his work in recovery efforts. He funds investigations through community donations rather than paid retainers.")
add('meow',"Meow founded Jupiter, Solana’s dominant swap aggregator, with routing across DEX liquidity and later limit-order and perps interfaces.","The root slug meow collides with the payments company Meow on this site, so this profile uses meowk. He posts JUP governance, routing upgrades, and Solana DeFi releases.")
add('ericinjective',"Eric Chen co-founded Injective Labs and the Injective layer-1, designed for on-chain order books and financial primitives.","He announces ecosystem grants, validator milestones, and integrations for teams building spot and derivatives markets on Injective.")
add('albertchon',"Albert Chon co-founded Injective with Eric Chen and posts engineering updates on Cosmos SDK performance and Wasm modules.","His threads cover consensus upgrades, exchange matching logic, and tooling for validators on Injective.")
add('QWQiao',"Qiao Wang co-founded Alliance DAO, a Web3 accelerator backing early founders across DeFi and consumer apps.","He writes essays on sector rotations, token launches, and startup positioning, drawing on prior work at Messari and years as an independent trader.")
Path('content/kol-enrichments.json').write_text(json.dumps(E,indent=2)+'\n')
print('b1',len(E))
B1

# Remaining batches are in scripts/kol_enrichment_batches.py (appended imports)
python3 scripts/kol_enrichment_batches.py

python3 scripts/kol_apply_from_enrichments.py

echo "KOL enrichment pass complete"