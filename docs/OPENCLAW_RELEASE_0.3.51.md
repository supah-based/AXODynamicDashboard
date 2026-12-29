# AXO Streams 0.3.51 · Arena combat and knockouts

## Try a round

Open `/pet/#battle` and start practice. The fight guide lets you set the opponent to Static and the speed to ½×.

- Tap Attack after the first or second hit to queue the next strike. Hold Attack to run through the three moves. Press Skill or Ultimate during a confirmed link to branch. Check cooldowns and aim before committing.
- Start close to a fresh rival. Connect with Lift, then jump forward and attack to meet them in the air. Continue the string to drive them down. On keyboard use C, then J with a direction and Space. On a controller use LT, then left stick, A and X.
- Switch to Spar. Misses, blocks and dodges can stop a sequence. Greater damage can push a rival beyond reach. A newly queued move still waits for the fighter’s legal timing.
- The deciding ring-out replay holds on the actual contact point and tracks the launched fighter. Skip returns to results. Reduced motion bypasses the cut. Unassisted falls receive no attack credit.
- The animated crowds, older figures below the ring and crowd audio are gone. Player reactions, watching other cup rounds, environmental sounds and the pet entrance and victory routines remain.

## Rollout

1. Preserve existing settings and player data. Let matches finish. Restart Streams with the matching room code, Pet modules and styles. Invalidate cached Pet HTML, JS, MJS and CSS, including the removed `/pet/stands.js`. No keys or database changes are needed.
2. Check `/api/release` for 0.3.51. Load the Pet embed and full Arena with a fresh browser session. Confirm the old spectator module is no longer requested. Check a ground combo, a skill branch, an air pursuit and a replay at phone and desktop sizes.
3. Test a shared bout and rematch with two clients. The server still settles damage, cooldowns and results. Match XP, entry fees and wallet logic are unchanged.
4. To roll back, restore client and server from the same previous release together and clear the Pet cache.

## Regression checks

Run `node work/test-pet-combat.mjs`, `node work/test-pet-animation.mjs` and `node work/test-pet-acting.mjs` for combat, replays and poses. The Chrome suites cover controls, audio and renderers. Run `node work/test-pet-live-browser.mjs` with port 43187 free for the isolated signed multiplayer test.
