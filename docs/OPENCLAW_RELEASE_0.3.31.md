# AXO Streams 0.3.31 • For you and Telegram

## Personal dashboard

Open **Home → For you → Customize**. Choose Balanced, Scalps, Launches, Rebounds or Swing, preferred chains, and zero, one or two discovery slots per five cards when outside matches exist. You can make this your Home view. Use **Re-rank** to refresh the order deliberately. The chain filter takes priority over preferences.

- This tab ranks current, active pools using AXO score, available conviction, style fit, Watchlist, favorites and preferred chains. The labels explain what brought a project forward. Known restrictions, warnings, promoted pools and stale readings are filtered out. Some remaining projects have incomplete checks. Personalization leaves scores, paper results, risk controls and trade approvals unchanged.
- The briefing shows up to three distinct pools from up to 30 dated changes over the last day. With learning active, it uses the most recent recorded visit or interaction before this page load if that was more recent. Coverage depends on comparable observations in the sample.
- Guests save manual choices in the current browser. Signed holders use their private workspace across devices. Activity learning requires Learning, AXO memory and the dashboard activity setting. It uses up to 80 retained events over 30 days, weighting chain and tool visits half as strongly after a week. Disable **Use recent activity and alert feedback** to use manual preferences alone.
- Frequent tools get shortcuts. Marking alerts useful or noise adjusts inbox order when learning is active. Alarms, contract changes and falling liquidity get priority. Extra unmuted alerts remain accessible. Notification triggers and trading permissions stay unchanged.

## Release and verification

Deploy frontend and server together from main. Back up the current release, keep the production environment, database and private runtime directory, and restart only the Streams service. Use one publishing instance per channel. This release adds no dependency, database migration or separate scheduler. Verify that `/api/release` reports 0.3.31 and that the dashboard serves the For you tab.

On an isolated test server on port 43187, run `npm run test:personalization` with Chrome available. The tests simulate wallets and Telegram responses. They cover mobile and desktop, opt-in and withdrawal, late wallet responses, exact project links, permission failures, rate limits and restart deduplication. No live posts are made during tests.

## Telegram setup for OpenClaw

1. Keep `AXO_TELEGRAM_ENABLED=0` and `AXO_TELEGRAM_COMMUNITY=0` initially. The rest of Streams runs independently of the bot.
2. Confirm the intended destination with the channel owner. The existing profile links to `@AXO_RH`. This is an example, with no built-in destination. Add the bot as an administrator with [permission to post messages](https://core.telegram.org/bots/api#chatmemberadministrator). A numeric channel ID starting with `-100` also works.
3. Put `AXO_TELEGRAM_BOT_TOKEN` and `AXO_TELEGRAM_CHAT_ID` in the private Streams service environment. Keep the token out of Git, logs, screenshots, command arguments, browser code and chat. Run `npm run telegram:check` with the same environment and runtime directory. It only calls [getMe](https://core.telegram.org/bots/api#getme), [getChat](https://core.telegram.org/bots/api#getchat) and [getChatMember](https://core.telegram.org/bots/api#getchatmember). Look for `ok: true` and `posted: false`. Resolve missing credentials or failed verification before enabling delivery.
4. To start public market reporting, set `AXO_TELEGRAM_ENABLED=1` and restart Streams. After the next successful market scan check `/api/telegram/status` for `ready`. The process verifies permissions again every 15 minutes and records the numeric destination in its private history. A changed identity behind the same handle stops publishing. The first [message](https://core.telegram.org/bots/api#sendmessage) waits for a qualifying event. Check `lastSent` and the channel to confirm actual delivery.
5. For optional activity summaries, also set `AXO_TELEGRAM_COMMUNITY=1` and restart. In **Profile → My private workspace**, each signed user must enable public community contributions and separately opt in to anonymous Telegram totals. Withdrawing either consent stops future inclusion. Published messages remain in Telegram.
6. To pause all delivery, set `AXO_TELEGRAM_ENABLED=0` and restart Streams. Preserve `private/telegram-reports.json` in the runtime directory during deployments so the publisher remembers recent reports.

## What reaches the channel

- Public pool reports use dated changes of at least 20% in price, 25% in liquidity or 70% in rolling 24-hour volume, in either direction. They require a matching source, chain, token and pool, a current observation within three minutes, at least $50,000 in liquidity and $25,000 in 24-hour volume, and a move still visible in the same direction. Screened setups entering review with at least 75 conviction can also qualify.
- Chain reports cover changes of 30% in DEX volume, 12% in USD TVL or 8% in stablecoin supply. Both readings must be at least $1 million. Changes use observations up to 24 hours apart and must be reported within ten minutes of the newer observation. Infrequent sources can miss this window. These are snapshot changes and cannot establish net inflows.
- Links open public project or chain views. There are no Telegram commands, signing requests, automated orders or profit guarantees.
- The optional digest counts distinct consenting accounts per activity category in the previous completed UTC hour. It only includes explicitly published interest, watch signals, likes and sourced notes after opt-in. Categories with fewer than five accounts are suppressed. The report excludes private actions, account identifiers, note content, balances, holdings, wallet addresses and trades. It is eligible during the first half of the next hour and yields to market alerts.
- The publisher allows one message per ten minutes, at most four per hour and 24 per rolling day. Repeat market topics in the same direction are suppressed for two hours. It reserves a slot before delivery so a lost response cannot cause duplicate posts. Explicit [Telegram rate limits](https://core.telegram.org/bots/api#responseparameters) release the slot and pause delivery for the requested interval. Reports can be skipped under load. This is a curated feed.
