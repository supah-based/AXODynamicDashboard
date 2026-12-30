# AXO Arena 0.3.62 · Combat timing and stage mastery

## What to try

* From `/arena/?mode=duel`, open **Move lab → Precision**. Hold Attack for the first two hits, release, then tap on gold for a stronger third hit. Normal held combos still work. Steer against a heavy launch to slow down or sideways to redirect it in a ring.
* In **Vault Run**, dash to pass the gem. A clean catch boosts the receiver’s next ground jump. In **Launchball**, block to save or time the block just before a fast shot arrives for a driven return.
* Use the stars next to the game selector to pick Rookie, Rival or Ace. Single-match practice has three goals in each of 11 games. Finish a full-speed round with moving opponents to keep stars on this browser. Static, sparring and half-speed drills disable awards for that round. Restarting restores normal practice. Stars and difficulty are shared on the browser profile and grant no wallet rewards.
* In local practice, skip the rest of a bout after elimination or when watching a tournament round. The simulation still runs and stops at that result. Online matches always run on the room clock.

## Operator checks

1. Follow [the full-screen Arena release](OPENCLAW_RELEASE_0.3.61.md) for routes and runtime preservation. Keep current secrets, wallets, pet saves, paper data and service configuration. No new dependencies, payments, XP changes or migrations.
2. Run `pnpm run test:arena` with Node 24. With a local preview listening and Chrome installed, run `pnpm run test:arena-browser` and `node work/test-pet-rush.mjs`. Run the separate `node work/test-pet-live-browser.mjs` test on an isolated host with loopback port 43187 free.
3. Wait for active matches to finish. Release the browser and shared room server together and restart the existing Streams service. Revalidate cached JS, MJS, CSS and HTML. Verify the proxy serves `/arena/`, `/pet/axo-pet-practice.mjs` as JavaScript and the existing pet WebSocket.
4. Verify guest practice, goals after reload, private invites and the absence of the spectator skip in private rooms. Restore the previous application revision together if validation fails. Keep runtime data in place.
