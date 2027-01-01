# Hatchery in Streams

The [Hatchery](https://streams.axo.vision/hatchery/) uses the existing Streams wallet session and the same AXO.pet sign-in and ledger as Arena. The app asks the user to sign in once for Streams and once for AXO.pet when linking the two. The second signature authorizes sign-in only. Native session cookies stay on the server and expire with the Streams session. On a server restart, sign in again to restore the native connection.

## What counts

| Action | How the app confirms it |
| --- | --- |
| Hatch | The signed wallet's refreshed AXO.pet snapshot must contain a hatch. A subsequent request resumes that pet. A wallet-bound hatch and a minted NFT have distinct statuses. |
| Social Passport | Link X and Telegram at [AXO.pet](https://axo.pet/social-passport) with the same wallet. Refresh in Streams and check official Telegram membership. Streams receives completion flags only. |
| Care | The native daily action or cuddle must appear on the refreshed pet. Cuddles can affect a meter without an XP award. |
| Scout | Review the network, token address or mint, and optional sharing choice before submitting the short-lived preview. The server verifies the native receipt before recording XP. A zero value is preserved. An absent value remains unknown. |
| Corroborate | The current AXO call can unlock onboarding. The weekly Robinhood Crew ballot has its own receipt. A project can appear again for a new epoch. Choose an independent rating from 0 to 10. |
| Social missions | See [proof and availability rules](HATCHERY_SOCIAL_MISSIONS.md). Opening a Raids link or composing a post earns nothing by itself. |
| Crew milestones | The signed ledger supplies the tiers, deadline, progress and XP. Claiming releases eligible tiers together. Both XP amounts and the claimed thresholds must match the receipt and refreshed board. |

Pet XP and epoch XP appear separately. The reward view retains up to ten recent entries from each ledger, including settlement eligibility for epoch entries. The holding percentage, when reported, is a provider snapshot. Token prizes and financial claims remain at [AXO Epoch](https://www.axo.vision/epoch). The Streams claim action cannot transfer tokens or mint an NFT.

## Host requirements

Serve the new page and client with the existing Streams host. Keep `axo-hatchery-heat.mjs`, `axo-hatchery-progress.mjs` and `axo-hatchery-missions.mjs` together in the server release. All signed requests use the same-origin `/api/hatchery-heat` handler. It has dedicated operations for membership, social receipts and milestone claims, with no arbitrary proxy target.

The native [AXO.pet dashboard](https://axo.pet/hatchery) lists Ethereum among its EVM networks. Streams supports Robinhood, Base, Arc and BNB through its existing scout pipeline. Its Solana option additionally requires the host's versioned Solana capability, a remaining daily allowance and a finalized mint proof. If that capability is absent, the new client never substitutes an uncredited local nomination. Existing native provider gates, suspensions, cooldowns and epoch resets remain authoritative.

## Verification

Run these checks locally with Node 24 and the repository dependencies. They use isolated data and do not post externally.

```sh
node work/test-hatchery-client.mjs
node work/test-hatchery-heat.mjs
node work/test-hatchery-passport.mjs
node work/test-hatchery-ratings.mjs
node work/test-hatchery-missions.mjs
```

For rollout, compare an authorized test wallet's [native pet](https://axo.pet/hatchery) with the same wallet in Streams. Check its genesis ID, NFT status, epoch ID, XP and available tasks. After a legitimate submission, refresh both dashboards and compare the recorded outcome. If a response is lost, check the signed ledger before taking further action. A wallet switch must clear the previous account's view.
