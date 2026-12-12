# AXO Streams 0.3.33 · Selective Telegram alerts

This release replaces the Telegram posting rules in 0.3.31 and 0.3.32. The dashboard, private alerts, signal book and paper trading keep their existing schedules. The public channel can stay silent indefinitely.

## OpenClaw update

1. Install the complete revision, including the 20 JPEGs under `outputs/axo-telegram/`. Keep the private runtime directory and `private/telegram-reports.json` in place. Avoid overlapping publisher processes. Previous reports count against the new daily limit. No schema migration, new key or recurring job is needed.
2. Keep the existing private bot configuration and `AXO_TELEGRAM_ENABLED=1`. The legacy `AXO_TELEGRAM_COMMUNITY` switch cannot turn hourly summaries back on. Keep public trade sampling enabled for the large-buy path. Setting `AXO_WALLET_FLOW_ENABLED=0` leaves only reviewed setups eligible.
3. Run `node work/test-telegram.mjs`, `node work/test-telegram-policy.mjs` and `node work/test-for-you.mjs`. These tests use simulated delivery. Run `npm run telegram:check` as the service user to verify the bot and channel permissions without a broadcast.
4. Restart only the Streams service. Verify [the running release](https://streams.axo.vision/api/release) shows 0.3.33 and the intended commit. After a successful scan, [Telegram status](https://streams.axo.vision/api/telegram/status) should show `ready`, `policy.mode` equal to `selective` and a recent `lastScan`. Check the next qualifying post naturally. A successful bot check alone cannot confirm photo delivery.
5. To pause, set `AXO_TELEGRAM_ENABLED=0` and restart Streams. Keep publishing paused during any rollback to an older version to avoid resuming frequent alerts.

## Posting rules

At most **two** alerts in any rolling 24 hours, with **six hours** between posts and **72 hours** between mentions of the same chain and token, even in a different pool. The reporter picks one qualifying event at scan time. There is no backlog. Restarts preserve reservations, including uncertain deliveries. The public report link retains the original snapshot for 24 hours.

There are only two ways to qualify.

- **Large public purchase.** A single estimated buy of at least $25,000 must represent 0.5% to 10% of pool liquidity, with at least $250,000 in the pool. The trade must be less than ten minutes old. The public sample must show at least three other buying addresses, purchases of at least $250 each, and a later buy at least one minute after the original. Eligible follow-up buys must exceed subsequent sampled sales by at least 10% of the original size. Two-way senders are excluded from supporting buys. An observed sale by the original sender in that token during the window cancels the alert. The current price must still be between the estimated fill price and 10% above it.
- **Reviewed momentum or recovery.** An exact-pool signal must clear AXO's contract, on-chain, technical, strategy and execution review with no blockers. The five-minute volume rate must be at least twice the prior 55-minute rate, and the hourly rate at least 1.5 times the prior 23-hour rate. The signal needs three spaced observations of elevated activity, stable or rising liquidity, a still-valid price floor, and at most 8% extension from its reference. The initial signal must be less than 15 minutes old. The minimum evidence score is 90/100, rising to 95 if either comparison horizon lacks mature data. The score is not a probability of profit.

Both paths require current data, a fresh contract screen, a pool simulation or short-lived two-way token quote, at least $150,000 liquidity and $100,000 daily volume, 20 trades in five minutes, at least 60% buys and at least three sells. Positive price moves must be at most 12% in five minutes and 35% in an hour. Daily gains of 150% or more, excessive turnover, promoted pools, known high concentration and flagged contracts are excluded. A bounded research check can refresh missing evidence. The reporter checks eligibility again after warming the project page.

## Limits and outcomes

A GeckoTerminal trade provides the USD estimate. RPC checks the transaction, pool evidence and change in token balance, including a quantity tolerance of 2%. Sampled senders can be routers or bots. Multiple addresses can belong to the same party. Streams never identifies buyers as customers and sends no wallet details. Sampling, rate limits and missing evidence can suppress valid events. A token quote does not prove execution through the observed pool.

The [CFTC warning on sudden price spikes](https://www.cftc.gov/LearnAndProtect/AdvisoriesAndArticles/beware_virtual_currency_pump_dump.html) and [Uniswap's explanation of price impact](https://support.uniswap.org/hc/en-us/articles/8671539602317-What-is-price-impact) inform the checks on price extension and depth. Numerical thresholds are initial product settings. Their profitability has not been established.

The signal book groups previous observations by chain, pattern and conviction band at issue. A mature comparison with at most half positive outcomes, a penalty for weak coverage or a median that fails to clear extra costs suppresses a setup. A cost-adjusted nonpositive median also blocks immature groups once ten outcomes are available.

For delivered alerts, `paper30d` on the status endpoint reports one-hour and six-hour paper outcomes over 30 days. Each mark uses the first available fresh price from the same pool and provider within ten minutes of the horizon. Missing and pending observations remain separate. The model uses the posted price, strategy fees and slippage, plus simulated taxes or a 2% allowance per leg for token quotes. These results exclude network fees and actual fill conditions. No trades are placed.
