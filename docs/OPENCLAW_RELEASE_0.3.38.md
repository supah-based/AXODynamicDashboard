# AXO Streams 0.3.38 · Community arcade

Open [AXO Pet](https://streams.axo.vision/pet/#battle) and choose a fighter and fighting style. **Preview ultimate** plays a practice turn without changing energy, XP or the match record. Each of the five fighters can use all six styles. HD uses illustrated combat and movement poses in a 3D world. Ink and 3D show custom gear.

## Free games

Moon Gate keeps its daily turn-based duel. For real-time games use the arcade tiles or the game selector. Practice solo against bots without a wallet. To play with friends, sign in with a wallet, host a match, send a private invite link and wait for everyone to join before starting. The server verifies each participant and keeps the selected game, results and XP authoritative. One process must own the room for its lifetime.

| Game | Venue | Players | Lives | Objective |
| --- | --- | --- | --- | --- |
| 1v1 Duel | Launchpad 404 | 2 | 2 | Knock your rival off the launch pad. |
| Free for all | Tidefall | 2–4 | 2 | Stay on the reef as it shrinks. |
| Rug Pull | Launchpad 404 | 2–4 | 2 | Escape the red circle within 1.6 seconds or jump over the blast. |
| Bag Rush | Whale Tank | 2–4 | 4 | Collect seven coins. Tied pickups stay on the field. |
| Diamond Hands | Whale Tank | 2–4 | 4 | Hold the moving diamond alone for 12 seconds in total. Contested time is frozen. |

The last survivor wins in every game. At 90 seconds, objective progress comes first among survivors, followed by remaining lives, knockouts and least damage taken. An exact tie is a draw. Move with WASD or arrows, jump with J, dash with left Shift, pulse with Space and use F for an ultimate. Touch controls cover all five actions. Ultimates take eight seconds to recover, or two seconds after an interrupted windup.

Four preset cheers can be sent only inside a match, once every 2.5 seconds. A rematch needs every participant’s vote while connected. The room closes 90 seconds after a result. Qualifying participants get 10 play XP for their first eligible round each UTC day. At least two players must each provide active input for 30 simulation ticks. The games are free. Coins, XP, outfits and results have no payout, transfer or NFT effect.

## Exploring the 3D arenas

Choose a game in **Community arcade**, then **Tour 3D arena**. Drag the scene to orbit and change elevation, use the turn buttons to step by 45 degrees, or press **Play** to start practice on that map. The tour starts paused when the device requests reduced motion. A match always keeps the screen aligned with the controls after the opening camera move.

Launchpad 404 has rocket towers, gantries, spectator decks and launches. Whale Tank has coral, swimming fish and a whale in a gold chain. Tidefall has cliff shrines, lanterns and flowering trees. The buildings, platforms, moving props, creatures and water use Three.js geometry. The original panoramas wrap around the distant sky. Foreground towers move out of the way when the camera orbits. Moon Gate keeps its illustrated skyline behind a modeled staircase and trees.

### Movement

The arcade samples both the room's 15 Hz updates and the 30 Hz local simulation on the display clock. Stride follows distance. A change of life or new match resets the visual position. In HD each of five fighters has 18 poses, including two new steps, a low dash, rising strike, falling pose and dazed finish. Ink redraws the joints. The full 3D rig plants the feet, flexes knees and swings the arms and tail. The game decides hits and movement independently of animation and rendering speed.

## Terrain and power-ups

Host settings apply to the entire room and persist on rematch. The default **Power-ups & terrain** option adds six interactable objects to each stage. **Plain ring** keeps the objectives and shrinking rim while disabling those objects, the tide and the pickups.

- **Launchpad 404** has two high decks and two green jump jets. Step on a jet to launch or jump onto a deck to attack from above.
- **Whale Tank** has jump jets and a pair of drifting red bumpers. Bounce rivals into them or jump across.
- **Tidefall** has high decks, moving bumpers and a purple tide. The first warning comes six seconds in. After 1.8 seconds the wave crosses the ring, followed by another warning every 16 seconds from alternating sides. Take high ground, jump or time a dash.
- Each venue has two gold loot crates. Take cover behind one and hit it with two pulses or one ultimate. Crates can respawn in clear space before the last 40 seconds.

Collect items at ground level. Equally close players must break the tie before either can pick up an item. A timed pickup replaces the previous timed effect. A tonic can be used alongside one. All effects clear on losing a life.

| Item | Effect | Duration |
| --- | --- | --- |
| Gas rush | 40% faster running | 5 seconds |
| Cold wallet | Blocks the next hit or wave | Up to 7 seconds |
| Pump punch | Adds 48% knockback to the next attack | Up to 7 seconds |
| Dip tonic | Removes up to 36 damage points | Immediate |

### Design references

[Nintendo’s stage overview](https://www.smashbros.com/en_US/stage/index.html) and [item guide](https://www.smashbros.com/en_GB/item/) informed the changing hazards and situational pickups. [Brawlhalla’s platform notes](https://www.brawlhalla.com/news/new-skins-new-map-and-more-patch-3-55) and [mode guide](https://cms.brawlhalla.com/game/) informed the alternative routes and separate competitive and party rules. [Supercell’s mode notes](https://supercell.com/brawlstars/en/blog/release-notes/release-notes-february-2026/) informed the choice to limit power stacking. The layouts, art, timing and rules here are original to AXO.

[Riot’s Ascent design notes](https://playvalorant.com/en-us/news/dev/the-birth-of-ascent/) and [Unity’s lighting examples](https://unity.com/how-to/use-2d-lights-unity-set-mood) guided the separation between the combat area and the scenery. The environment uses [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html) for repeated meshes such as lanterns, towers and coral.

## Care and community

Tap your pet in the den or focus the pet and press Enter to play its greeting. Drag to turn it. Paste a token contract or Solana mint into the den to search eligible Streams pools across five chains. Choose the exact pool, pick a metric and log a prediction. Sharing the reading stays optional. In a Telegram-enabled pilot, link group membership through the Raid Room. Submit a draft, contribute a note or bring a public X thread and question to Fox Hunt. Return to the den to claim 5 play XP per activity type each UTC day. A claim requires both signed wallet access and a fresh group membership check. Only contributions made after this release qualify. The system verifies work in the room. It never requires posting on X. The claim ledger uses a one-day redemption code and stores no Telegram handles, message text or X links in pet records.

## Deployment

1. Deploy server, client, Three.js examples and all `outputs/axo-pet/` assets together. Keep the existing WebSocket upgrade route at `/api/pet/arena`. Let active rooms finish before restarting. No new dependencies, credentials, contracts or migrations are required. Community quests use the existing [Telegram pilot](OPENCLAW_RELEASE_0.3.35.md) and show as offline without that configuration.
2. Restart and confirm `/api/release` reports 0.3.38 and the deployed commit. Verify that `/pet/world.js`, `/pet/animation.js`, `/pet/action-axo.webp`, `/pet/props.js`, `/pet/axo-pet-field.mjs`, `/pet/sprites.js`, `/pet/arena-axo.webp`, `/pet/motion-axo.webp`, `/pet/venue-launch.webp`, `/pet/venue-tank.webp`, `/pet/ink/axo-0.webp`, `/pet/pals.glb` and `/pet/pals-lite.glb` return 200. HD skips model downloads.
3. On a development installation run `node work/test-pet.mjs`, `node work/test-pet-field.mjs`, `node work/test-pet-animation.mjs`, `node work/test-raid-room.mjs`, `node work/test-pet-stickers.mjs`, `node work/test-pet-rig.mjs` and `node work/test-pet-browser.mjs`. Run the separate `node work/test-pet-live-browser.mjs` fixture with local port 43187 free. It creates two temporary test wallets.
4. To roll back, restore the previous server, client and assets together. Retain the runtime data. Earlier clients can ignore the extra cosmetic and quest fields. See the [art notes](AXO_PET_ART.md) and [sprite sources](AXO_PET_SPRITES.md).
