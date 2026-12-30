# AXO Arena 0.3.63 · Growing pets and modular gear

## Try a loadout

Open **Arena** from the Streams header. In **Gear**, choose a fighter skin, headgear and a weapon. **Try moves** plays a short sequence from the actual HD sheets. **Original** hides the outfit for comparison. Tap an equipped item again to remove it. Size previews are temporary.

The 20 illustrated items include four headpieces and four weapons. These eight pieces appear in Painted combat and victory portraits. The other slots customize the fitting room. My Pet and Arena now use drawn sprites throughout. Earlier 3D fighter preferences migrate to Painted. The Ink option stays available, including as the live fallback when a sprite sheet cannot load. Stage geometry and camera effects remain in 3D. All fittings are cosmetic. Damage, range, matchmaking, rewards and wallet assets stay the same.

## Growth and power runs

* The passport reads one original from the signed AXO.pet wallet session. Changing skins or fighting styles preserves that identity. Guest saves and unlinked profiles display previews. Original hatching and optional NFT minting remain in AXO.pet. The passport shows the Hatchery's reported status when its wallet, lineage and mint record agree. It does not independently query an NFT contract.
* A linked pet grows on Hatchery XP through level 10. Baby spans levels 1–3, Kid 4–6, Teen 7–9 and Grown starts at 10. Levels 11–20 use the higher of Hatchery and play XP so shared activity only counts once. Epoch XP remains separate. These ranks do not change the on-chain metadata.
* Levels 11–19 unlock one reusable solo power apiece. Level 20 cycles through all nine. Runs grant no XP, stars or tokens. The selected power refills every 20 seconds, or every 10 seconds for the cycle. Instant refills wait for damage or spent cooldowns.
* Tour a stage and inspect the power-ups. In practice, try a relic from the pause menu. Restart for an unassisted round. Look for crate damage, drop warnings and pickup timers. The plain variant keeps stage props and drops out of play.

## Adding another weapon or headpiece

1. Place an upright transparent WebP sheet (1254 × 1254) beside `outputs/axo-pet/kit-extras.webp`. Register its key in the `kit-` asset list in `work/axo-community-store.mjs`.
2. Append an entry to `fittings.head` or `fittings.tool` in `work/axo-pet-attachments.mjs`. Entries use stable one-based positions for saved loadouts. Zero means unequipped. Never renumber an existing entry.
3. Set `sheet` to the new key, `box` to the crop's left, top, width, height and highlight color, `pivot` to the contact point relative to the crop, and `height` in 512-pixel fighter coordinates. Weapons can set `lean` in degrees for the front-facing wardrobe pose. Keep a section of handle either side of the grip. The renderer leaves a gap for the paw.
4. The preview and HD game reuse the existing 144 head and paw positions. Add poses to `sockets` only for new fighter frames. Check the original and mirrored views, then update the inventory counts in the browser fixtures for new items or sheets.

## Operator checks

1. Follow [the Arena routing notes](OPENCLAW_RELEASE_0.3.61.md). Preserve wallet configuration, pet records, secrets and runtime data. No new dependency or database migration is required.
2. Run `pnpm run test:arena` and `node work/test-pet-rush.mjs`. Run `pnpm run test:arena-browser` with Chrome and the local preview. Run `node work/test-pet-live-browser.mjs` separately on an isolated host with loopback port 43187 free. Its wallets and entry pool are test fixtures.
3. Once active matches finish, release the server, shared game rules, six WebP sheets, browser modules and CSS together. Restart Streams and revalidate the cached game assets. Check that `/pet/axo-pet-attachments.mjs` is served as JavaScript and `/pet/kit-extras.webp` as an image. Verify `/arena/#gear`, `/arena/#passport`, a private challenge and a linked wallet using the existing Hatchery connection. No purchase, mint or transfer is needed.
4. If checks fail, restore the previous application revision together. Keep the saved records. Earlier versions lack the two new head and weapon IDs.
