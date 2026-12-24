---
title: Ethereum Foundation releases EthBench benchmark for AI coding agents
ogTitle: "ETHEREUM FOUNDATION RELEASES ETHBENCH BENCHMARK FOR AI CODING AGENTS"
description: The Ethereum Foundation published EthBench, a benchmark that tests AI coding agents on custom protocol changes across Ethereum's execution and consensus clients.
image: /images/news/ethbench.jpg
imageCaption: "Source code displayed on a computer monitor. The Ethereum Foundation built EthBench to test whether AI coding agents can implement protocol changes. Photo: Markus Spiske via Wikimedia Commons (CC0)."
imageCreditUrl: https://commons.wikimedia.org/wiki/File:Code_on_computer_monitor_(Unsplash).jpg
category: News
data-ai-hint: computer monitor displaying source code
publishedDate: '2026-12-24'
lastUpdated: '2026-12-24'
---

The Ethereum Foundation released the first version of EthBench on December 23, a benchmark that tests AI coding agents on custom changes to Ethereum's core software. The initial suite covers 17 models and 195 protocol specifications run across five clients.

The foundation said in a [blog post](https://blog.ethereum.org/2026/12/23/ethbench) that the benchmark is meant to measure how well AI systems implement new Ethereum protocol specifications. The tasks span execution, consensus and changes that require both layers to coordinate, divided into 75 Small, 75 Medium and 45 Large tasks.

The five clients are Geth, Reth and Nethermind for execution, and Prysm and Lighthouse for consensus. Every task gives an agent a written specification for a custom upgrade, called a BenchFork, that activates after the current baseline forks. Some changes are synthetic and others are roadmap proposals that have not shipped in production clients.

The Foundation wrote its own specifications because past Ethereum Improvement Proposals and client pull requests are already in model training data, which would mostly measure recall. Clients start from pinned upstream commits with fork scaffolding already applied, so the agent works on protocol logic rather than setup code.

Task statements and client scaffolds are public, while the verification fixtures remain private. The benchmark contains 51,612 hidden checks covering state transitions, Hive vectors, Engine API pairing, RPC calls, differential fuzzing, performance and adversarial or multi-node tests. The hidden checks are kept back to prevent models from training on the answers.

A task counts as solved only when the code compiles, passes the client's existing tests and clears every hidden check across the relevant components. Small tasks carry no weight in the main Index score. Medium tasks count once and Large tasks count twice. All leaderboard runs were done with no hints and at a medium effort setting, and cost is calculated from public list prices.

The first results show a wide gap between difficulty tiers. According to [Unchained's analysis](https://unchainedcrypto.com/ethereum-foundation-tests-ai-models-on-protocol-code-with-a-high-score-of-68-5-out-of-100/) of the published leaderboard, the 17 models solved 95% of Small tasks but 22% of Large ones. OpenAI's GPT-6.3 Astra held the top overall score at 68.5 out of 100, with Anthropic's Claude Fable 5.2 at 67.1. On the shared Large runs the order reversed: Claude Fable 5.2 solved 40 of 63 tasks and GPT-6.3 Astra solved 35.

The foundation quoted its own statement in the release, saying that benchmarks serve two groups: people working with Ethereum who need to know how well their tools perform, and people working in AI who gain a set of verifiable Ethereum problems to measure models against. In a post on X, the foundation wrote that EthBench is a starting point and that evaluations are intended to connect the project with a new group of contributors.

The release follows earlier Foundation work that used AI agents to search for bugs in network software. In July, it described how agents found a validator bug, with humans sorting real flaws from false alarms. The blog post says this first suite is a step toward extending the platform to formal verification, protocol security, post-quantum cryptography and general Ethereum knowledge.

Formal verification refers to mathematical proof that code behaves as specified. The foundation said it plans to track capability across those areas rather than recall, and it published the leaderboard, per-client runs and task statements on a separate site, ethbench.ai. Time and cost are reported as medians across attempts so timeouts do not skew the figures. For models with missing runs, the leaderboard uses a statistical model of model, task and client difficulty to estimate unrun pairs and shows a 90% interval around the result.

The benchmark also arrives amid a wider Foundation focus on post-quantum security. The Block noted that the release came nearly a week after researcher Justin Drake said the Foundation had found a more damaging attack on elliptic curve cryptography, and that the foundation targets the first quarter of 2027 for an Ethereum upgrade adding post-quantum account protections.
