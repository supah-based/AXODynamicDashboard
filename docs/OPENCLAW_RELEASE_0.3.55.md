# Streams 0.3.55 · Scout League, Alpha Radar and Project Raids

[AXO.pet discovery implementation](https://github.com/supah-based/axo-pet/commit/91855c303d055b2228a4bacaad71cd5d163eb4c9) · [Draft PR #34](https://github.com/supah-based/axo-pet/pull/34) on #33 · [Project Raids setup](PROJECT_RAIDS.md) · [GemPad verifier](PROJECT_LOCK.md)

## Rollout

1. Confirm the currently deployed SHAs and private host modifications. If upgrading from 0.3.51, review the [practice](OPENCLAW_RELEASE_0.3.52.md), [duel](OPENCLAW_RELEASE_0.3.53.md) and [reward](OPENCLAW_RELEASE_0.3.54.md) changes. Drain games first. Preserve the WebSocket, trusted origin, signed sessions and private runtime directory. Take a consistent backup and keep one writer.
2. Ship the dashboard, server, Pet client and their dependencies together. Refresh cached JS and CSS. Confirm `/api/release` and the script routes. Keep `AXO_PROJECT_RAIDS_ENABLED=0` during general rollout. No token approval or new contract deployment is needed.
3. Test the following paths with isolated accounts before enabling their production integrations. Record the deployed SHAs, checks and blockers without identifying players.

## Discovery and Pet acceptance

- Open `/pet/#league`. Check guest viewing, signed pet identity, top 25 and personal placement. The week starts Monday 00:00 UTC. Earn two league points per qualifying discovery, once per token per week, up to three discoveries per UTC day. A same-pool review can add three after an hour if one-hour volume rises at least 25%, liquidity retains 90% and remains above or equal to $10,000. Missing observations earn no bonus. Verify one point per correct daily Fox Hunt clue and per correct one-hour forecast, each capped at three daily. The three-clue trail uses a three-minute clock. League points are independent of XP.
- Open `/?view=compact-intel&stream=home&room=radar`. Check chain filters and market scans, exact project navigation and the link to the Pet review. Verify no submission on navigation or cancel. A positive signed discovery can opt in to sharing for 24 hours. Test unsharing and expiry, private feeds, feeds with no qualifying pool, and stale or missing market evidence. Wallet, receipt ID and XP must stay out of `/api/pet/radar`. Market scans must carry their own label. A shared discovery cannot increase the trading score.
- Preserve the original signed Hatchery feed handler, identity, quota, ledger, queues and capabilities, including [Solana support](OPENCLAW_RELEASE_0.3.48.md). Integrate the AXO.pet changes on top of existing host customizations. For `POST /api/hatchery/feed` pass the complete native response through, including the exact contract or nomination, epoch ID, first-scout marker when supplied, `petXpAwarded` and `epochXpAwarded`. Never fill in missing Epoch XP with Pet XP. Match awards to the saved balances and source entry. The current contest adds no second XP endpoint.
- Test one eligible discovery for each supported path, duplicate and rejected submissions, concurrency, retry after a lost response, exact-case Solana mints, zero or unavailable Epoch XP, restart and rollover. Verify signed readback from the same player and epoch. Preserve research-only submissions. No live XP claim has been tested by the build agent.

## Project Raids acceptance

Open `/?view=compact-intel&stream=home&room=raid&projectRaid=new`. Follow [Telegram setup](PROJECT_RAIDS.md) on an isolated instance with the existing bot forwarder. Do not start another poller. Confirm the proposed minimum of **5,000,000 AXO** with the operator before any public invitation. `AXO_RAID_LOCK_AMOUNT` is configurable. One existing standard owner lock on Robinhood qualifies until expiry. No minimum remaining term is assumed. The real negative check rejected expired lock 9. Positive tests used simulated data and still need an eligible owner.

Verify bot and manager administrator permissions, a one-time private link, an active lock, lock replay refusal, and the member’s strict project-token threshold. Verify non-members and muted members are denied. On explicit approval only, check one optional discussion post in a designated Telegram chat. Test duplicate links, rate limits after re-registration, loss of eligibility, pause and uncertain delivery. Do not automate actions on X or reward engagement.

## Checks and rollback

Run `pnpm run test:scout-league` and `pnpm run test:project-raids`. Check `node work/test-intelligence-routes.mjs` and `node work/test-pet-scout-browser.mjs` on the local server. The test flows use synthetic identities and mock messaging.

To stop posting, disable Project Raids on the server and forwarder. Preserve the lock-consumption and delivery records. If XP or identity checks fail, pause affected feeds on the host and preserve balances, deduplication and pending receipts. Revert the matching source and assets together after draining games. Retain all confirmed credits and the private state written since backup. Never replay a feed or Telegram post to resolve uncertain delivery.
