# AXO Streams 0.3.49 · Arena controls and presentation

## Play

Open `/pet/#battle`, pick a stage and use **Practice**. The first round waits for the scenery and fighters to load. After seven seconds it can start with locally drawn fighters. With no WebGL the simplified board still supports movement and combat. Room hosts and guests load assets while waiting for players. Live play follows the server clock.

The arena fills the viewport. The top right buttons control the camera, audio, pause or moves, fullscreen and exit. On a tall phone the camera follows your fighter after the opening wide shot. The map shows where the other fighters and objectives are. Use the camera button to return to a wide view. Reduced motion keeps the wide view.

| Action | Keyboard | Standard controller |
| --- | --- | --- |
| Move | WASD or arrows | Left stick or D-pad |
| Jump, double jump | J | A |
| Combo, counter | Space | X |
| Dodge, dash or pass | Shift | B |
| Block, parry or breakfall | Q or K | LB |
| Skill | E | Y |
| Ultimate | F | RT |
| Toss | R | RB |
| Lift or dive | C | LT |
| Pause practice or view moves in a live match | P | Start |

Use the on-screen joystick and attack buttons together on touchscreens. In a platform stage, up jumps and down drops or fast-falls. Breakfall requires a fresh block tap on descent in the four ticks before landing after a hit. It spends 22 guard and arrests a slide. A ring-out still counts. Toss and Lift also accept a tap up to three ticks before recovery.

Use the practice menu for half speed, stationary targets, sparring or a full bot match. Practice pauses when hidden or when a controller disconnects. Live rooms keep playing while a participant reads the guide. Effects and arena volume are separate local settings. The recap shows landed hits, damage dealt, parries and breakfalls. Damage sums successful hits before healing.

## Rollout

1. Preserve the host configuration and runtime data. Drain active matches before restarting the Streams process. Deploy the complete release together including the new `/pet/hud.css` and `/pet/pad.js` routes. Refresh any cached `/pet/` HTML, JS, MJS and CSS as a unit.
2. Keep the existing WebSocket upgrade route for `/api/pet/arena`. There are no new service keys, migrations, payments, chain transactions or Hatchery changes. This build retains free play and the simulated entry preview.
3. Check `/api/release`, the full-page game and the Streams Pet embed. Run a guest match on desktop and a phone, check touch plus audio, pause and restart. In a signed test room verify that another player continues while the guide is open. Check results and rematch. Use a test account for signed games because eligible matches can earn the existing daily play XP.
4. If rollback is needed, drain matches and restore the previous server and Pet asset bundle together, then refresh the cache. Preserve player data.

## Local verification

From the repository root with Node 24, dependencies and Chrome installed, run `node work/test-pet-combat.mjs`, `node work/test-pet-sky.mjs`, `node work/test-pet-field.mjs`, `node work/test-pet-animation.mjs`, `node work/test-pet-cup.mjs` and `node work/test-pet.mjs`. Run `node work/test-pet-live-browser.mjs` on an isolated machine with loopback port 43187 free. This fixture uses temporary accounts and state.

With a local test instance running, run `node work/test-pet-hud-browser.mjs`, `node work/test-pet-cup-browser.mjs`, `node work/test-pet-stickers.mjs`, `node work/test-pet-rig.mjs` and `node work/test-pet-browser.mjs`. The HUD test simulates a standard controller and injects multitouch input in Chrome. Check physical devices separately for latency, ergonomics and the sound mix.
