# AXO Arena 0.3.66 · Hatch traits and battle gear

## Playing

Open **Arena → Passport**. Guests can try a temporary hatch. A signed player can link AXO.pet, name their first hatch or reveal the fighter of their existing pet. Revealing binds the original fighter and lineage for that wallet. An existing player keeps their current arcade setup until they choose to reveal. Chad unlocks at level 5 and Ape at level 10. Either form keeps the same birth trait and XP.

The first hit of a pet skill activates the birth ability once per cast. It improves automatically at levels 5, 10 and 20. Against the two traits listed in green, skills and ultimates gain two damage. The two in pink reduce damage by two. The other four matchups are neutral. For turn-based daily duels, the ability converts to one through four extra damage or block on the pet skill.

In **Gear** select one weapon and one protective floatie. Tap either again to clear it. Each bonus has a cost. Automatic growth emblems are still cosmetic. Explicitly equipped guards work from level 1 and appear smaller on younger pets. The Sky crown can float beneath a guard. The level slider and emblem previews only change the illustration. Daily duels lock combat slots until the duel ends. Live rooms snapshot the server's loadout at entry, including on rematches.

## Identity and operations

- Deploy the server, browser modules and WebP files together. Drain existing rooms before restart. Preserve the private pet store. A revealed player gains a versioned birth record there. Back up the store before rollout.
- The signed Streams session must match the signed AXO.pet session. The new same-origin POST `/api/hatchery-heat/hatch` reads the current wallet and board, submits only the name to AXO.pet if no pet exists, and reads back the board. An uncertain write is never automatically repeated. Retry by refreshing the passport.
- `/api/pet/action` with action `bind` accepts only the owner and action. The verified original must have a matching owner, valid lineage, XP and wallet-bound or minted identity. The random 40-bit AXO.pet genesis ID supplies two independent three-bit fields, low bits 0–2 for the fighter and 3–5 for the trait. All 64 combinations have equal probability under uniform generation. Multiple wallets can have the same combination. This assigns game attributes only. The Hatchery remains responsible for NFT minting, metadata, official pet XP and epoch XP.
- Room entry uses the current signed snapshot or the existing bound record's last synced XP. The gameplay simulation receives only a trait index, species, gear and rank. The genesis ID stays out of room packets. Hatchery XP governs the first ten levels. At level 10 and above, the larger of Hatchery and arcade XP governs the remaining upgrades.
- The local release tests use simulated Hatchery responses and disposable signers. An authorized live smoke test can link an existing pet and refresh the passport. Creating a first pet is permanent and requires the player's explicit choice. No new mint or contract deployment is required.

## Regression checks

Run `npm run test:arena` and `node work/test-pet.mjs`. With a local preview listening on port 43187, run `npm run test:arena-browser`, `node work/test-pet-den-browser.mjs` and `node work/test-pet-sound-browser.mjs`. The passport fixtures intercept both write paths. Recheck a narrow phone layout and a two-player match before rollout.

Automated duels helped tune Chad’s follow-up timing. Human matchup balance needs playtesting, particularly Cat against Runner and Shiba. No token stakes or rewards are involved.
