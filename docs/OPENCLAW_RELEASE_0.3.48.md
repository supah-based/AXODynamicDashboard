# AXO Streams 0.3.48 · Solana discovery XP

Companion source is [AXO Pet PR #31](https://github.com/supah-based/axo-pet/pull/31). Follow the [AXO-026 host steps](https://github.com/supah-based/axo-pet/blob/ac58ed596312e8a63f1cc376b8d98bb8de635a2d/docs/runbooks/solana-contract-feeding.md) for the private Hatchery engine, authenticated feed route and quest controller.

## What changes

In **My pet → Feed → Contract** or **Scout**, select Solana and sign in to AXO.pet. The signed board must advertise mainnet Solana scouting for the XP option to appear. Choose **Review mint for XP**, confirm the exact mint and companion, then **Feed on AXO.pet**. Both the local preview and issuer check the mint. Streams submits one canonical reference after confirmation and verifies the native award, mint, program, finalized slot, receipt ID and amounts against the refreshed board. The private Scout log shows both awards. The token can then enter Streams research.

Eligible discoveries receive 8 Pet XP and 8 Epoch XP. Solana, Base, Arc, BNB and Ethereum share three Hatchery cross-chain nominations per wallet each UTC day. Robinhood Crew reviews are separate. A research-only scout never awards XP or blocks a later native submission. Historical research is never submitted automatically. A rejected or unavailable native submission cannot silently convert to research.

## Deployment

- Use the existing OpenClaw release workflow. Preserve private runtime storage, sessions, the Pet WebSocket, forwarded host, origin and cookies, and the two private scout POST routes from 0.3.47. Update the server, Pet, Hatchery and dashboard assets together. Refresh cached scripts and styles after active matches finish.
- Streams can ship before the host. A missing, unsupported or malformed signed capability keeps the Solana research-only flow. The login wallet remains the player's existing verified AXO account. No Solana signer or new client credential is needed.
- Activate the Hatchery capability only after the staging checks in AXO-026. Confirm available slots, compare both XP fields, test duplicate and cross-chain limits, and check the private log after reconnect. Test a read-only preview and cancel before any voluntary production acceptance by an eligible owner.
- Omit the issuer RPC option to disable new Solana XP feeds. Preserve receipts and existing balances. A stale native preview should be rejected on confirmation. Keep capability checks and the exact-case mint reader when supporting historical receipts.

## Checks

```sh
node work/test-signal-book.mjs
node work/test-hatchery-heat.mjs
node work/test-hatchery-heat-browser.mjs
node work/test-hatchery-ratings.mjs
node work/test-pet.mjs
node work/test-pet-scout-browser.mjs
node work/test-intelligence-routes.mjs
```

Browser checks use the local server with simulated private accounts. They do not consume live quests.
