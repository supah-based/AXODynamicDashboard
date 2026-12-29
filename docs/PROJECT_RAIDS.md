# Project Raids · Telegram setup

Project Raids is an opt-in discussion feature inside the existing Raid Room. A verified project manager connects a channel or group, selects one project token and sets the posting threshold. A signed member can share a public X post with that community after fresh eligibility checks. The manager's AXO remains in the external GemPad lock. Streams has no spending, approval or withdrawal call.

## Host configuration

1. Keep one Streams process responsible for the private store and linked sessions. Back up the private directory securely. The record file is `private/raid-room.json.projects.json`. Serve its contents only through the filtered API. Preserve registration history to prevent reuse of consumed locks. The file contains private wallet, manager, destination and post details.
2. In the Streams secret manager set `AXO_TELEGRAM_BOT_TOKEN` to the existing bot credential and `AXO_RAID_WEBHOOK_SECRET` to the shared 32–256 character URL-safe relay secret. Set `AXO_PROJECT_RAIDS_ENABLED=1` for Streams and the existing Telegram update handler, independently of `AXO_RAIDS_ENABLED` and the AXO pilot group. [Review the GemPad policy](PROJECT_LOCK.md), including `AXO_RAID_LOCK_AMOUNT`, before enabling. The default is 5,000,000 AXO. The token reader uses `AXO_ALCHEMY_API_KEY` or `ALCHEMY_API_KEY` when configured. Without a key, it uses fixed public mainnet endpoints.
3. Deploy the updated `work/axo-raid-forwarder.mjs` to the process that already receives authenticated Telegram updates. Initialize `createRaidForwarder()` once and forward qualifying updates from that process. Preserve the existing pilot callback and command handler. Project pairing uses a private [Telegram start link](https://core.telegram.org/bots/features#deep-linking) with a one-use `pr_` nonce and six-digit code. No group history or arbitrary direct messages are forwarded. Do not start a second poller or replace the current webhook.
4. Keep `/api/raids/telegram` on loopback only. Block the public reverse proxy route and keep the relay secret out of URLs, HTTP access logs and the browser. Serve the dashboard over HTTPS, configure `AXO_PUBLIC_ORIGIN` to the exact public origin and preserve cookies and the Origin header for `/api/raids/projects` routes. Avoid caching these responses.
5. Exercise the flow below with consenting test accounts and a designated test chat before enabling public directory use. The automated test uses only loopback, disposable state, mocked wallet sessions, RPC replies and Telegram. It does not publish to any chat.

## Manager flow

- Open `/?view=compact-intel&stream=home&room=raid&projectRaid=new` and verify the wallet that owns the standard Robinhood AXO lock. Link the Telegram admin account using the private code within five minutes. Codes are scoped to this wallet session.
- Add the existing bot to the group, supergroup or channel with administrator status. Both the bot and the registering admin need publishing rights in channels. Telegram documents the admin requirement for reliable [membership checks](https://core.telegram.org/bots/api#getchatmember) and [channel posting permissions](https://core.telegram.org/bots/api#chatmemberadministrator).
- Enter the project name, Telegram numeric chat ID or primary public @username, EVM chain, project token contract and positive threshold. Supported project token chains are Robinhood, Base, BNB Chain, Arc and Ethereum. Only the manager's AXO lock is fixed to Robinhood. The signed project draft lasts one day. It verifies control of the Telegram destination, not ownership of a brand.
- Select an eligible GemPad lock from the optional owner lookup or enter the numeric ID. Registration verifies the lock again, permits one live project per destination and permanently consumes the association for this lock ID. An existing manager can recheck an extension of the original lock if no replacement registration has taken this destination. A new registration needs a different lock ID. Registration publicly lists the project name, network, token, symbol and threshold. The manager can copy the room link or pause submissions. Pausing never releases the external lock or deletes messages.

## Member flow

Open the project link, verify the wallet that holds the project's token and link the Telegram account that belongs to the chat. Each post rechecks the account, membership, manager and bot roles, active lock and token balance at a recent pinned mainnet block. Balance must be strictly greater than the threshold. Smart contracts provide their own balance reporting. This gate establishes neither token quality nor unique human identity.

Paste an X status link, review the destination and confirm explicitly. The bot shares one optional discussion card with the canonical status and project links. There are no automatic X actions, engagement quotas or XP rewards for likes or reposts. Follow [X's authenticity rules](https://help.x.com/en/rules-and-policies/authenticity). Neither the existence nor the content of an external status is verified. Telegram admins retain moderation control.

A destination allows eight posts in 24 hours, ten minutes apart. A wallet or linked Telegram account can submit once per hour in that project. Duplicate status IDs are blocked for seven days within the room. A durable reservation precedes sending. If delivery is unconfirmed, check the chat before any manual follow-up. Streams never automatically resends.

## Verification and rollback

Run `node work/test-raid-room.mjs` and `node work/test-project-raids.mjs`. Verify the original AXO pilot and Fox Hunt, another group and a channel, a wrong wallet, missing posting permission, transferred or expired lock, exact-threshold rejection, a higher balance, a concurrent duplicate and a lost response. Verify only the intended test chat receives the card. Do not put credentials, private wallet mappings or messages in a public report.

For rollback set `AXO_PROJECT_RAIDS_ENABLED=0` on both hosts and restart the affected services. Preserve the private registry and previous pilot configuration. External GemPad positions, the original AXO pilot and other bot services are separate.
