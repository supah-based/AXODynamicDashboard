# AXO Streams 0.3.50 · Arena crowds and pet personalities

## Play

Open `/pet/#battle`. Switch fighters with the arrows. Tap the fighter or focus the preview and press Enter to play that pet’s entrance again. Dragging still turns the model. The same routines appear in the countdown. Each fighter has its own stride, idle gestures and winner loop.

| Fighter | Entrance |
| --- | --- |
| AXO | Follows and pops a bubble |
| Runner | Sprints after a pair of cherries |
| Cat | Bows under a tilted crown |
| Shiba | Catches a biscuit and bounces back |
| Frog | Leaps from a lotus |
| Penguin | Skates around a snowflake |
| Capy | Balances a tangerine |
| Bandit | Flips and pockets a coin |

The eleven real-time modes have banks of spectators who react to hits, parries, ring-outs, goals and deposits. Use the Arena ambience slider to adjust their sound. Reduced motion keeps the spectators still, suppresses the new props and shows static result portraits. The simplified board remains available without WebGL.

## Rollout

1. Preserve the existing configuration and player data. Let matches finish before restarting Streams. Deploy the server and Pet assets together and refresh any cached Pet HTML, JS, MJS and CSS.
2. Check `/api/release` for 0.3.50. Check that `/pet/stands.js`, `/pet/keepsakes.js` and `/pet/axo-pet-acting.mjs` serve JavaScript. No new keys, migrations or WebSocket changes are needed.
3. In a guest session, check a fighter entrance and a round each of Vault Run, Rugfall and Whale Hunt. Check touch, audio mute, reduced motion and a rematch. Check both the full game and the Pet embed in Streams.
4. For rollback, restore the previous server and Pet bundle together and refresh the asset cache. Preserve player data.

Combat, XP, wallet access and free play follow the previous release. The simulated entry preview still has no token transfers.

## Local checks

Run `node work/test-pet-acting.mjs` and `node work/test-pet-animation.mjs` for animation, combat priority and spectator timing. With the local Streams server running, use `node work/test-pet-hud-browser.mjs`, `node work/test-pet-stickers.mjs`, `node work/test-pet-cup-browser.mjs` and `node work/test-pet-rig.mjs` for the interface, renderers, stages, moves and rigs. The isolated multiplayer check `node work/test-pet-live-browser.mjs` starts its own server and needs port 43187 free.
