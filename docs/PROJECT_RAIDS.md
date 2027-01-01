# AXO Raids for project teams

[Set up Raids](https://streams.axo.vision/raids/?projectRaid=new) for a Telegram group or channel with one active **5,000,000 AXO** lock for **30 days** on Robinhood. The project manager owns the lock. Members qualify by holding the project’s token. Streams verifies the lock on GemPad and never controls the funds.

## Manager setup

1. **Project** — Sign in with the EVM wallet that will own the AXO lock. Use the browser wallet or WalletConnect. Telegram users can open the same room in a wallet browser or copy its public link. Sign in again in the new browser. Enter the project name, supported network and token contract. Check the returned token symbol and exact address. This is a read of the contract, without a token approval or transfer.
2. **Telegram** — Select **Get a Telegram code** and start a private chat with the bot shown in the wizard. Verify your admin account with the six-digit code within five minutes in the same wallet session. Use **Add to group** or **Add to channel** to make that bot an administrator. Both you and the bot need [posting permission in channels](https://core.telegram.org/bots/api#chatmemberadministrator). Enter a numeric chat ID, primary public @username or [Telegram message link](https://core.telegram.org/api/links#message-links). The browser reads the [destination ID](https://core.telegram.org/api/bots/ids) locally. Invite links are unsupported. **Check Telegram** verifies the exact chat and [admin roles](https://core.telegram.org/bots/api#getchatmember) without publishing. The AXO pilot chat and other registered destinations are reserved.
3. **Rules** — Choose the holder threshold and member cooldown. Members must hold **more than** the threshold. Supported project token networks are Robinhood, Base, BNB Chain, Arc and Ethereum. Choose **Check setup**. The server verifies admin and bot permissions, the token, threshold, destination availability and Robinhood GemPad reader. Review the results before continuing. The draft lasts 24 hours. Recheck a restored or stale draft. During the setup-only pilot, stop here.
4. **AXO lock** — Choose **Review new lock** in Raids to [simulate the GemPad deposit](PROJECT_LOCK.md). Review the costs, amount and connected owner. Confirm the exact approval if needed, then review the unlock time and sign the lock separately. For an existing eligible lock, use **Find my locks** or enter the numeric ID. Never submit another deposit while the first is pending.
5. **Activate** — Review the project token, destination name and numeric ID, threshold, cooldown, lock ID, amount and unlock time. **Activate AXO Raids** rechecks eligibility and permanently associates that lock ID with the registration. Each chat can have one live registration. Activation publicly lists the project name, network, token, symbol and threshold. It verifies control of the chat without certifying a brand. Activation sends no Telegram announcement. Share the room link with members when ready.

## Project rooms

The [community directory](https://streams.axo.vision/raids/?raidTab=projects) separates the AXO pilot from third-party rooms. Search by token, name, chain or contract. The AXO total is the sum of last-verified registered amounts through each recorded expiry and includes paused projects. These are historical checks. Confirm current access from the room. Contributors count once per project using the linked Telegram identity. Seven-day counts include only confirmed deliveries. No rank or check earns a reward.

Managers can add a logo, banner and tagline, check bot permissions, refresh an extended lock before expiry and see a reminder in the last seven days. Images are cropped locally and sent as JPEGs. Use images you have permission to publish. The eligibility count shows the most recent result for each of up to 5,000 members who checked in the last seven days. It does not estimate total token holders.

Members with verified access can see upcoming events and polls, recent discussions and room-specific aliases for the top five contributors. A manager can feature up to three confirmed posts as room campaigns. Each ends within 24 hours or sooner at lock or history expiry. Featuring or ending a campaign only changes the room. It never republishes a message.

In **Manage project**, the original signed wallet and Telegram administrator can copy the room link, edit the threshold and cooldown, pause submissions or recheck an extension of the original lock if the destination has no replacement registration. Rule changes apply immediately, including to recent post history. Pausing preserves messages and keeps the GemPad lock intact. The chat and project token are fixed. A new registration needs a different lock ID.

**Optional X Studio** — Choose **Connect X account** for [X Studio](PROJECT_X.md). The selected project follows you to the X account connection and back. Set a higher contributor threshold than the Telegram threshold. Eligible members submit text with an optional image for manager approval. Members never receive X credentials.

## Member flow

Open the project link, verify the wallet that holds the project's token and link the Telegram account that belongs to the chat. Each post rechecks the account, membership, manager and bot roles, active lock and token balance at a recent pinned mainnet block. Balance must be strictly greater than the threshold. Smart contracts provide their own balance reporting. This gate establishes neither token quality nor unique human identity.

Paste an X status link, review the destination and confirm explicitly. The bot shares one optional discussion card with the canonical status and project links. There are no automatic X actions, engagement quotas or XP rewards for likes or reposts. Follow [X's authenticity rules](https://help.x.com/en/rules-and-policies/authenticity). Neither the existence nor the content of an external status is verified. Telegram admins retain moderation control.

A destination allows eight posts in 24 hours, ten minutes apart. The project sets a member cooldown of 1–10,080 whole minutes, measured from the last submission by either the wallet or the linked Telegram identity. The default is 60 minutes for new and existing projects. The ten-minute channel spacing always applies. The eligibility check displays the next available posting time when limited. Duplicate status IDs are blocked for seven days within the room. A durable reservation precedes sending. If delivery is unconfirmed, check the chat before any manual follow-up. Streams never automatically resends.

## Operator setup

Keep one Streams process responsible for private state and sessions. Back up the entire private directory securely. The default project registry, `private/raid-room.json.projects.json`, contains private wallet, manager, destination and post records. Serve only filtered API responses. Keep consumed lock IDs and delivery history across updates.

### 1. Configure the bot and feature flags

- In the Streams secret manager, set `AXO_RAID_TELEGRAM_BOT_TOKEN` to the dedicated bot token. The aliases `RAID_TG_BOT` and `raid_tg_bot` also accept a full Telegram token. Use just one. The primary variable takes precedence, then the uppercase alias, then the lowercase alias. A username alone in an alias does **not** configure a token. If no dedicated token is selected, Raids uses `AXO_TELEGRAM_BOT_TOKEN`. An invalid primary token or malformed token-shaped alias with a colon disables Raids instead of silently switching bots. The separate market publisher keeps its existing credential.
- Set `AXO_RAID_BOT_USERNAME` to the expected bot username, with or without `@`, to pin both pilot and project traffic to the identity returned by `getMe`. Confirm the real username with the bot owner. This optional field cannot supply a token.
- Set a new random `AXO_RAID_WEBHOOK_SECRET` of 32–256 URL-safe letters, digits, underscores or hyphens on Streams and the **one** trusted update receiver for this bot. Keep it private and unique to that receiver. Never use a bot token as the relay secret.
- Set `AXO_PROJECT_RAIDS_ENABLED=1` on both services for managed projects. The AXO pilot uses the independent `AXO_RAIDS_ENABLED=1` flag and a negative numeric `AXO_RAID_CHAT_ID` on both services. Keep the pilot destination configured to reserve it. Each external project supplies its own chat through the wizard.
- Review [GemPad lock policy](PROJECT_LOCK.md). Leave `AXO_RAID_LOCK_AMOUNT` unset or set it to `5000000`. Set `AXO_PROJECT_RAIDS_SETUP_ONLY=1` to keep the pilot limited to setup checks. The token reader uses `AXO_ALCHEMY_API_KEY` or `ALCHEMY_API_KEY` when configured, otherwise fixed public mainnet endpoints. Serve Streams over HTTPS with `AXO_PUBLIC_ORIGIN` set to the exact public origin. Preserve cookies and the Origin header for `/api/raids/projects` routes and disable caching.

### 2. Connect the authenticated receiver

Deploy `work/axo-raid-forwarder.mjs` to the bot process already receiving Telegram updates. Initialize the forwarder once with that receiver’s numeric bot ID from its authenticated `getMe` call. Adapt the bot client call below to your library.

```js
import { createRaidForwarder } from './work/axo-raid-forwarder.mjs'

const me = await bot.getMe()
const forwardRaid = createRaidForwarder({ botId: me.id })
```

In the existing authenticated update handler, run `if (await forwardRaid(update)) return` before generic `/start` handling. Let unrelated updates continue normally. Keep the current webhook or poller and avoid a second consumer. The forwarder handles private [pairing links](https://core.telegram.org/bots/features#deep-linking) with `pr_` or `rr_` nonces, pilot commands and pilot callbacks. It skips unrelated private messages and chat history.

The receiver must authenticate Telegram updates independently. Never derive the bot ID from an incoming update, chat ID or request header. Dedicated mode checks both the relay secret in `x-telegram-bot-api-secret-token` and `x-axo-raid-bot-id` against the configured bot. A bot ID alone cannot authenticate a receiver. Legacy shared-bot deployments can still use `createRaidForwarder()`. Keep `http://127.0.0.1:43187/api/raids/telegram` on loopback and block that route on the public proxy. Keep secrets out of the browser, URLs and logs.

### 3. Verify before opening access

Run `pnpm run raids:check --dedicated` in the Streams service environment. It rejects shared fallback before contacting Telegram, then checks the bot identity and any configured username. If the pilot is enabled, it checks the exact chat, administrator status and channel posting permission too. Projects-only mode checks identity without requiring a pilot. Use `pnpm run raids:check` if you intentionally share the publisher bot. Neither command posts. Confirm the printed mode and username, then test pairing and **Check Telegram** separately. The CLI cannot verify the forwarder, individual project permissions, GemPad eligibility or X access.

Run `node work/test-raid-room.mjs` and `node work/test-project-raids.mjs`. Both suites use disposable state and mock Telegram. With consenting accounts in designated test chats, verify the original AXO pilot and Fox Hunt, another group and a channel, a wrong wallet, missing posting permission, transferred or expired lock, exact-threshold rejection, a higher balance, a concurrent duplicate and a lost response. Verify only the intended test chat receives the card. Do not put credentials, private wallet mappings or messages in a public report.

## Switching bots and rolling back

1. Finish active pilot rounds and reconcile pending or uncertain deliveries with the current chats. Disable each affected flag on Streams and its receiver, stop the single writer and take a protected backup of the private directory and host configuration.
2. Changing the bot token, including rotating it, or changing the pilot chat ID changes the pilot’s identity scope. A mismatch blocks access to the old `private/raid-room.json`. Review and archive the previous pilot file separately before starting an empty pilot store for a new scope. Never edit its scope or remove the private directory. Keep `raid-room.json.projects.json`, its `.x.json` and `.packt.json` siblings, encryption keys, lock records, cooldowns and delivery history in place.
3. Give the replacement bot admin and posting rights in the pilot and every registered destination. Install the updated forwarder on its receiver, rotate the relay secret and retire the previous receiver’s forwarding access. Restart both services with the intended flags, run the checks above and pair again. Keep affected features disabled if identity or permissions fail.
4. To roll back, disable the affected flags on both services and stop the writer. Restore the matching receiver, bot configuration and compatible pilot state. Preserve the latest project and delivery ledgers. Reconcile uncertain sends before reopening and never replay them automatically. Disabling project registration and posting leaves GemPad positions and unrelated services intact.
