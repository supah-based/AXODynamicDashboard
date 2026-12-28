# AXO Streams 0.3.35 · Community pilot

This release adds AXO Pet and Raid Room to Home. The standalone [Pet page](https://streams.axo.vision/pet/) and [Raid Room](https://streams.axo.vision/?view=compact-intel&stream=home&room=raid) are served from the same repository and process. The original AXO.pet site and contracts remain authoritative. Keep the AXO.pet domain and its APIs where they are for this pilot.

## Install on the Streams VPS

1. Deploy the reviewed main commit with Node 24 and run `pnpm install --frozen-lockfile`. Include the Three.js and ws dependencies in production. Keep the complete work and outputs trees, including `work/axo-pet.html`, the existing fonts, logo, two Telegram illustrations and all seven files in `outputs/axo-pet/`. See [the art notes](AXO_PET_ART.md) for asset provenance. Keep the existing private runtime directory and publisher state.
2. Run one Streams process. Preserve `private/pet-preview.json` and `private/raid-room.json` in the same persistent `AXO_RUNTIME_DIR`. Back up these files before changes. Restrict them to the application user. Never serve that directory over HTTP. Full snapshots are serialized locally. Multi-worker deployment requires a shared state service first.
3. Proxy the new HTTP paths and the WebSocket upgrade below. Forward Host and the original HTTPS Origin. Keep the relay endpoint loopback-only when using the local forwarding helper. Do not cache API responses. No change to the market publisher or its Telegram channel is required.
4. Restart Streams. Check [release metadata](https://streams.axo.vision/api/release) for 0.3.35, the expected commit and no changed assets. Check `GET /api/pet/state` in a private window. The owner and pet must both be null. Open Pet and run Practice against bots. Use two different browser profiles with signed EVM wallets for an invitation test. The pilot has no stakes, token transfers or NFT writes.

An example Nginx location for this single service follows. Retain the existing rules for HTTP and event streams.

```nginx
location = /api/pet/arena {
    proxy_pass http://127.0.0.1:43187;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header X-Forwarded-Proto https;
    proxy_read_timeout 180s;
}
location = /api/raids/telegram { return 404; }
```

## Enable only the AXO discussion group

Raid Room is off by default. It does not infer a discussion group from the trading-alert channel.

- Reuse the VPS secret `AXO_TELEGRAM_BOT_TOKEN`. Set `AXO_RAID_CHAT_ID` to the confirmed numeric ID of the intended AXO discussion group. Grant the bot administrator status and the ability to post and edit its own messages. Telegram [requires admin access for reliable member checks](https://core.telegram.org/bots/api#getchatmember).
- Generate a private random `AXO_RAID_WEBHOOK_SECRET` of at least 32 URL-safe characters. Use the same value only in the trusted receiver and Streams. Do not use the Telegram token as the relay secret. Set `AXO_RAIDS_ENABLED=1` for both. Run `pnpm run raids:check` to check the bot, exact destination and permissions without sending a message. Confirm the group name before opening the pilot. Restart the affected services.
- On the same VPS import `createRaidForwarder` from `work/axo-raid-forwarder.mjs` into the bot's existing authenticated update handler. Construct it once and await it with the original Telegram Update. Never accept user-supplied JSON as a Telegram update. Keep unrelated traffic on its existing route. Do not replace the webhook or add a second getUpdates consumer. The integration uses [Telegram deep links](https://core.telegram.org/bots/features#deep-linking) for private pairing.

```js
import {createRaidForwarder} from './work/axo-raid-forwarder.mjs';
const forwardRaid = createRaidForwarder();
// Within the existing trusted update handler, ahead of the generic /start handler
if (await forwardRaid(update)) return;
```

If the bot is on another host, use an authenticated private route to the same endpoint, restricted to that host. Supply the shared secret in the X-Telegram-Bot-Api-Secret-Token header. Preserve Telegram update IDs. Never log private codes, full bodies or cookies. Do not expose a generic relay to browsers.

## Walk through the first round

1. Open Raid Room, choose Link Telegram and press Start in the bot DM. Enter the private six-digit code back in the same browser within five minutes. Five attempts are allowed. The room session lasts eight hours. Membership is checked again for changes. Participation uses a pseudonym in the room.
2. Any verified member can join. A host must additionally prove EVM wallet ownership and pass a fresh exact-token check of at least 1,000,000 AXO. Open a 10-minute round and review the group name before selecting **Start & post**. A round gets one announcement. Attendance, progress and closure update the existing message. Never retry an unconfirmed first send blindly. Check the original group first.
3. From a second member's account, join via the Telegram button, open Streams, take a role and submit work. Another member can add a note. Verify the group sees counts and the title only. Notes and links remain in the room. Finish or wait for the recap.
4. For Fox Hunt, bring a public question from X. Duplicate post IDs are rejected. Only one person can lead a draft. Users decide individually whether a reply is useful. No automated X posting, mass replies, engagement quotas or social rewards.
5. The bot supports `/room`, `/raid`, `/foxhunt`, `/found <X URL> <question>`, `/wrap raid`, `/wrap hunt`, and administrator `/pause` and `/resume`. Pause closes open rounds. The three navigation commands are limited to one response each per minute. Commands depend on the trusted receiver forwarding those messages. Anonymous admin posts do not establish identity.
6. Disable the pilot by setting `AXO_RAIDS_ENABLED=0` and restarting both processes. This leaves market alerts on their existing settings. Changing the bot token or target changes the room identity. Archive the private room state before reconfiguring.

## Pet and Arena pilot rules

- Guests can practice and save on this device. A signed wallet starts a separate server profile. Guest data is never imported as verified progress. The Passport tab reads the same verified Hatchery session used by Streams, with separate consent for native Hatchery sign-in.
- Companions have six looks, ten play levels, care, rest and a daily tactical question. Three distinct project feeds per UTC day earn 20 play XP each. Each routine earns 5 play XP daily. The first active multiplayer match earns 10 play XP daily when at least two players are active for 30 simulation ticks each. No XP for market direction, engagement, spending or winning. All looks and eight wardrobe slots are cosmetic. The [original Hatchery](https://axo.pet/hatchery) owns verified level and NFT state. The [original Arena](https://axo.pet/arena/) remains available.
- Pet uses the same five chain samples as the Trading Desk. It accepts a positive measured price, liquidity or rolling one-hour volume on a fresh exact pool. Unknown, changed or excluded readings cannot be fed. A member can share a direction call with the Hatchery tab. Public tallies omit wallet identities, group by UTC hour and can be unshared. Comparisons use the same chain, token, pool and metric at 60–70 minutes after the call. A missing reading stays ungraded. The last 42 calls remain in the personal log. Only shared calls from the last day are tallied. A direction match does not establish a profitable trade.
- Tidefall supports 2–4 signed wallets per private room, two lives, 90 seconds and a shrinking reef. Pulse knocks opponents back. Damage increases knockback. Remaining lives, knockouts and then lower damage break a tie. Movement uses WASD or arrows, Space pulses, J jumps and Shift dashes. Touch buttons support simultaneous presses. Refresh and rejoin within 15 seconds after losing a live connection. Rooms are in memory for up to ten minutes, so restart between events. Completed matches close after 90 seconds. Private links grant a seat only to a signed wallet. Keep them within the test group.
- The daily turn-based duel and live Tidefall are separate modes. All battle outcomes in signed play are computed on the server. NFT minting, gear transfers, real rewards, tournament brackets and migration of the existing AXO.pet service are outside this pilot.

## Verification

Run `pnpm run test:community-rooms` without a running server. With port 43187 free, run `pnpm run test:pet-live-browser` for a two-wallet Chrome match against the isolated loopback fixture. Then start the local dashboard with outbound posting disabled and run `pnpm run test:community-rooms-browser`. All bot checks in those tests use a mock. Live relay and reverse proxy behavior must be checked on the actual VPS before inviting the community.
