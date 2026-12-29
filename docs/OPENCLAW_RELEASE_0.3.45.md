# AXO Streams 0.3.45 · Arena

## Play

Open [Arena](https://streams.axo.vision/pet/#battle) after deploying this release, or choose **Play** inside AXO Pet. Use the arrows around your pet to switch fighters. Select the fighter name for the loadout and Moon Gate duel. **All 11 games** switches stages. **Rules & stages** opens the moves, power-ups and plain-stage settings.

**Practice** fills seats with bots. **Host** opens a private room with an invitation link. Guests sign in with their own wallets. The host starts once the minimum number of players has joined and everyone is connected.

| Game | Seats | How to win |
| --- | --- | --- |
| Vault Run · Exit Liquidity | 4 | Play in alternating teams. Carry the gem to the marked safe. Dash to pass. Bank five gems or lead at the bell. |
| Rugfall · Totally Locked | 2–4 | Hold on to your three lives. Slam a floor section from the air. It flashes for one second, then drops for five seconds. At least two tiles remain intact. |
| Whale Hunt · Bank of Atlantis | 4 | Each player gets up to 25 seconds as the whale. Hunters can interrupt the wave with a heavy blow or jump over it. Survival time ranks first and damage dealt breaks ties. |

A match is a single round with an optional unanimous rematch. A challenge goes to the first player with two wins. A four-player tournament pairs seats 1 and 2, then 3 and 4, then the winners. Ties replay the pairing. Players watch between bouts. Challenge and Tournament use games that support two players. Choosing either format from a four-player team game switches the selection to Rugfall.

**All play is free.** A custom AXO amount previews a pool. No payment contract, approval, deposit or payout is connected. Practice awards no match XP. The existing limit on daily participation XP for live play still applies.

## Fight

Move with WASD or arrows, jump with J, and tap again for an air jump. Hold Space to chain hits. Shift dodges or throws the diamond. Q blocks. Time a defense and press Space when Counter lights up. E uses a pet special, F fires the ultimate, R throws, and C launches or slams. Touch controls expose the same actions. Toggle the camera for a wide view. The camera and decorative gestures respect reduced motion.

| Fighter | Passive | Trigger | Cooldown |
| --- | --- | --- | --- |
| AXO | Buy the Dip | Recover 12 damage after crossing 75%. | 18s |
| Runner | Front Run | A timed dodge recharges your dash. | 10s |
| Cat | Nine Lives | Recover an air jump by hitting an aerial finisher. | 9s |
| Shiba | Pack Rally | End a ground combo to restore 25 guard. | 9s |
| Frog | Spring Loaded | After a slam, your next jump goes higher. | 10s |
| Penguin | Black Ice | Land Ice Slide for extra horizontal knockback. | 12s |
| Capy | Deep Breaths | Stay still for two seconds to shed 8 damage. | 14s |
| Bandit | Finders Fee | Hit with a thrown lid to recharge Loot Swipe faster. | 9s |

## Deploy

1. Let active rooms finish. Update the server, Pet JS modules, manifest, icons and [three illustrated worlds](AXO_PET_WORLDS.md) together. Preserve the existing runtime data directory. No schema migration is required.
2. Keep HTTPS and WebSocket upgrades enabled for `/api/pet/arena`. All players in a room need the same server process. Active matches and pending X sign-ins live in memory and end on restart.
3. Reuse Streams wallet sign-in and the current Raid Room Telegram bot. Telegram membership verification uses the bot code on this browser. It never grants control of the wallet.
4. To enable the optional X connection, register a confidential web app with the exact callback `https://streams.axo.vision/pet/` and set server variables `AXO_ARENA_X_CLIENT_ID` and `AXO_ARENA_X_CLIENT_SECRET`. For local tests register `http://127.0.0.1:43187/pet/` separately. [X OAuth 2.0 with PKCE](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code) requests `tweet.read users.read`. Only the linked identifier, username and timestamp are stored. No write scope, refresh token or access token is stored. Use **Connect → Unlink** to remove a link.
5. Restart Streams. Refresh the browser and verify `/api/release` reports 0.3.45 and the intended revision. Load each game in Practice and try a signed private invitation before announcing availability.

Fullscreen opens from the corner control. A focus view is available if native fullscreen is unavailable. Home-screen launch uses the [web app manifest](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable). From the standalone game, open the game menu for installation options. On iPhone, follow [Apple’s Add to Home Screen steps](https://support.apple.com/guide/iphone/turn-a-website-into-an-app-iph42ab2f3a7/ios). This is a connected web game. Offline support and native app packages are outside this release.

## Verification

Run `node work/test-pet-cup.mjs` for competition rules, the three games, all eight passives and an isolated X sign-in fixture. With local Streams running, use `node work/test-pet-cup-browser.mjs` for a complete accelerated practice bracket and mobile controls, plus `node work/test-pet-browser.mjs` for pet care and the embedded game. Stop the local server before running `node work/test-pet-live-browser.mjs`. Its isolated loopback fixture verifies signed invitations with test wallets. Actual provider credentials and physical phones require separate testing.
