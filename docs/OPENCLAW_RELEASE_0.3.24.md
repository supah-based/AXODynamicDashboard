# AXO Streams 0.3.24

## Where to start

Choose AXO Trader in the stream bar, or open [the paper stream](https://streams.axo.vision/?stream=paper) after rollout. Select a chain and strategy to narrow the results. Positions includes queued orders, open positions, missing prices and the last skipped entry. Closed trades shows the latest ten exits per chain and strategy. Select a token to inspect its exact pool. Strategies compares earlier and later net results, drawdown and sample size. Rules explains the simulation.

The sidebar follows the active stream. Explore opens it on smaller screens. Jump to card follows the mounted cards. Find (Ctrl or Cmd + K) searches streams, loaded projects, cards and saved views. On a project page, saving a metric keeps the navigation width stable. Discovery style shortcuts preserve user ranges. Home and chain pages link to more focused views. The lead setup offers a dated pool inspection, scoped to the current chain, project, follows or available stream pools when possible. General streams label a market-wide result. Watch-only signals and extreme moves can be investigated. Missing signals show an empty state.

## Baseline research

The 2026-12-12 07:22 UTC snapshot of the existing [public signal book](https://streams.axo.vision/api/trading-desk) showed the following outcomes after 60 basis points per side. These are historical watches at fixed horizons. The new paper accounts start empty. The endpoint rolls forward and will change.

| Chain | 1h positive / measured | 1h missing | 1h median | 6h positive / measured | 6h missing |
| --- | ---: | ---: | ---: | ---: | ---: |
| Solana | 4 / 16 | 4 | −1.42% | 2 / 3 | 4 |
| Base | 0 / 6 | 2 | −2.03% | 1 / 2 | 0 |
| BNB Chain | 3 / 19 | 6 | −1.49% | 2 / 9 | 10 |
| Robinhood | 3 / 11 | 2 | −1.10% | 2 / 4 | 3 |
| Arc | 0 / 1 | 0 | −0.70% | 0 / 1 | 0 |
| All | 10 / 53 | 14 | −1.49% | 7 / 19 | 17 |

Another 17 one-hour and 48 six-hour observations were pending. Missing prices can bias the measured group. Every chain had a negative one-hour median. No strategy or chain has established an edge here.

[Wen et al.](https://www.sciencedirect.com/science/article/pii/S1062940822000833) studied both momentum and reversal in intraday crypto returns. This motivates testing both directions of signal. Their results do not validate these specific pools or thresholds. [Uniswap’s explanation of price impact](https://support.uniswap.org/hc/en-us/articles/8671539602317-What-is-price-impact) and [research on decentralized exchange costs](https://arxiv.org/abs/2309.13648) motivate charging for liquidity impact and execution friction. All thresholds and costs here are experimental assumptions.

## Forward experiment

- Each chain has three isolated $500 virtual accounts, $7,500 in total. Only one position or entry order per account. The same token can qualify in multiple accounts. Those outcomes are correlated.
- Scalp tests positive hourly momentum and a jump in five-minute volume. Dip flip tests five-minute recovery inside a negative hour. New breakout tests pools under 72 hours old. Respective net target, stop and time limits are +4% / −2% / 10 min, +8% / −4% / 45 min and +12% / −5% / 90 min.
- Entry eligibility uses up to 36 selected pools per chain, ≤2 minute observations, ≥$50k liquidity, ≥$2k five-minute volume, at least 20 trades with buys and sells, market cap up to $25M and a 0.5–20% five-minute rise. Exclude stablecoins, paid boosts, known restrictions and gains of 100% or more over one hour. Unknown checks are disclosed. This universe is sampled and coverage varies by chain.
- Require a later observation on the same chain, token, pool and provider to enter or exit. Recheck eligibility at entry. Skip after three minutes or a price jump over 3%. Follow active pools beyond the public shortlist when the underlying feed still has them. Require observed selling, adequate volume and liquidity for a mark. Missing exits remain open with unknown P&L. Targets and stops can slip. A one-minute scan cannot reconstruct every intraminute trade.
- Model 0.30% fees, 0.30% slippage, a reserve-based impact estimate and $0.05 network cost per side. Round debits up and proceeds down to cents. Pool midpoints, unknown taxes, gas, routing, MEV, stale data and reverts can make actual execution materially different. These are simulated fills. No real orders, signatures, keys or automatic promotion to live execution.
- Cap size at $50, 10% of available cash, 0.1% of liquidity and 0.5% of five-minute volume. Use a five-minute cooldown after exit. Pause entries at a 5% daily or 20% overall realized loss. Compare the last 60 closed returns in chronological halves. Initial paper sizing uses 75% of the cash cap, reduced to 50% if the last ten returns average zero or worse.
- Only consider full paper size after 30 exits across ten tokens and seven active UTC days, a positive earlier average, a later and overall mean above 1%, positive results excluding the best trade, positive recent mean and less than 10% realized drawdown. This is an exploratory rolling screen. Before considering real funds, require independent out-of-sample observations, comparable executable quotes and failed route tests, explicit operator approval and separately reviewed limits. No live activation path exists in this release.

## Rollout

1. Deploy the complete commit and restart the Node service. No new dependency or database migration. Use one writer per runtime directory. Preserve the private runtime directory between releases.
2. The public scan runs about 10 seconds after startup and then each minute. The server persists the experiment in `private/axo-forward-lab-v1.json` beneath the runtime directory using atomic replacement. Set `AXO_TRADER_LAB_ENABLED=0` and restart to disable it. The original operator book and controls stay separate. Its legacy status endpoint returned 404 during the pre-release public check. The new experiment reads the working market feed independently.
3. Check `/api/release` for the expected version and commit. Check `/api/trading-desk` for `trader.mode = paper-only`, 15 accounts, advancing scan times and coverage by chain. Reads cannot create orders. No fresh pools on a chain means no new entries. Storage errors pause the experiment. Keep the failed file for inspection.
4. Open AXO Trader, change chain and strategy, check both desktop and Explore on mobile, then verify Home, Discovery, a project page, Watchlist and Hatchery. Confirm that closing or reloading a browser cannot reset the book. Never seed the deployed ledger with fixtures or preview snapshots.

Local checks include `node work/test-axo-trader.mjs`, `node work/test-trading-desk.mjs`, `node work/test-signal-book.mjs`, `node work/test-trading-desk-browser.mjs` and the local route, reading layout, usability, profile, engagement, watchlist, workspace and ecosystem suites. Synthetic data exercises both gains and losses. It provides no evidence of real profitability.
