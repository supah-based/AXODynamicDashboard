# AXO Streams 0.3.42 · The platform arcade

Open [AXO Pet → Battle](https://streams.axo.vision/pet/#battle) and choose a game next to **Practice**. Scroll to **Community arcade** for all eight games, the 3D tour and the pickup guide. Guests can practice against bots. Hosts and friends use separate wallet logins for private rooms. The games are free. The daily Moon Gate duel has its own turn-based controls.

## Three new games for two to four players

| Game | Stage | How to win |
| --- | --- | --- |
| Candle Climb | Bull Market | Stand alone on the gold platform for 12 seconds total. Contested seconds do not count. The target moves every eight seconds. |
| Hot Wallet | Cold Storage | Land a hit to pass the wallet. The eight-second fuse keeps counting down after a pass. Whoever holds it at zero loses a life. Outlast your rivals. |
| Launchball | Gasworks | Score three goals. Either gate counts for the last pet to touch the ball. Jab for a drive, lift to lob, slam to spike, or block an incoming shot. |

The last pet standing also wins. At 90 seconds, the game compares objective score, remaining lives, knockouts and then damage taken. Exact ties are draws.

## Movement and attacks

Move left or right with A and D or the arrows. Tap **J** twice for a double jump. Save the second tap to recover from a launch. Use **S** or **↓** to drop through a platform in the three new games. In the older arenas, W and S still move your fighter in depth.

**C** launches nearby opponents with Pump it. Press C in the air for Panic sell, a diving slam that hits when you land. **R** throws a projectile that a well-timed **Q** block can reflect up to twice.

| Pet | R move | How it travels |
| --- | --- | --- |
| AXO | Whale FUD | A heavy bubble with a strong push |
| Runner | Gas bill | Starts slowly and accelerates |
| Cat | Dead cat bounce | Arcs over low cover and bounces |
| Shiba | Shill coin | A fast, short-lived shot |
| Frog | Paper hands | Flutters up and down |

Space, Shift, E and F still activate combos, dodge, the pet special and the ultimate. Touch players can use **Toss** and **Lift** or **Dive**. The camera button switches between following the fight and a wide shot. Reduced motion keeps the wide view.

## Read the stage

- Watch for glowing beams. A pickup lands after one second and travels with its platform. Moon boots grant a higher jump and two air recoveries. Whale mode halves horizontal knockback. Gas refund clears move and dodge cooldowns. Four familiar pickups return.
- The red floor warns of a sell-off. Jump or reach a platform before the pulse. A green floor launches pets standing on it. Select **Plain stage** for fixed platforms without floor events or drops.
- The five existing 3D games gain elevated moving platforms under the terrain rules. Their plain rings remain available.

## Release checks

Let private matches finish before restarting. Deploy the server and Pet client at the same commit, keep the existing WebSocket proxy and clear stale script and style caches. Include `work/axo-pet-sky.mjs`, `work/axo-pet-tracking.mjs` and `work/axo-pet-skyline.js`. Check HTTP 200 on `/pet/axo-pet-sky.mjs`, `/pet/axo-pet-tracking.mjs` and `/pet/skyline.js`. No new dependencies, wallet permissions or data migration are required.

Run `pnpm test:pet-sky`, `pnpm test:pet-field`, `pnpm test:pet-animation`, `pnpm test:pet-combat` and `node work/test-pet.mjs`. With the development server running, run `pnpm test:pet-rig`, `pnpm test:pet-stickers` and `pnpm test:community-rooms-browser`. Run `pnpm test:pet-live-browser` separately with port 43187 free for its isolated wallet and room fixture.
