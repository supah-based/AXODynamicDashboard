# Streams 0.3.59 · Five-chain Sniper paper checks

## Upgrade

1. Reconcile local VPS changes and any separate Sniper before updating. Read the [0.3.58 handoff](OPENCLAW_RELEASE_0.3.58.md), including intermediate releases if the host is older. Stop the previous writer before taking a consistent backup. Preserve the private runtime, 15 control accounts, 20 research accounts, outstanding orders, reserves and operator history. Never run two writers against the same file.
2. Install the pinned revision of server and browser assets together with the existing Node 24 dependencies. Reuse the server-side `AXO_ALCHEMY_API_KEY` or `ALCHEMY_API_KEY` if configured. Public RPC fallback is supported. An optional `AXO_BLOCKSCOUT_API_KEY` or `BLOCKSCOUT_API_KEY` can improve holder coverage. No trading key, signing request, wallet connection, router credential or new dependency is required.
3. Restart one Streams instance. Preserve the prior paper controls. `AXO_TRADER_LAB_ENABLED=0` disables collection by the experiment. `AXO_SNIPER_HALT=1` blocks new paper entries but continues to monitor positions. Do not silently override an operator pause. No ledger reset, separate executor, account migration or live mode is part of this release.
4. Verify `/api/release` and fresh scripts. Confirm `/api/trading-desk` shows `trader.version=2` and `trader.study.version=sniper-1`. Observe several broad scans. Inspect `trader.study.health.models` for sampled, quoted and usable counts on the three additional chains. Counts cover current sampled pools only and can be zero. Confirm the ledger survives a controlled restart.
5. On rollback stop the writer, keep post-install history and use a consistent pre-upgrade backup. Older builds cannot interpret open modeled positions. Never discard newer fills or reset accounts to make a downgrade load.

## What changes

| Chain | Read-only evidence | Supported scope |
| --- | --- | --- |
| Base and BNB Chain | Existing Honeypot.is and GoPlus checks | Eligible 20-byte pools. No change to eligibility. |
| Solana | Finalized reserve, fee, mint, vault and program reads | PumpSwap and Raydium CPMM against supported wrapped SOL or USDC mints. Unsupported token extensions and other programs are excluded. |
| Robinhood Chain and Arc | Two read-only quotes at one block or bounded pool math | Uniswap v3 and v4 with verified deployment and exact pool identity. Recognized Slipstream pools only within one active tick band. Supported quote assets are pinned per chain. |

The desk asks for a buy and the reverse of its output in raw units. Both observations use one pool state. They do not execute the buy, mutate reserves or simulate token transfers through a funded wallet. They cannot establish future sellability, user taxes, gas, MEV or exact realized execution. The existing token-level route and operator services remain independent. No new proof is accepted by the wallet or operator execution paths.

The adapters check chain identity, pool, currencies, fee settings and block or slot. For deployment and calculation references see [Uniswap v4 deployments](https://developers.uniswap.org/docs/protocols/v4/deployments), [V4Quoter](https://github.com/Uniswap/v4-periphery/blob/main/src/lens/V4Quoter.sol), [Slipstream pool](https://github.com/velodrome-finance/slipstream/blob/main/contracts/core/CLPool.sol), [Pump fee schedules](https://github.com/pump-fun/pump-public-docs/blob/main/docs/FEE_PROGRAM_README.md) and [Raydium CPMM](https://github.com/raydium-io/raydium-cp-swap/blob/master/programs/cp-swap/src/curve/calculator.rs).

**Paper-only evidence.** The API returns `status=quoted`, `kind=exact-pool-paper-v1` and `paperOnly=true`. The desk uses `paper-quoted`. It never sets a successful transfer simulation or reports a honeypot clearance for this path. Unsupported and mismatched observations cannot be used. No fallback to a different pool, ticker, or general token quote.

**Entry and exit.** Reuse the original strategies, market gates and confirmation delay. Quotes expire after 90 seconds. Later signals require a new block or slot. Paper size is limited by the actual quoted token quantity and existing depth and risk limits. On a larger open lot, the scheduler can increase the requested input up to five times the venue default, subject to all limits. Insufficient depth, a failed reverse, or a stale quote leaves the position unpriced. A later valid price and quote are still required for a sale.

**Costs.** Reject a round-trip loss above 4%, a leg above 2% plus 5 bps rounding tolerance, or an inconsistent nominal stable-asset valuation. Stable quotes use assumed dollar parity. Other quotes use native units and the desk’s dollar mark. The cost model charges at least the larger of measured route drag and its venue-plus-impact estimate, then slippage, network allowance and transfer taxes. When a transfer tax is unknown it remains unknown and that leg carries a 50 bps stress allowance. The estimate can understate actual costs.

**Coverage and risk.** Token contract or mint reads are mandatory. Active mint/freeze authorities, transfer restrictions and other explicit flags block qualification. Where a holder sample exists, exclude identifiable pool and burn balances. Concentration of at least 50% or a largest holder at or above 20% blocks entries. A high unresolved aggregate also blocks. An aggregate cannot establish individual holder shares. [Ranked Solana accounts](https://solana.com/developers/docs/rpc/http/gettokenlargestaccounts) and indexed EVM owners depend on provider coverage. Missing holder detail is shown as incomplete. This model uses 70% of the usual allocation and risk budget with a holder sample, 50% with incomplete holder detail. These simulated trades are never marked as fully screened. Performance groups them by execution model and excludes them from the review-ready designation. Overall paper totals can still include them.

## Verification

- Run `npm run test:pool-models` with a local server for the final Chrome fixture. Run `npm run test:sniper-research` and `npm run test:sniper-lab`. Deterministic fixtures exercise all five chains, including loss, stale data, exact amounts, recovery and restart cases. They are not profitability evidence.
- Open `/?view=compact-intel&stream=paper&sniper=active`. Inspect Scan details, Watching, Positions and Performance. Check that limits and incomplete evidence are visible.
- From the current trading desk choose one supported pool on each new chain. Open the project’s Execution readiness card and select **Run read-only buy/sell check**. Alternatively use `GET /api/simulation?chain=…&address=…&pool=…`. Compare returned identities, slot or block, loss, sequential raw quantities and holder coverage. A costly quote can be measured and still blocked. Confirm the absence of signatures or broadcast transactions.
- Check browser and server errors and provider limits. Keep the system paper-only. Compare outcomes per chain, venue, holder coverage and execution model over an independent forward period before making any claim about profitability.
