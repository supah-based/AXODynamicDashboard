# AXO Streams 0.3.40 · Aerial combat and final knockout

Open [AXO Pet → Battle](https://streams.axo.vision/pet/#battle) and expand **Arcade moves** to see the selected fighter's air combo and counter. Practice against bots or host a private match. All five arcade games share the same combat rules.

## Community arcade

| Action | Keyboard | Touch |
| --- | --- | --- |
| Aerial combo | J and Space | Jump and hold Attack |
| Ground block | Hold Q or K | Hold Block |
| Dodge in place or in the air | Shift | Dodge |
| Directional dodge | Move and Shift | Direction and Dodge |
| Counter | Space during the gold prompt | Attack during the gold prompt |
| Pet special and lineage ultimate | E and F | Pet and Ult |

**Air combos.** Start close to a rival. Keep hitting the same target to launch, follow through in midair and spike back down. Jump during a ground chain to branch into an aerial strike. An airborne defender can dodge between hits. Landing ends the air chain.

**Defense.** A block drains guard over time and on impact. Release it to recharge. Running out of guard on impact briefly stuns the defender. Block or dodge within five simulation ticks of a hit to earn a counter. The prompt lasts about half a second. Only the original attacker can be hit, and cover or a retreat can foil the reply. A counter cannot start another parry loop. Dodge has a 1.2 second cooldown.

## Ending a match

The server keeps up to 32 recent simulation frames in memory near the end of a round. A deciding ring-out includes a compact record of two fighters in the settled result. Each client can watch the 2.36 second close-up or skip independently. A fall without a recorded finishing strike says **Ring out**. Normal stock losses, timeouts, objective wins without a last elimination, draws and disconnects do not start a replay. Playback cannot change scores, lives or XP. Reduced motion skips the replay, camera kick and knockout stamp.

## Moon Gate

Use **6** for Air dodge. It costs one energy, avoids the incoming hit and starts the aerial chain. Follow with **1** twice. A full block with **2** turns the next **1** into a counter for 24 base damage. Guard and Air dodge share a one-turn cooldown. A decisive hit slows down before the result appears.

## Rollout

Let active rooms finish. Update the server, Pet scripts and combat CSS together, including `work/axo-pet-finish.mjs`, which is served at `/pet/axo-pet-finish.mjs`. Restart Streams, refresh cached scripts and preserve the existing WebSocket proxy. Effects reuse the local sound bank. No new dependencies, keys, fees, wallet permissions or changes to XP.

Run `node work/test-pet-combat.mjs --balance` for the mechanics and the 1,440 bot matchups. The win rates describe these bots only. Run `node work/test-pet.mjs`, `node work/test-pet-field.mjs` and `node work/test-pet-animation.mjs` for room, map and pose checks. The browser checks in `work/test-pet-browser.mjs` and `work/test-pet-stickers.mjs` need a running local app. The separate `work/test-pet-live-browser.mjs` fixture needs port 43187 free for two temporary signed players.
