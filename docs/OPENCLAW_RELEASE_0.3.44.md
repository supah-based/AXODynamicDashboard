# AXO Streams 0.3.44 · Pet arcade

[Open Battle](https://streams.axo.vision/pet/#battle), choose a pet, pick a game and start **Practice** or send a private invitation. The same choice follows your pet into the den and daily duel. Changing fighters keeps its lineage, name, care and XP. Finish any active daily duel before changing fighters.

## Three new pets

| Pet | E · Pet move | F · Ultimate | Try this |
| --- | --- | --- | --- |
| Penguin | Ice Slide | Cold Storage | Aim toward a retreating rival and slide in from a few steps away. |
| Capy | Zen Reserve | Chill Yield | Recover up to 45 guard and launch a nearby attacker. |
| Bandit | Loot Swipe | Dumpster Dive | Take a temporary power-up from an unguarded rival. The remaining time carries over. Use R for a returning throw. |

The eight pets now have 48 combinations with the six lineages. All three new fighters support HD, Ink and 3D. [Art sources and build notes](AXO_PET_ARCADE_ART.md)

## More room and better landings

- Candle Climb, Hot Wallet and Launchball have 12% more horizontal space than in 0.3.43. Platform heights and goal sizes stay the same. Look for the lime edges, pink stripes and hooded AXO crest.
- Duel, Free for all, Rug Pull, Bag Rush and Diamond Hands start with a ring radius of 6.7, up from 6. The final radius remains 3.4.
- Tap J to jump. A short grace period lets you jump just after stepping off a ledge. An early tap can carry into landing. In platform games, tap ↓ on a deck to drop one level or after the peak of a jump to fall faster.
- Candle Climb marks the next target two seconds early. Current scoring stays on gold. Hot Wallet passes the next fuse to another surviving pet. Launchball has quicker shots and bots lead the ball.

## Rollout and checks

Let existing rooms finish. Update the server, Pet scripts, styles and WebP files together. Restart Streams and refresh cached scripts. No new settings, data migrations, entry fees or payouts are involved.

- Run `pnpm test:pet-live-browser` with port 43187 free for the isolated signed multiplayer fixture.
- Run `pnpm test:pet-combat`, `pnpm test:pet-animation`, `pnpm test:pet-field`, `pnpm test:pet-sky` and `node work/test-pet.mjs`.
- With the local server running, run `pnpm test:pet-stickers`, `pnpm test:pet-rig`, `pnpm test:community-rooms-browser` and `pnpm test:release-routes`.
- Optional balance check with `node work/test-pet-combat.mjs --balance`. Across 4,032 simulated duels, the average round took 21.2 seconds. Runner led at 62.8% and Frog trailed at 43.7%. Check these two with human players before adjusting damage or cooldowns further.
