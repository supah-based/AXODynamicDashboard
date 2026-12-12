# AXO Streams 0.3.25

[AXO Trader](https://streams.axo.vision/?stream=paper) keeps its 15 paper accounts. This release adds staged exits to the [0.3.24 paper experiment](OPENCLAW_RELEASE_0.3.24.md). There are no live execution controls or new credentials.

## Entry and exit policy

The plan is frozen at the simulated entry. It uses Trading Desk conviction factors, with the positive hourly trend credit withheld on dips. Scores measure evidence. They are not probabilities of profit. The same rules apply to all five chains. The availability of current risk, route and on-chain data varies by chain.

- A fresh core risk screen and conviction of at least 65 qualify a dip flip, a new breakout or an entry with market cap up to $2M for up to six hours. Small market cap, a recent breakout and a dip are proxies for an early entry. Nominal token price alone does not determine it.
- A score of 75 or more with review checks satisfied allows up to 12 hours. The longer plan retains more units on the early trims.
- Other entries keep their short targets, initial loss limits and timeouts. New standard entries also trail after a gain of at least 3% or half their target, whichever is greater. Positions already open under 0.3.24 finish under their original terms.

The first three columns below target **cumulative net cash returned relative to the original cash debit**, including the initial fee. The final column is the fraction of remaining units to sell at +150%, +200%, +250% and each further 50 percentage points. +100% means a 2× price and +200% means 3×.

| Plan | +20% | +50% | +100% | Each later trim |
| --- | ---: | ---: | ---: | ---: |
| Runner | 25% | 65% | 100% | 18% |
| Extended runner | 15% | 45% | 100% | 12% |
| Fast move | 35% | 80% | 100% | 25% |

A rise of 10% between observations up to two minutes apart or at least 15% over five minutes activates the fast schedule. It can start at +10% with a 12% recovery target. Gaps trigger one combined order at the highest crossed step. Up to 32 trims are stored per position. A later quote can produce a shortfall or a surplus. Only net proceeds actually simulated count toward recovered principal.

A runner's trail arms at +10%. A weighted average of recent absolute moves, adjusted for time between readings and seeded from ATR when available, sets an 11–24% gap. A surge tightens the gap to 8%. The simulated stop also accounts for cash already returned and expected sale costs. The stop only ratchets up. After a trigger, the next eligible observation determines the fill, so a gap can still produce a loss. See the [Investor.gov explanation of trailing stop execution](https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-15) for the distinction between trigger and execution price. The simulator models [liquidity-dependent price impact](https://support.uniswap.org/hc/en-us/articles/8671539602317-What-is-price-impact), slippage, fees and a network allowance on each sale.

## Accounting and validation

- Sales are sized in millionths of initial units at decision time. They fill only on a later observation with the same chain, provider, address and pool. The system never backfills missed levels at their trigger prices. Missing sell evidence keeps the position unpriced. A restriction supersedes a pending trim.
- Realized profit is net proceeds minus the cost basis of sold units. Open P&L applies only to remaining units. A single completed position counts once toward the win rate, even after several profitable trims. The position UI shows the cash recovered, high, percentage left, next levels, stop and fill history.
- Strategies compares runner P&L with an independent paper full exit at the original target, stop or timeout on that entry. This is a paired trade comparison, without any assumed reinvestment. It only counts cases where both trades have observed exits. Missing matches can bias comparisons. The last 60 new-policy closures feed sizing. Legacy cash, realized drawdown, totals and history are retained. The parameters are experimental and have no established live edge.

## Deployment and verification

1. Deploy this entire commit and restart the Node service. It includes 0.3.24. Keep one writer for the private runtime directory. No SQL migration or dependency installation is required.
2. On first startup, if `private/axo-forward-lab-v2.json` is absent, the service imports the existing v1 book if present. It writes v2 on the next scan. Keep the v1 backup. An invalid v2 file stops the experiment instead of falling back. Older releases cannot read partial fills, so preserve v2 and pause the experiment before any rollback.
3. Check `/api/release`, then `/api/trading-desk` for `trader.version = 2`, `mode = paper-only`, 15 accounts and advancing scan times. The broad scan still runs every minute. A 15-second check looks at cached pool data only for positions already held. It cannot create new entries, refresh the upstream feed or manufacture prices. The normal browser polling cadence is unchanged. Set `AXO_TRADER_LAB_ENABLED=0` and restart to pause.
4. Verify Positions, Closed trades, Strategies and Rules. Run `node work/test-trader-runners.mjs`, `node work/test-axo-trader.mjs`, `node work/test-signal-book.mjs`, `node work/test-trading-desk.mjs` and `node work/test-trading-desk-browser.mjs`. Synthetic tests cover staged fills, volatile moves, stops, price gaps, migration and restart. Keep preview results separate from deployed records.
