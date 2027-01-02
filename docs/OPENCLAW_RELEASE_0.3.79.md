# AXO Streams 0.3.79

## Purpose

Project search is available to guests from the header of every stream. Search by ticker or name across Solana, Base, BNB Chain, Robinhood and Arc. The contract flow asks for the network and checks the exact token and pool. When more than one pool matches, the user selects one. A dated preview can appear while full project research loads. Preview data cannot authorize an action or satisfy a risk check.

Home prioritizes Markets, Setups, Positions and For you. More opens the remaining desk views. Browse all and Ctrl or Command + K open global navigation. Tools contains stream settings, saving, refresh, account credits and AXO information. On a phone the filter icon next to Watching opens the local filter and refresh.

## Install

1. Check the current host revision and any local work, especially concurrent AXO agent changes. Keep the existing environment, bot configuration, host patches and data intact. Use a fast-forward only where possible. If the host has diverged, reconcile the changes before deploying.
2. Install the matching server and dashboard assets together. Use the existing Node 24 and pnpm setup. No new packages, keys, data migration or permissions are required. The server uses the existing public DEX Screener connection. Preserve query parameters on the search API and bypass any shared proxy cache for API responses.
3. Restart Streams using the current service manager and refresh any cached HTML, JS and CSS. Confirm the dashboard version and that `/stream-shell.css` is served as CSS.

## Verify

- On the local test service at `127.0.0.1:43187`, run `pnpm test:stream-search` with Chrome available. Run `node work/test-access-journeys-browser.mjs`, `node work/test-workspace-ux-browser.mjs` and `node work/test-markets-browser.mjs`.
- Check `GET /api/search?scope=projects&q=AXO&chain=robinhood`. A successful response should have an items array with only matching network identities. Indexed coverage varies. Check the partial indicator when an upstream source is delayed.
- In a signed-out browser, search, inspect the network and address, select a result and confirm the opened project matches the pool. Check back navigation. Verify that a missing quote or unavailable provider is identified clearly.
- Switch chain and list filters on Markets. The one-hour summary counts only the displayed sample. Positive and negative observations are separate from unavailable data. The Inspect action should lead to the selected pool. Check More, Tools, Watchlist and Discovery on phone and desktop.
- No live transactions, personal data or social posts are needed. Roll back the server and assets together to the previous matched release if checks fail.
