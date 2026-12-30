# Streams 0.3.60 · Sniper strategy review

## Decision

Keep execution paper-only. Use the controls to identify testable questions. Leave the security gates and the 4% modeled round-trip cap in place. Holder distributions do not count as trading revenue. Do not trade to generate volume or fees. Any future live decision requires independent evidence for that pool, explicit authorization and separate execution controls.

## What the public ledger showed

[Public trading desk](https://streams.axo.vision/api/trading-desk), 30 December 2026 at 00:40:20 UTC, version 0.3.51 on the public host. This snapshot covers the original 15 paper accounts. No public results for the 20 newer study accounts were present. The public endpoint continues to change.

| Control | Closed trades | Closed P&L | Costs already deducted | Without best chain | Overruns in visible stops |
| --- | ---: | ---: | ---: | ---: | ---: |
| Scalp | 49 | −$11.34 | $23.86 | −$15.24 | 13 / 19 |
| Dip flip | 174 | +$10.09 | $81.41 | −$23.05 | 14 / 21 |
| New breakout | 45 | +$46.10 | $25.21 | −$10.78 | 10 / 12 |

- 111 wins in 268 closes, $44.85 net after $130.48 costs. Partial sales on open lots contributed another $15.60. All nine open positions lacked fresh exit quotes, with $182.89 remaining cost basis. Marking those lots at zero gives **−$122.44**. This is a downside scenario. It does not record a sale.
- The API exposed 104 recent closes, capped at ten per account. Of these, 37 of 52 stop exits exceeded the configured loss percentage. Only 37 of the 104 entries had a positive checked flag. A stop trigger can be followed by a worse fill. The other 164 closes have no public line-level detail in this snapshot.
- The book recorded 1,075 misses on 1,352 flags. Keep the failed fills in the denominator. The largest contributions came from Robinhood dip flips (+$33.14, 25 closes) and Solana breakouts (+$56.88 closed, 19 closes). Both warrant forward tests. Arc had zero closes. Never treat missing data as a zero-return strategy.

## AXO cost check

The exact [Robinhood AXO pool](https://trade.based.bid/robinhood/0xa670171cf2b3bf5d5c8ef69d5fc2866466e1c120b7742db5ddcc3f899f4215f3) returned these read-only v4 quotes at [block 149438452](https://robinhoodchain.blockscout.com/block/149438452), 30 December 2026 at 00:40:02 UTC. Each reverse read used the raw token amount from the first quote. No payment, approval, transaction or wallet simulation occurred.

| ETH input | ETH returned by reverse quote | Loss | Price rise to offset that drag* |
| ---: | ---: | ---: | ---: |
| 0.001 | 0.000876913086787398 | 12.31% | 14.04% |
| 0.005 | 0.004376991233900762 | 12.46% | 14.23% |
| 0.020 | 0.017395278183659716 | 13.02% | 14.97% |

\* Input divided by reverse output, minus one. The two independent quotes use the same pool state. A real buy changes that state. Constant proportional drag is an illustration, and additional gas, slippage and token restrictions may apply. The test does not attribute the entire loss to a fee or infer distributions. Each sample exceeds the 4% cap. A new read is available in Sniper → Performance → AXO pool. The pool must also meet the existing age, liquidity, risk and signal conditions. No exception for AXO.

## Four prospective tests

[Evidence on daily liquidity and reversals](https://ideas.repec.org/a/eee/finana/v78y2021ics1057521921002349.html) motivates separating pullbacks from breakouts. [Research on meme-token activity](https://arxiv.org/abs/2507.01963) motivates testing buyer breadth. [DEX execution research](https://arxiv.org/abs/2309.13648) motivates measuring size and charging per-fill friction. These studies cover other windows or markets and do not validate the proposed thresholds.

One rule per strategy, frozen at confirmation before a fill. A hypothetical filter can omit a later actual paper fill. Both paths use the same size, price and exits on retained trades. There is no replacement trade or compounding of freed cash. Missing inputs stay in both paths and are counted. The trial measures selection on filled trades only.

| Strategy | Filter under test | Reason |
| --- | --- | --- |
| Dip Scalp | A second local trough above the original low, followed by a rise | Test whether the first bounce tends to fail. |
| Scalp Reclaim | Every observed price from first recovery through confirmation holds that first price | Measure giveback before entry. |
| Dip Absorption | Retain ≥97% of recent peak dollar liquidity through confirmation, with multiple observations | Test a tighter depth proxy. TVL can move with price. |
| Confirmed Breakout | Rising reported distinct hourly buyers while resistance holds | Test broader participation. A rolling count cannot identify new wallets or prove independent ownership. |

The first broad scan after installation starts a fixed 28-day window. Subsequent windows run consecutively. Current and previous windows appear in Performance. Earlier trades receive no retrospective labels. At least 30 classified closes, 10 retained and 10 skipped, 10 assets, 7 active decision days, ≤20% unknowns and no unresolved or truncated history are required to consider repeating a test. Both halves must show positive filtered P&L and improvement with 0.5% extra per fill. The improvement must survive removal of the best contributing token and day, each tested separately. Windows can still be biased by serial dependence and selection. Repeat on fresh observations before changing a rule. [Backtest overfitting](https://www.davidhbailey.com/dhbpapers/backtest-prob.pdf) is a reason to publish the weak results as well.

## Risk and accounting

- The research book budgets extra downside after five prior untrimmed stop losses on the same chain and strategy. It uses the 80th percentile of positive price loss beyond the stop, counting zero overruns too, from up to 20 prior fills. It can shrink or skip the order. Stops and risk ceilings never widen. Model quotes remain separate from verified transfers.
- Performance charges 0.5% and 1% extra on entry, trims and final sale independently, rounding each adverse charge up in cents. These are sensitivity tests. The conservative case subtracts unrecovered outlay on open and reserved lots from the stressed closed net. No credit for paper gains on an unsold lot.
- The rolling 70/30 diagnostic excludes crossing trades from both folds. It requires positive stressed net in each fold after removing the strongest trade, token or day, separate attempts, and blocks review where open risk, insufficient breadth, missing costs or modeled transfers remain. Fixed and trailing comparisons use their own matched counts. This rolling view is distinct from the fixed 28-day trials.

## Operator checks

Follow [0.3.59](OPENCLAW_RELEASE_0.3.59.md) and its prerequisites. Preserve the existing ledger and pause state. Stop the previous writer before backup and restart only one writer. Update browser and server together. Use Node 24, the installed dependencies and a local dashboard for the Chrome tests.

- Run `npm run test:pool-models`, `npm run test:sniper-tuning`, `npm run test:sniper-research` and `npm run test:sniper-lab`. The scripts are direct Node tests and can also be run individually.
- Run `node work/audit-sniper-paper.mjs https://streams.axo.vision/api/trading-desk` before and after deployment. A local consistent ledger snapshot can replace the URL to include more retained trades. Add `--json` for machine-readable output. Keep private snapshots off GitHub.
- Check `/api/release` and `/api/trading-desk`. Expect 15 control accounts, 20 study accounts, `trader.study.experiments` after a broad scan, and model health for the three new chains. Verify reserve recovery without synthetic fills or resets. The active pool sample can be empty or fully excluded.
- Inspect `/?view=compact-intel&stream=paper&sniper=performance`. Test the exact AXO quote and the chain filters. Verify a restart retains the period start and pending decisions. If unable to reconcile, pause, retain both snapshots and report the discrepancy.
