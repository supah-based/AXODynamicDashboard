# AXO Streams 0.3.34 · Telegram momentum alerts

This release replaces the Telegram posting rules in 0.3.31 through 0.3.33. It leaves trading, private alerts and the dashboard's AXO project score unchanged.

## OpenClaw deployment

1. Install the complete main revision, including the 20 JPEGs under `outputs/axo-telegram/`. Keep the private runtime directory and `private/telegram-reports.json`. Run only one publisher for the destination. Earlier posts and pending delivery reservations count toward the cap. No key change or database migration is needed.
2. Keep the existing private bot configuration and `AXO_TELEGRAM_ENABLED=1` for the live service. Leave public trade sampling enabled for the large-buy path. Community summaries remain disabled. The new rules use existing public data providers. Missing X data only removes the announcement bonus.
3. Run `node work/test-telegram.mjs`, `node work/test-telegram-policy.mjs`, `node work/test-telegram-setups.mjs` and `node work/test-for-you.mjs`. They simulate delivery. As the service user, run `npm run telegram:check` to check the destination and permissions without publishing.
4. Restart only the Streams service. Verify [the release](https://streams.axo.vision/api/release) shows 0.3.34 and the deployed commit. After the first successful scan, [Telegram status](https://streams.axo.vision/api/telegram/status) should show `ready`, a recent `lastScan`, `policy.maxPer24h` of 40 and `threshold` of 80 or 85. Check `posted`, `decision` and `quietUntil` before investigating a quiet channel. Price history warms up after restart.
5. To pause, set `AXO_TELEGRAM_ENABLED=0` and restart Streams. Keep publishing paused during rollback to prevent earlier rules from resuming.

## Channel rules

The channel targets **three qualified posts** per rolling 24 hours. The minimum evidence score is **80/100** while fewer than three posts have been delivered, then **85/100**. The limit is **40 posts** in any rolling 24 hours. Posts are at least 15 minutes apart. The same token on the same chain can appear only once per rolling day, even across pools or different setups. There is no catch-up queue. A quiet day can have zero posts.

Each candidate needs current two-sided trading, at least $75,000 in liquidity and $75,000 of reported 24-hour volume. In five minutes it needs at least $2,000 turnover, 14 trades, three sells and 55% buys. Volume must run at least 1.4× and trade count at least 1.2× the earlier pace. Compare the latest five minutes with the prior 55, removing the overlapping five minutes. Where an hour is unavailable, compare two separate five-minute observations of the same pool from the same source. Reject weak baselines, price conflicts, flagged risks, promoted projects, known high concentration and stale execution evidence.

The shared research queue can prepare evidence on a first move with at least 2× volume, 1.5× trades and 60% buys. That step cannot publish. Before delivery the reporter checks the current evidence again after preparing the linked project page.

| Setup | Additional evidence |
| --- | --- |
| Breakout holding | Two observations 0.1–6% above the earlier high, a prior range no wider than 15%, positive hourly movement and no more than a 1% retreat between the two readings. |
| Dip recovery | A 15–65% decline from a local peak or over 24 hours, two successive price rises after an observed low, a 2–12% recovery from that low and at least 58% buys. |
| Holder growth | At least five more holder addresses and 0.15% growth, at least 60% buys, a prior range no wider than 6%, price within 5% of the low and hourly gains at most 8%. |
| Large public buy | An estimated $25,000 or more, exact transaction and token-receipt checks, at least $250,000 in liquidity, three other buying addresses and follow-through after sampled sales of at least 10% of the original buy. The [full transaction rules](OPENCLAW_RELEASE_0.3.33.md) still apply. |
| Reviewed momentum or recovery | A current, aligned full strategy review, sustained volume acceleration across three observations, positive hourly price movement and a valid reference and floor. Existing negative comparisons still veto these signals. |

Short-window setups use at least five same-provider observations spanning at least six minutes. No gap may exceed 12 minutes. They require a fresh on-chain token check and comparable pool liquidity down no more than 2%. They can qualify before 60 hourly candles exist. The short-window and large-buy scores reward confirmed evidence, acceleration, buy participation, liquidity, proximity to a reference level, holder growth, persistence and a dated catalyst. They are separate from the full hourly strategy review. Posts show the measured price move, modeled break-even move and level to reassess.

Holder counts measure addresses. The reporter prefers comparable GoPlus readings around one hour, then 24 hours, then an exact short interval. It labels missing trends. A fresh exact launchpad graduation or a recent announcement from the project's linked X profile can add up to three points. A project statement remains a claim by that account. Volume, announcements and dollar price alone cannot qualify.

## How to evaluate the thresholds

Research on [intraday crypto momentum and reversal](https://ideas.repec.org/a/eee/ecofin/v62y2022ics1062940822000833.html) and [liquidity differences across cryptocurrencies](https://ideas.repec.org/a/eee/finana/v78y2021ics1057521921002349.html) motivates separate checks for continuation and recovery. The numeric settings are initial hypotheses for AXO's pool sample. No score represents a probability of profit.

- `paper30d` measures delivered alerts. `sampled30d.byScore` separately records the first observed crossing per token and rolling day of 75, 80, 85 and 90. If a setup strengthens later, use the later price at that cutoff. Compare `last24h`, `count` and the one-hour and six-hour results. The groups overlap. A candidate at 90 can also count at lower cutoffs. The bounded sample covers up to 3,000 checked observations over 30 days and depends on data availability and research capacity.
- `sampled30d.byKind` evaluates each kind of setup at its first 80+ crossing. With at least ten resolved observations across five tokens and three UTC entry dates at either horizon, a nonpositive mean or median, at most half positive results or under 70% coverage pauses that kind. New paper observations continue during a pause. A category can resume as the rolling evidence changes.
- Each result uses the first fresh price from the original pool and provider within ten minutes after the horizon. Missing and pending outcomes remain separate. Compare the mean, median, worst observation and coverage together. The model includes 0.1% fees and 0.5% slippage per leg plus simulated taxes or a 2% allowance per leg for token quotes. Gas and actual execution are unknown. A token quote cannot establish a fill through that pool. No trades are placed.
