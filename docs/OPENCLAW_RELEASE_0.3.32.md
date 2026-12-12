# AXO Streams 0.3.32 • Illustrated Telegram alerts and project X research

## Installation

1. Deploy server, dashboard and **all 20 files in `outputs/axo-telegram/`** together. Keep the existing private runtime directory, database, Telegram credentials, numeric destination and delivery settings. Keep a single publishing instance. No schema migration, new scheduler or added package is required.
2. Run `node work/test-telegram.mjs` to validate all image files and links. Run `npm run telegram:check` as the service user with its normal private environment to verify the bot and selected channel without posting. Keep the [existing reporting controls](OPENCLAW_RELEASE_0.3.31.md) and community opt-in rules in place.
3. Restart only the Streams service. Confirm `/api/release` reports 0.3.32. Confirm `/api/telegram/status` returns `ready` after the next scan. A read-only health check cannot prove photo delivery. Verify the next naturally qualifying post in the channel and check `lastSent`. There is no test broadcast on startup.
4. For rollback, retain the previous deployment and preserve reporting history. To pause delivery set `AXO_TELEGRAM_ENABLED=0` and restart the service. Keep bot and X tokens in private server configuration.

## What changes in Telegram

Each post uses one locally bundled scene selected for the event. The rotation remembers recent scenes across restarts. A price drop gets warning or rescue imagery. New setups use gem discovery and treasure hunting. Other scenes cover liquidity, trading activity, chain changes and community research.

The bot uses [Telegram sendPhoto](https://core.telegram.org/bots/api#sendphoto) with a multipart JPEG, bold caption, dated evidence, a short explanation and link buttons. The caption carries changing data. A setup’s conviction is an evidence score. Unknown risk checks stay visible. A reply lost after upload does not trigger a duplicate text post.

- Project posts open the exact Streams chain, contract and pool. DEX Screener uses the pool. Matcha uses the token on the routes currently mapped for Base, BNB Chain and Solana. External sites control their indexing and route availability. Opening these links never constructs or approves a trade.
- Chain alerts link to the corresponding chain stream. Community digests link to Home. These posts have no single contract to look up.
- Before a project report goes out, the server starts fetching the market, metadata, contract checks, available simulation, project research, hourly candles and the X sample. It waits up to 4.5 seconds and lets slower providers finish in the background. Chain alerts start a chain refresh.
- The link includes a report ID. For 24 hours it can show the dated alert while the live project loads. The dashboard reuses the initial project response on an exact match and keeps history separate from trading data. Expired and mismatched alerts fall back to the normal public stream. Missing sources stay unavailable. The private history file holds a small public summary per report. No wallet, portfolio, feedback or raw user activity is stored there.

## X research on the server

Project research first checks the X handle linked to that exact chain and token. If missing, it checks [DEX Screener token pairs](https://docs.dexscreener.com/api/reference) for exact base-token metadata. Conflicting handles stop the lookup. A ticker alone cannot establish identity.

The public reader now uses installed Playwright Chromium on Linux and Chrome on Windows. The existing `AXO_BROWSER_CHANNEL` setting can override it. The service user needs an installed browser for public-page reads. Ordinary signed-out pages may return a login wall or deny access. The card reports this separately from model output. No user login cookies are used.

When research is enabled, a verified project can be checked directly even while the Luna session is inactive. Explicitly paused research stays paused. Luna still requires active research capacity. It searches for original post URLs and returns indexed leads separately. The card identifies empty searches and skipped searches. Sentiment requires recent, dated direct posts and cited supporting observations. A failed scrape says nothing about whether a team is active.

### Optional authenticated X timelines

This feature starts disabled. Enable it only with an operator-approved X developer account and usage budget. The project reader uses the [username lookup](https://docs.x.com/x-api/users/get-user-by-username) and [user posts](https://docs.x.com/x-api/users/get-posts) endpoints with read-only requests. It checks the public account ID, excludes reposts and replies, and preserves missing public metrics as unknown.

- Store `AXO_X_BEARER_TOKEN` in the private Streams environment. Set `AXO_X_API_ENABLED=1` to opt in and restart the service.
- `AXO_X_PROFILES_PER_HOUR` defaults to 6 and is capped at 60 per process. Each refresh uses up to two requests and retrieves up to ten posts. The in-memory limit resets when the process restarts. API usage can consume credits. A 429 pauses reads. With the API off, no authenticated calls are made.
- Check `/api/social?chain=robinhood&address=0x219b75d4068253cee3e83b8ad97ac8393d76fb1d` with active research. Inspect `profile`, `direct.source`, `direct.status`, `lastAttempt`, `model`, `webCalls` and `leads`. Give the background job time to finish. A successful Luna request can still return zero verified originals.

## Verification

With an isolated test server on port 43187, use `npm run test:telegram` and `npm run test:x-research`. Tests use simulated Telegram transport, X API responses and browser fixtures. Also run `node work/test-project-data.mjs` and `node work/test-project-links.mjs`. No test requires publishing a real post or signing a trade.
