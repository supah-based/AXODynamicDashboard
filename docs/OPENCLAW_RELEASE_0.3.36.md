# AXO Streams 0.3.36 · Moon Gate

Open [AXO Pet Arena](https://streams.axo.vision/pet/#battle) directly or use Home → AXO Pet → Arena. The [embedded view](https://streams.axo.vision/?view=compact-intel&stream=home&room=pet#battle) also supports fullscreen. Guests can try the daily opponent or practice against three bots. Signed members can invite other members into Tidefall.

## Installation

1. Deploy main with the complete work and outputs trees. If upgrading from 0.3.34 or earlier, apply the [0.3.35 prerequisites](OPENCLAW_RELEASE_0.3.35.md) including the Three.js and WebSocket dependencies, persistent runtime directory and WebSocket forwarding. This visual update requires no additional dependency, contract change, secret or database migration.
2. Keep the three new WebP files in `outputs/axo-pet/`. Restart Streams so the new asset routes are registered. Verify `/api/release` reports 0.3.36 and the expected commit. Check that `/pet/temple.js`, `/pet/fx.js`, `/pet/combat.css`, `/pet/gate.webp`, `/pet/floor.webp` and `/pet/skills.webp` return 200. Preserve the existing same-origin content policy.
3. Start a guest duel. Check the engraved floor, distinct pet fittings, health bars, move icons, number keys 1–4 and fullscreen. On a narrow device, try landscape fullscreen. Test Practice and then a two-wallet private invitation with WebSocket upgrades enabled. If a browser cannot use WebGL, the game has a simplified fallback.
4. Retain the original AXO.pet domain and onchain inventory. No rule, progression or stake changes are part of this release. For a rollback restore the previous application and matching assets, retaining the persistent runtime data.

See [the art and rendering notes](AXO_PET_ART.md) for asset provenance and quality settings.
