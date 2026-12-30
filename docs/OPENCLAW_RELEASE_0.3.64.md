# AXO Arena 0.3.64 · Energy bursts

## Try the effects

Open Arena, enter a practice duel and pause the round. Open the power-up list and select **Try** beside an item. A landing dial marks the drop. Taking the item leaves a short shockwave at the pad. The colored burst moves with the fighter and settles into a smaller aura for timed powers. Instant powers fade after the initial burst. A tonic can still be used while carrying a timed charge.

In a fight, compare a skill windup with a full ultimate. Watch the color gather and release, then check the direction of a heavy hit, a blue parry and a red guard break. Daily duels also have charge, flight and contact effects. Reduced motion keeps a static tint for held powers and the existing HUD indicators.

## Release checks

* Follow [the Arena routing notes](OPENCLAW_RELEASE_0.3.61.md). Deploy the server route map, shared field module and game modules together. Restart Streams after active matches finish. Refresh cached Arena scripts together so the browser receives the new module and the matching field export. Check that `/pet/energy.js` serves JavaScript.
* Run `pnpm run test:arena` and `pnpm run test:arena-browser` with Chrome against the local preview. The standalone `node work/test-pet-energy-browser.mjs` check exercises Painted and Ink, canceled casts, instant pickups, expiration, pause, motion limits and cleanup.
* The update adds no dependencies, database changes or payment steps. Existing combat timings, damage, gear, XP, wallet binding and NFT rules are unchanged.
