# AXO Streams 0.3.47 · Contract feeding

## Play

Open [My pet](https://streams.axo.vision/pet/) after deployment. Choose **Scout** or **Feed → Contract**. Select the chain. Paste an exact token address, a matching mainnet explorer link or an EVM reference such as `eip155:8453:0x…`. You can also pick a fresh pool. **Find** searches the current pool list. A new contract can go straight to review without a listing.

| Network | Confirmation | Progress |
| --- | --- | --- |
| Robinhood | Feed on AXO.pet | Native discovery quest, with separate Crew review |
| Base, Arc, BNB Chain | Feed on AXO.pet | Native chain-specific scout nomination |
| Solana | Send mint to Streams | Finalized SPL or Token-2022 mint and research only |

Sign in to Streams with your wallet. For a native feed, sign in to [AXO.pet](https://axo.pet/hatchery?view=quests#quest-feed-contract) with that same wallet. The Hatchery checks your pet, passport, AXO heat call and daily eligibility. Check the recipient, network and full contract before confirming. This may use a daily quest. A review or cancellation never feeds the pet.

Only AXO.pet awards Pet and Epoch XP. The receipt shows the amounts reported for that submission. A dash means the service did not report an amount. +0 means a confirmed zero. Arcade forecasts still earn play XP separately. The current [Hatchery contract form](https://axo.pet/hatchery?view=quests#quest-feed-contract) accepts EVM contracts. Solana uses the existing Streams login and mainnet RPC reader. Adding native Solana XP requires support from the Hatchery issuer.

## Research and privacy

- The private **Scout log** retains the latest 100 receipts per wallet. Pending receipts never enter research or public lists. If the connection drops, check the original Hatchery record before trying again. Streams never replays a submission.
- A confirmed token goes to Streams for an exact market lookup. Only the chain, token and optional pool go to research. Existing freshness, risk and discovery filters still apply. The evidence queue can research tokens excluded from suggestions. Scouting does not boost a project's conviction.
- The service retries missing markets with backoff for up to 24 hours. Queueing indicates a research request, not a completed analysis.
- Optional sharing lists the token in **Hatchery → Pet scouts** for 24 hours. The public list deduplicates by chain and token and shows up to 20 recent submissions. Wallets, XP, timestamps and receipt IDs stay private. Use **Unshare** in the Scout log to remove your contribution. Other players may have shared the same token.

## Install

Let active matches finish. Deploy the application and server together, restart Streams and invalidate cached Pet and Raid Room assets. Preserve the existing private runtime directory including `private/pet-preview.json`. Keep a single writer for this store. The optional receipt list needs no migration or new secrets.

Keep `/api/hatchery-heat/*` and `/api/pet/*` uncached and forward Host, Origin, cookies and `x-axo-request`. Allow POST `/api/hatchery-heat/scout-preview` and `/api/hatchery-heat/scout`. Keep the existing wallet, AXO.pet and RPC configuration. No client needs an RPC key. The server stores previews in their original signed session for two minutes and rechecks eligibility at confirmation.

Verify [the release](https://streams.axo.vision/api/release) and open the Scout form. Check the preview and cancel to test on production without using a quest. Only an eligible player should perform the final live feed. Compare its receipt and the private log with the original Hatchery account.

## Checks

With Streams running on the local test port, use the following offline-wallet checks. They use simulated Hatchery responses and never spend a real quest.

```sh
node work/test-hatchery-heat.mjs
node work/test-pet.mjs
node work/test-pet-scout-browser.mjs
node work/test-pet-den.mjs
node work/test-pet-den-browser.mjs
node work/test-pet-browser.mjs
node work/test-hatchery-heat-browser.mjs
node work/test-intelligence-routes.mjs
```
