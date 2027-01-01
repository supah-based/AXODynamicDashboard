# AXO Streams 0.3.74 · Hatchery and Arena growth

The new [Hatchery](https://streams.axo.vision/hatchery/) is a full-screen product. The Streams research queue remains available. Contract links now prefill Hatchery for review. The address and chain alone never create a submission.

## Deploy together

1. Preserve the running revision, private runtime, environment and Telegram forwarding configuration. Start from the [0.3.73 release](OPENCLAW_RELEASE_0.3.73.md). Use Node 24 and `pnpm install --frozen-lockfile`. No additional application keys or database migration are required.
2. On a Chrome-capable runner, run `pnpm run test:hatchery` and `node work/test-raid-services-browser.mjs`. With a disposable local Streams server on port 43187 also run `node work/test-arena-section-browser.mjs`, `node work/test-hatchery-heat-browser.mjs` and `node work/test-trading-desk-browser.mjs`.
3. Install the whole revision and restart the Streams process. Preserve the existing HTTPS origin and same-origin private API handling. Route `/hatchery`, `/hatchery/*`, `/hatchery-networks.js`, `/pet/*`, `/raids/*`, `/axo-products.js` and `/api/hatchery-heat*` to the same Streams server. Keep authenticated results out of shared caches. Refresh cached frontend assets.
4. On the separate www.axo.vision host, replace the 0.3.73 copy of `work/axo-products.js` and update its existing script URL to `/axo-products.js?v=0.3.74`. Use one `defer data-axo-os` script as in the previous release. Check the five destinations and the compact menu. No changes to the hosted AXO.pet ledger, NFT metadata or OAuth secrets are part of this deployment.

## Acceptance

- Preview all ten pets and four ages as a guest. Previewing a form must never select a hatch. Across the two apps Baby starts at level 1, Kid at 4, Teen at 7 and Grown at 10. After growth, Arena continues with its own training unlocks through level 20.
- Using an authorized test account, compare the wallet, Genesis ID, name, XP, level and mint status against AXO.pet. For a new test hatch use a disposable test environment. Check the same pet in the Arena passport and Streams Crew panel. Switching wallets must clear the old pet.
- Follow the [bridge checks](HATCHERY_BRIDGE.md) and [quest checks](HATCHERY_SOCIAL_MISSIONS.md). Account linking happens on AXO.pet. Return to the passport and refresh. Check membership and the first AXO review. Confirm the network and token before submitting a contract. Verify both XP balances and milestone thresholds against native receipts. Without account access, report the signed checks as pending.
- Robinhood Crew reviews are independent heat calls. A reviewer's public pool lookup must match the submitted contract and chain. The X and Telegram prompts open a composer. Only eligible, voluntarily submitted posts can receive a receipt. Do not send live promotions, claim prizes or mint tokens as deployment smoke tests.
- Report which hosts and revisions were actually deployed, which native capabilities were available, and which live receipts could be independently verified. An unsupported Solana mint or disabled social mission must stay unavailable.

To roll back, restore the previous Streams and OS revisions and refresh their caches. Keep signed activity and the native XP ledger intact.
