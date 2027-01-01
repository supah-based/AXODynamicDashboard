# Hatchery social quests

## What a player does

1. Sign in with the same wallet in Streams and AXO.pet. Hatch a pet, link X and Telegram in the AXO.pet passport, verify community membership and complete the AXO heat call.
2. Pick the X field note or Telegram community brief. The prompts rotate daily. [Raid Room](https://streams.axo.vision/raids/?raidTab=raid) and [Fox Hunt](https://streams.axo.vision/raids/?raidTab=hunt) can give you a topic to investigate. Confirm your source before writing and explain what remains uncertain.
3. Use your own linked account to write an original, public post. Disclose the XP incentive. In Telegram, choose a public group that allows this kind of post and displays your username. Private links and anonymous channel posts cannot establish authorship.
4. Paste the direct link into Hatchery, confirm it is yours and submit it for verification. A public X link looks like `https://x.com/yourhandle/status/123456789`. A public Telegram link looks like `https://t.me/yourgroup/123`. For a public topic, include both the topic and message IDs.
5. After verification, check the Pet and Epoch XP receipt. Each platform has its own cooldown. If the receipt is unclear, refresh and check AXO.pet before posting again.

Opening a composer, joining a room or helping a teammate does not create a social XP receipt. Arena's community play XP remains separate. These quests never automate publishing, replies, likes or reposts. They grant no contributor trust, project heat, trading authority or token payout.

## Installation and verification

Streams uses its existing signed AXO.pet bridge. No new social tokens, private keys or bot configuration are needed on Streams. The two services must agree on the following contract.

- The authenticated AXO.pet `GET /api/hatchery` provides `dailyPromotionQuest.prerequisites`, `canonicalAxoCorroboration` and one active `socialFeedings` entry for each supported platform. Missing, retired or paused quests stay offline. The companion engine extraction defaults `socialRewardMissionsActive` to false. Check the actual host's policy and verification services before enabling anything. This flag can also affect other host missions.
- The signed AXO.pet endpoint `POST /api/hatchery/social/daily-feed` must perform account and official Telegram membership checks, verify the exact public message and linked author, check freshness and original AXO content, and enforce existing deduplication and cooldowns. Only AXO.pet decides and records awards.
- The dashboard calls `POST /api/hatchery-heat/social` with `owner`, `platform` (`x` or `telegram`), `postUrl` and `attested: true`. Streams checks the current wallet and fresh board before forwarding only the platform, normalized public link and attestation to the native service. It never follows the submitted URL.
- Streams verifies the returned platform, exact post, `identityBundleVerified`, `telegramMembershipVerified` and the verification method against the refreshed signed board. Expected methods are `PLATFORM_VERIFIED_POST` and `TELEGRAM_PUBLIC_EMBED_EXACT_MESSAGE_LINKED_AUTHOR`. A different provider method requires a reviewed adapter. A missing Epoch XP amount stays unknown. Displayed credit comes from actual receipts. There is no second XP database.
- The client receives the refreshed board and a receipt with `platform`, `petXp` and `epochXp`. The bridge omits social handles, user IDs and proof links from its response. A lost reply triggers a temporary retry hold on that platform. The client never resends automatically.

Run `node --test work/test-hatchery-missions.mjs` for fixture-based checks. For staging acceptance, use consenting test accounts with known before-and-after ledger values. Check one existing original post per platform, a repeat submission, wrong author, private link, member expiry and a paused provider. Confirm only the successful receipts move the native ledger, that each platform cools down independently and that a reload shows the same XP. Keep account identifiers and evidence links out of logs and public reports.
