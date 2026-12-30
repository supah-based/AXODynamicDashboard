# AXO Streams 0.3.68 · Raids and Arena

## AXO Raids

Open **Raids** next to **Arena** in Streams. Narrow screens use a megaphone. The community section at `/raids/` loads independently of the trading desk. Overview, Raids, Fox Hunt, Recaps, Events and Polls share navigation with the Projects, X Studio and PACKT tools.

- **Streams** returns to the last stream opened from the dashboard in the same tab. Browser Back and Forward work between Raids views.
- Project invitations, bot buttons, X authorization results and pet quests link into the section. Old `/?room=raid`, `/raid-room/` and `/raids` links redirect with their relevant project, activity or round parameters.
- Existing signed wallet sessions are reused. New standalone sign-ins use an injected EVM wallet. For other providers, sign in through Streams and reopen Raids. Disconnect ends the shared session. Existing holder, Telegram membership, GemPad and project permissions continue to apply.
- No new credentials, token thresholds, posting permissions or automated external actions are introduced.

## Arena

- The drawn combatants pick up light from charged moves. Traveling rings and filaments follow beams. The nine power-ups, collectible markers and countdowns have distinct animation cues. Reduced motion is supported.
- Stage updates include reactive platform lighting, atmospheric depth, lanterns and cloth, detailed Launchball nets and a corrected Rugfall danger display during the countdown.
- Four original sounds were generated with Sound for this release. The plasma and glass impacts are trimmed to their attacks. Cavern and rooftop ambience is filtered and crossfaded into two seven-second loops. The two stereo WAV files are local game assets, loaded after interaction. The existing effects, ambience and mute controls remain in effect.

## Rollout

1. Deploy server, browser modules and both WAV assets together. Pass `/raids/` and its assets through to the Streams server, preserving query strings. Restart Streams between matches. No data migration is needed.
2. Check `/raids/`, `/raids/login.js`, `/raids/main.css`, `/pet/arena-strikes.wav` and `/pet/arena-places.wav` for HTTP 200 and correct MIME types. Visit a legacy Fox Hunt link and confirm that it opens the Fox Hunt tab.
3. For local checks run `node work/test-raid-services-browser.mjs`, `node work/test-raid-room.mjs` and `node work/test-project-raids.mjs`. With a local server running, run `node work/test-pet-browser.mjs` and `npm run test:arena-browser`.
4. The local tests cover simulated wallets, Telegram and X responses. After deployment verify a real existing session and bot links without publishing any test announcements. Check the mix and touch controls on a phone.
