# AXO Streams 0.3.43 · Wider platforms

[Open AXO Pet → Battle](https://streams.axo.vision/pet/#battle). Choose an arcade game, then select **Practice** or host a private match.

## In this build

| Games | Landing space | What changes |
| --- | --- | --- |
| Candle Climb | 24% more total platform width | The first gold platform is 29% wider. Both edges of the active platform stay in the camera’s tracking area. |
| Hot Wallet | 24% more total platform width | The narrowest upper platform is 31% wider. The outer platforms move far enough apart to leave a gap for escapes. |
| Launchball | 25% more total platform width | The top pair sit closer to center so both goals remain clear. |
| Duel, Free for all, Rug Pull, Bag Rush, Diamond Hands | 20% larger moving platform diameters | The upper pair stay separate as the ring shrinks. The low pair stay within a single jump. Fixed towers are 18% wider where present. |

The rectangular percentages compare the sum of the widths of the floating platforms with 0.3.42. The floor, blast boundaries, goal sizes and jump strength are unchanged. Terrain-free rings remain available. Reduced motion also hides the inactive slam effects that previously appeared at center stage.

## Release checks

Let active rooms finish. Update the server and Pet web assets together, restart Streams and refresh cached scripts. Practice and signed rooms share the landing rules. No configuration or data migration is needed.

- Run `pnpm test:pet-sky` and `pnpm test:pet-field` for edge landings, separation over 90 seconds of travel, camera bounds and simulated matches.
- Run `pnpm test:pet-stickers`, `pnpm test:pet-rig` and `pnpm test:community-rooms-browser` with the local server running. Run `pnpm test:pet-live-browser` separately with port 43187 free for its isolated server.
