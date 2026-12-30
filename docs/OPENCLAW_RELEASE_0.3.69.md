# AXO Streams 0.3.69 · Raids rollout

This release includes the standalone Raids and Arena updates through [0.3.68](OPENCLAW_RELEASE_0.3.68.md). Deploy the complete release on the Streams VPS. The AXO community room and third-party project registrations have independent switches.

## Update

1. Record the running commit and back up the persistent private runtime, environment, bot handler and reverse proxy configuration. Preserve Telegram sessions and the lock history, X grant encryption key, projects and pending drafts. Never publish private state. Use a clean checkout of the reviewed main commit, Node 24 and `pnpm install --frozen-lockfile`. Preserve any local modifications separately. Keep the existing runtime path and run a single Streams writer.
2. Run `pnpm run test:project-raids` and `pnpm run test:raid-services` where Chrome is available. These suites simulate Telegram, wallets, GemPad and X. Deploy both work and outputs including the new Arena assets. Retain the existing websocket and dashboard proxy rules.
3. Pass through `/raids/`, query strings, cookies, original host, HTTPS origin, `/api/raids/` and [all Raids assets](OPENCLAW_RELEASE_0.3.68.md). Block public access to the exact path `/api/raids/telegram`. Do not cache APIs or log authorization parameters, codes or request bodies. Keep the service loopback route available to the VPS bot.

## Enable Telegram

- Use the existing bot credential as `AXO_TELEGRAM_BOT_TOKEN` in Streams. Set `AXO_PUBLIC_ORIGIN=https://streams.axo.vision` and `AXO_RAID_LOCK_AMOUNT=5000000`. Keep the existing Alchemy key in the server secret store.
- Set `AXO_RAIDS_ENABLED=1`, `AXO_PROJECT_RAIDS_ENABLED=1`, the operator-confirmed `AXO_RAID_CHAT_ID`, and the same private `AXO_RAID_WEBHOOK_SECRET` on both Streams and the existing Telegram receiver. Use a dedicated random 32–256 character URL-safe value. Reuse an existing valid relay secret. Never use a bot token as the relay secret.
- Call `createRaidForwarder()` from `work/axo-raid-forwarder.mjs` once at bot startup. In the existing authenticated update handler call `if (await forwardRaid(update)) return;` before the generic start handler. [Integration example](OPENCLAW_RELEASE_0.3.35.md#enable-only-the-axo-discussion-group). Preserve all other bot functions and the publisher. Use only one receiver. The helper connects to Streams on loopback port 43187.
- Run `pnpm run raids:check` with the Streams service environment. It checks the bot, exact AXO destination and admin rights without posting. Verify the name and chat type. If the check fails, leave the AXO pilot disabled until the permissions or destination are fixed. Every external community adds the bot as admin and verifies its own chat during setup. Project registrations cannot use AXO’s designated chat.
- Enable hosted [X Studio](PROJECT_X.md) only with the approved confidential OAuth app, stable encryption key and exact HTTPS callback. A missing app should leave X disabled while Telegram remains usable. Each project manager authorizes their own X account and approves each post.

## Verify the running release

Restart between matches. Confirm the following on the public domain and, if needed, compare with the loopback server.

- `/api/release` reports 0.3.69 and the deployed Git commit. `/raids/` serves AXO Raids and `/raids/?projectRaid=new` opens the application. Check the Streams and Arena links.
- `/api/raids/state` reports enabled and unpaused for the pilot. `/api/raids/projects` reports enabled and a lock amount of 5000000 on chain 4663. `/api/raids/projects/x` reports enabled and shared only if the hosted OAuth app is configured.
- Verify pilot and project pairing in the bot’s private chat with consenting test accounts. The pilot and project codes are separate. Check that the selected project’s admin and bot can post using **Check Telegram**. This preflight sends no message. Treat untested integrations as unverified. Do not send public test posts, create locks, or perform wallet transactions as part of deployment.
- Follow [Project Raids](PROJECT_RAIDS.md) for the application, cooldown, member and manager flows. Confirm each Telegram destination with its manager. Publishing on X requires approval of the exact text, image and account. Report the deployed SHA, verification results and remaining setup without any credentials.

For rollback disable the affected flags in both processes, restore the previous release and restart. Preserve the current lock and delivery ledgers. Reverting those files could reuse a consumed lock or repeat a message. Never replay a delivery with uncertain status.
