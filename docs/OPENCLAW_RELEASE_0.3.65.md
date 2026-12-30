# AXO Arena 0.3.65 · Floating crowns

## Player experience

Sky crown hovers above the pet. Choosing it replaces the automatic growth emblem until it is unequipped. A different hat can be worn underneath the emblem. In Gear, tap a growth emblem to try it on, then **My level** to restore the current look. **Original** hides the outfit. The level slider and try-on buttons affect only the fitting room. The Passport shows the growth stage and its natural emblem.

| First Arena level | Active emblem |
| --- | --- |
| 10 | Star halo |
| 13 | Winged heart |
| 16 | Orbit moon |
| 20 | Emerald diadem |

The emblems are cosmetic. Growth follows the existing Passport XP rules. Hatchery level 10 is still the grown milestone. The additional Arena ranks do not mint or modify an NFT. My Pet shows whichever pet is active, including local progress when the player switches to Arcade.

## Multiplayer

At room entry the server derives a public cosmetic level from server-held Arcade XP and a recent signed Hatchery snapshot for that wallet and session. The cosmetic lookup accepts a snapshot under 15 minutes old so a player can browse the lobby first. If it is unavailable the room uses server Arcade progress. Reopen or refresh the linked Passport before entering to update the snapshot. No new external service calls are made. XP, owner identifiers and private Hatchery records stay out of the fighter payload. This cosmetic snapshot has no role in tier checks, XP awards or wallet authorization. A rematch keeps the same level.

## Release

Follow [the routing checks](OPENCLAW_RELEASE_0.3.61.md) and [the effects release](OPENCLAW_RELEASE_0.3.64.md). After active rooms drain, publish server and browser modules together with `outputs/axo-pet/kit-floats.webp`. Restart Streams and check that `/pet/kit-floats.webp` returns the transparent 1254 × 1254 sheet. No database or contract migration is required.

Run `node work/test-hatchery-passport.mjs`, `node work/test-pet.mjs`, `pnpm run test:arena` and `pnpm run test:arena-browser`. Check the Sky crown, hover and hat clearance in Gear, My Pet, practice and a room. Test a new guest before equipping anything.
