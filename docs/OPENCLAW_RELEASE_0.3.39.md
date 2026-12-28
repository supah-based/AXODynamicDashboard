# AXO Streams 0.3.39 · Fighter combos

Open [AXO Pet → Battle](https://streams.axo.vision/pet/#battle). Pick a fighter for its attacks, then choose a lineage for its ultimate. The three previews under Moon Gate let players try the combo, pet special and ultimate without spending energy or changing records.

## Community arcade

Tap or hold **Space** or **Attack** to chain three strikes. Stay in range of the same opponent. The meter shows the next strike and the time left to connect it. A miss, block, interruption or switch to another target breaks the chain. Between strikes a defender can dash clear, jump or counter. The third strike launches harder as damage builds. Use **E** for a pet special and **F** for the selected lineage ultimate. Both have separate cooldowns and touch buttons.

| Fighter | Combo | Pet special |
| --- | --- | --- |
| AXO | Bubble jab → Fin sweep → Rip current | **Geyser** lifts nearby opponents. |
| Runner | Quick byte → Crosswire → Flash kick | **Overclock** dashes in the movement direction with brief protection, then kicks. |
| Cat | Paw tap → High claw → Nine lives | **Double cut** lands two separate cuts. Dodge the second to escape the launch. |
| Shiba | Paw hook → Coin toss → Bull run | **Vault crush** absorbs one hit while winding up a close-range slam. |
| Frog | Bog slap → Heel pop → Lily drop | **Tongue snap** pulls the nearest exposed rival into range. Attack after a successful pull for a quick follow-up. |

Heavy hits pause only the fighters involved for one or two simulation ticks. Other players and hazards keep moving. The server resolves hits, cover, cooldowns and knockouts. Clients receive the same contact events. The speaker button saves the sound setting on this device. Reduced motion suppresses camera kicks and hit flashes.

## Moon Gate

Use **1** on successive turns for the fighter's three strikes. Their base hits are 17, 19 and 23 before shielding. A different move resets the sequence. **5** uses the pet special, which needs one turn to recover. **2**, **3** and **4** remain Guard, lineage talent and ultimate. The fighter stays locked during an active duel. The arcade and daily duel remain free with no change to wallet access, XP rules or NFT ownership.

## Installation

Let active rooms finish. Update the server, client and Pet assets together, restart Streams and refresh cached scripts. Keep WebSocket forwarding for `/api/pet/arena`. Include `work/axo-pet-combat.mjs`, `work/axo-pet-melee.mjs`, `work/axo-pet-impacts.js`, `work/axo-pet-sound.js` and `outputs/axo-pet/arena-fx.wav`. The WAV contains nine original cues prepared from Sound effects. The browser decodes it locally. No new packages, credentials or runtime audio service are required.

Run `npm run test:pet-combat`, `npm run test:pet-animation`, `npm run test:pet-field` and `node work/test-pet.mjs`. To repeat the 1,440 bot duels across matchups, styles and terrain settings, run `node work/test-pet-combat.mjs --balance`. With the local server running, check `npm run test:pet-stickers`, `npm run test:pet-rig` and `node work/test-pet-browser.mjs`. For `npm run test:pet-live-browser`, leave port 43187 free for the isolated fixture. It creates two temporary signed sessions, runs a private match and checks rematch voting.
