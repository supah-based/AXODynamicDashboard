# AXO 0.3.23

## Trading Desk

Home opens with Setups. All pools retains the existing screener. Results shows paper outcomes for 1 hour and 6 hours with missing observations, coverage, median return and a BTC comparison.

The scanner runs every minute. It records the initial token, network, pool, source, pattern, price and conviction. The first comparable price in the ten minutes following a horizon sets the result. Unavailable outcomes stay separate. A liquidity decline greater than 25% or a price below the displayed floor retires a setup from active consideration. A later return is still measured for the historical cohort when available.

The model assumes 60 basis points on each side. Actual fills, taxes, costs and losses can differ. Conviction measures evidence strength. The historical profit rate is the observed share of positive modeled returns for that group. Publishing a rate requires 30 measured exits across eight tokens spanning seven days, with at least 80% of due observations covered. Mature groups with weak results or poor coverage rank lower. There is no guarantee of future profit. No new order execution is enabled.

## Hatchery

Open Hatchery in the Trading Desk or from a chain stream. Scouting, exact market inspection and Community Lab work on Solana, Base, BNB Chain, Arc and Robinhood. The [native Hatchery](https://axo.pet/hatchery/feed) accepts Ethereum in addition to the four EVM networks. The extra Ethereum route leaves the five-chain screening universe unchanged. Solana mints preserve case and use Streams peer research. There is no native Solana XP or voting route in this release.

Native nominations open a chain-bound form for the user to confirm. Private nominations and XP come from the connected native account. Heat calls still use the signed native Robinhood task and receipt checks. Neither heat nor XP raises conviction.

## Operator checks

1. Deploy the application and new scripts together. Keep the existing private runtime directory writable and persistent across releases. Use one writer for `private/axo-signal-history.json` under `AXO_RUNTIME_DIR`. The file retains up to 3,000 entries for 30 days. History begins with observed signals after startup.
2. Keep `AXO_ALCHEMY_API_KEY` in protected server configuration. Confirm each network with a fresh head and an exact token check. Ethereum can fall back to [PublicNode](https://ethereum-rpc.publicnode.com/). Community Lab uses the existing database and migration 007. No new migration is needed.
3. Check `/api/release` for the deployed commit and version. Inspect `/api/trading-desk` for five chain summaries, `signals.lastScan`, local storage status and `hatchery.at`. The public Hatchery snapshot refreshes every five minutes. Pool prices require their own fresh observation and the official AXO token requires its exact V4 pool.
4. Try each network selector, inspect a token and open Research in Streams. Confirm the network and token persist in the research panel. Use a test account for signed operations. No production nominations, votes or trades were performed in the release checks.
5. To roll back, restore the previous application release without removing private runtime files.
