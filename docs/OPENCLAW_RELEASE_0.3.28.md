# AXO Streams 0.3.28 · Sentinel

Sentinel is beside Home in the stream bar. It uses the existing intelligence inbox so saved inbox links and signal history still work. The Trading Desk keeps the first result and its main actions ahead of the briefing shortcut.

## What users can do

- Open **Today** for up to three current setups, the latest changes since the last visit, matching Watchlist and loaded Portfolio items, news themes and realized AXO Trader paper results. The first visit looks back one day. The change feed contains at most 60 recent events.
- Use **Monitors** to follow a change in a single pool, across a chain, on any supported network or in a snapshot of up to 100 watched or held token identities. A list snapshot sends chain and token addresses only. A new monitor is needed after changing a list. A first observation sets a baseline. Each rule lasts seven days and can be paused, renewed or removed.
- In **Smart money**, compare sampled buys and sells across two 30-minute periods. Review clusters, first-six-hour buys, concentration and the most recent checked trades for a sender. A sender may be a router or bot. These are partial trading histories.
- In **Paper plans**, choose a pool, scalp, flip or runner preset, size, entry range, stop, trailing distance, time limit and up to six rising targets. Move the price slider for a static scenario. Start explicitly to simulate the plan against later observations. No private plan enters AXO Trader’s shared book or submits a wallet transaction.
- Open **Intelligence Lab** to inspect historical one-hour and six-hour net outcomes by chain, setup and conviction. See dated calls, ranking adjustments and the separate three-day strategy review with failed signals, misses and gaps.

Typed and voice commands open a review before a private monitor or paper plan starts. Try “Watch this project and tell me when momentum returns”, “Find early Base projects gaining holders with increasing liquidity”, “Monitor my portfolio for signs of weakening momentum”, “Alert me when a high-conviction setup develops on any chain”, “Build a paper plan for Base” or “What did I miss?”. These shortcuts currently recognize English and preserve the latest guided contract.

## Access and monitoring

Public browsing and previews require no wallet. Ask Axo and live voice keep their existing holder checks. Starting monitors, resuming them, enabling notifications and starting plans use the existing Improved tier or higher, currently 2,500,000 AXO. The server verifies the session and matches the expected wallet on private reads and writes. Signed owners can still turn off monitors and notifications. The background worker checks tier eligibility every minute and pauses processing when eligibility cannot be established.

The shared scan runs once per minute while the server is available. It works from the cached public pool universe. No market data is invented for unsupported, stale or missing pools. Monitors compare successive observations from the same provider up to 15 minutes apart. New triggers have a one-hour cooldown per rule and pool. The maximums per wallet are 12 monitors and 10 active paper plans.

Positive signals require a current two-sided pool with at least $25,000 in liquidity. Promoted assets, stablecoins, native assets and flagged pools are excluded. Momentum requires a positive hour, a five-minute move of at least 1%, at least eight trades and 1.5 times the earlier volume pace. Growth requires a pool under 24 hours old with increasing holder count and USD liquidity. Conviction requires a live setup cleared for review. Risk monitors watch for new risk flags, a five-minute drop of 8% or a USD liquidity decline of 15%.

## Measurement

- Paper fills require a later observation on the original chain, token, pool and provider. Each leg is capped at 0.5% of liquidity and 1% of five-minute volume. The existing model includes 60 basis points, size-dependent impact and a five-cent allowance per leg. Exits can be delayed by insufficient depth, downtime, risk flags or missing data. Quotes are sampled. Stops can slip and intra-scan moves can be missed.
- Lab outcomes use the shared signal ledger and its separate fee and slippage assumptions. Up to 3,000 calls over 30 days are included. A win rate needs at least 30 observed exits, eight assets, seven days and 80% follow-up. Missing and pending observations remain separate. The 95% Wilson interval describes the observed sample. A conviction score measures evidence strength. Historical results cannot guarantee a profit.
- The separate strategy review compares 24h and 72h gross price changes against BTC. It requires three days of observations. An absent project is a coverage gap. An observed unflagged candidate counts as missed only when it beat BTC by at least ten percentage points and ended with at least $100,000 of liquidity.
- Public wallet collection rotates among active pools on Solana, Base, BNB Chain, Robinhood and Arc. Each pass samples at most one pool per chain, 80 new trades per pool and five transaction checks per pool. Previously observed buyers’ sales receive priority. The history is capped at 6,000 trades or seven days. [GeckoTerminal](https://api.geckoterminal.com/docs/index.html) supplies reported pool activity. [EVM receipts](https://www.alchemy.com/docs/chains/ethereum/ethereum-api-endpoints/eth-get-transaction-receipt) and [Solana transactions](https://solana.com/docs/rpc/http/gettransaction) are used to corroborate sender and token direction. USD values and quantities still come from the feed. Matched sales use sampled average cost before fees. Cross-chain comparisons show trading imbalance and cannot prove capital transfers, attribution or future returns.

## Operator checklist

1. Deploy the application and its new static assets together, then restart the Node 24 service. No new dependencies are required. Use one writer per persistent runtime directory. Preserve the private runtime directory across updates and keep it outside public file serving.
2. Keep the existing RPC configuration. Set `AXO_WALLET_FLOW_ENABLED=0` to turn off new wallet collection or `AXO_SENTINEL_PUSH=0` to disable delivery. The optional sampler runs every three minutes and uses the existing provider budget.
3. Keep `private/sentinel.json`, `private/public-trade-sample.json` and `private/sentinel-vapid.pem` private. The server generates its own [VAPID key](https://www.rfc-editor.org/info/rfc8292/). Losing it requires renewed browser subscriptions. Deleting a personal workspace also deletes its Sentinel state. Inactive workspaces with no active monitor or plan age out after 31 days without changes.
4. Serve `/sentinel-sw.js` as JavaScript over HTTPS. The [browser subscription](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe) is opt-in. The worker has a dedicated scope and no fetch handler. Chrome, Firefox and Apple endpoints are allowlisted. One browser per wallet can receive generic wake-ups at most every 30 minutes. Users can snooze for a day or disable push. Provider acceptance alone does not establish device delivery.
5. Check `/api/release`, the public `/api/sentinel` response and an unauthenticated 401 from `/api/sentinel?private=1`. Observe network-specific coverage over several sampling cycles. A provider outage should remain visible. Use a test wallet and a consenting device to verify production sign-in and notification delivery.

## Checks

With the dashboard running locally, use `pnpm test:sentinel`, `pnpm test:trading-desk`, `pnpm test:access-journeys` and `node work/test-intelligence-routes.mjs`. The Sentinel browser tests use simulated market data, signed access and push subscriptions. They do not sign with a real wallet, call a paid speech model or send a real notification.
