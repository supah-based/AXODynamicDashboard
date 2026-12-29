# AXO Streams 0.3.46 · The treehouse

Open [My pet](https://streams.axo.vision/pet/) after deployment. The game also opens from Home in Streams. The header has fullscreen, sound and a link back to Play.

## Bring an existing AXO home

1. Choose **AXO.pet** next to Styles. Connect the wallet that owns the companion. Sign in to the [Hatchery](https://axo.pet/hatchery) when prompted. The game reuses an existing signed Hatchery session when available.
2. Select **Play as** to use the original name, lineage and growth level. The panel shows happiness, energy, curiosity, bond, daily actions, the care streak and verified pet and epoch XP. The [AXO.vision weekly board](https://www.axo.vision/epoch) provides the public epoch totals. Private wallet data stays out of that public lookup.
3. Pick an available ritual. Finish the game and use **Save on AXO.pet** to record it with the original service. It rechecks the signed wallet and action availability before submission and reads the Hatchery again before confirming. An uncertain response requires checking the original record. The game never submits a care action automatically.
4. Use **Use arcade pet** or select another fighter for practice. **Scout** keeps the original prediction flow and links eligible contract addresses to [Hatchery quests](https://axo.pet/hatchery?view=quests). Review and submit Contract Crystals there. Gear ownership, hatching, social verification and NFT changes remain on AXO.pet.

| Treehouse | Interaction | Original activity |
| --- | --- | --- |
| Feed | Tap or drag a treat and discover the favorite | Play |
| Care | Scrub across four bubbles or tap them | Cuddle |
| Train | Match the four moves with buttons or keys 1–3, then solve the final move | Train |
| Rest | Catch three lanterns to settle the pet for a nap | Rest |

The eight arcade forms have separate names, favorite discoveries and friendship hearts. Each activity earns one heart per form per UTC day. Four lifetime hearts unlock a trick. Care, Train and Rest each earn 5 shared play XP once per UTC day. Snacks do not consume scouting slots. Replaying a game is free. Play XP and hearts do not grant Hatchery XP, epoch standing or token rewards.

## Install

Let active matches finish. Deploy `work`, `outputs/axo-pet` and the package version together, restart the existing Streams service and refresh cached scripts. Preserve the existing private runtime directory and signed-wallet configuration. The new save fields are optional. No database migration or new secrets are needed.

Keep `/api/hatchery-heat/*` private, uncached and forwarded to the Streams process, including POST `/api/hatchery-heat/care`. Preserve Host, cookies and Origin. Keep the existing public `/api/axo-ecosystem` route and the arena WebSocket proxy. The game does not require changing either upstream domain.

Verify the [release](https://streams.axo.vision/api/release) and open the treehouse on desktop and a phone. Local checks use Node 24, Chrome and Playwright.

```sh
node work/test-pet-den.mjs
node work/test-pet-den-browser.mjs
node work/test-hatchery-heat.mjs
node work/test-hatchery-heat-browser.mjs
node work/test-pet.mjs
node work/test-pet-browser.mjs
node work/test-intelligence-routes.mjs
```

The automated wallet and activity tests use simulated accounts and responses. A live acceptance test requires an owner who wants to use a real ritual. Check the original pet's updated record in the Hatchery. No payments, token approvals, mints or social posts are part of care.

[Treehouse art and generation prompts](AXO_PET_DEN_ART.md)
