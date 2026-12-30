# AXO Arena 0.3.67 · Hatch builds and energy beams

## Player guide

Open **Arena → Passport** to try a guest hatch, link an existing AXO.pet original or reveal your fighter. New reveals have ten equally weighted fighters, including Chad and Ape from level 1. Each pet rolls an ability, a passive and a trading style independently of its fighter. Expand **Strengths & counters** in the Passport before a match.

| Per slot | Traits | Chance per trait | Total chance |
| --- | ---: | ---: | ---: |
| Common | 5 | 12% | 60% |
| Uncommon | 3 | 10% | 30% |
| Rare | 2 | 5% | 10% |

The ten fighters each have 1,000 possible builds. Two hatches can match. Rarity sets frequency. Each ability and each passive has two favorable and two unfavorable matchups. Ability matchups change skill and ultimate hits by ±2 damage. Passive matchups change heavy hits by ±1. The first pet skill contact triggers the rolled ability. Ability ranks improve at levels 5, 10 and 20. The fighter still determines its move set and visuals.

Styles trade early damage for late damage or vice versa on one attack class. For example, Early Buyer adds 1 to light hits while the rival has less than 50% damage and subtracts 1 from 50% onward. Liquidator adds 3 to ultimates from 50% onward and subtracts 3 earlier. Daily duels measure damage as missing HP and convert ability effects to damage or shielding. A duel keeps its starting loadout.

Open **Arena → Play → Fighter select** to preview a special or ultimate. Quick attacks use short beams. Charged attacks have a longer discharge and color patterns for each fighter. Blocks shorten the beam, missed swings fade and thrown items retain the last direction of flight. Reduced motion suppresses moving beams. These visuals do not extend hitboxes or change damage.

## Compatibility and rollout

- The Streams server maps the original verified AXO.pet genesis ID to a stable versioned build. The odds above describe a 10,000,000-ticket table assuming uniform IDs. The 40-bit source range has a negligible remainder. Guest trials use local random samples and stay separate from the bound record.
- Pre-0.3.67 reveals keep the original fighter, ability, XP and legacy Chad and Ape unlocks at levels 5 and 10. Only missing passive and style slots are filled. Version 2 reveals keep their single fighter. No database reset, new mint or contract change is needed.
- Deploy server and browser modules together after active room sessions end. Restart Streams and refresh clients. Check that `/pet/axo-pet-genetics.mjs` and `/pet/beams.js` load. Players should rejoin with their original builds. Room entry and rematches use server records.
- Run `npm run test:arena` and `node work/test-pet.mjs`. With a local server available at `AXO_TEST_URL` (default `http://127.0.0.1:43187`), run `npm run test:arena-browser`. Focused checks include `node work/test-pet-beam-browser.mjs`, `node work/test-pet-attachments-browser.mjs` and `node work/test-pet-hatch-browser.mjs`.
- Local Hatchery checks use test identities and simulated service responses. Verify a linked existing original after deployment. Creating a permanent hatch requires the player's own action.
