# AXO Streams 0.3.52 · Move Lab and Scout Rush

## Playing

- Go to `/pet/#battle`. Scroll the stage selector, use the arrows or pick any of the eleven games in the menu. The highlighted stage, preview and game rules change together. Arrow keys, Home and End work when a stage has focus.
- In **Move Lab**, choose Ground combo, Skill link, Air pursuit or Ultimate. Watch the highlight sequence, slow it down and take over with the same controls used in a fight. On keyboard, 1–4 select a drill, V starts a demo, T retries and P pauses. Only actual hits from the player clear steps. With reduced motion enabled the first demo waits for Watch. Leaving the lab clears practice progress.
- Open **My pet** to see how greetings, feeding and care differ for the eight forms. **Gear** offers a visual fitting room with 16 choices across eight slots. **Passport** distinguishes verified progression from a preview. Fittings do not mint or transfer gear.
- The four floor finishes use engraved materials. Moving machinery, lanterns and underwater scenery stay around the edges so the center remains clear. Spectators remain off.

## From Streams to a scouting drill

Open Hatchery in Streams and choose **Play Scout Rush** to carry the selected network into the game. Direct entry is `/pet/#log` or, for example, `/pet/?chain=solana#log`. The lobby, match recap and Scout panel also link to the drills. The last game determines which metric comes first when entering from a stage. My log still opens the existing calls and history.

Scout Rush presents three questions on liquidity, one-hour traded volume and turnover (one-hour USD volume divided by USD liquidity). It uses the public candidates already returned by `/api/pet/state`. It makes no new market provider calls. The service supplies network and pool identity. The game requires two different tokens and pools on the same chain, positive finite inputs, observations under ten minutes old and timestamps within two minutes of each other. It skips pairs less than 5% apart and equal rounded displays. These are playability thresholds. Each pair stays fixed through the choice. If readings expire or no suitable pair exists, refresh or change chains.

A result shows both values, source and UTC time. **Streams** opens the exact project, chain and pool. **Scout A/B** preselects that pool in My pet. A turnover drill opens the hourly volume measure there. Any follow-up call, feed or intentional sharing still uses its existing confirmation flow. Scout Rush and Move Lab award no XP, submit no calls and change no balance or competitive stats. A higher metric says nothing about future returns.

## Rollout

1. Deploy this entire revision to the Streams host. Include `outputs/axo-pet/scout-rush.webp`, the updated server asset routes, Pet modules and styles, Raid Room embed and signal board. Let live rooms finish and restart the Node service. No new credentials, database migrations, Hatchery deployment or token contracts are needed.
2. Check `/api/release` and refresh cached scripts if the previous module set is still served. Confirm `/pet/lab.js`, `/pet/locker.js`, `/pet/rush.js`, `/pet/console.css`, the three companion stylesheets and `/pet/scout-rush.webp` load.
3. Smoke-test a guest lab, a sign-in return, a Scout Rush entry with a chosen chain, a round with real data and a project link. If no pair qualifies, confirm the waiting state. Compare the project address and pool with the original result.
4. For regression checks run `node work/test-pet-rush.mjs` against the loopback server and the existing Pet and Hatchery browser suites. Run `node work/test-pet-live-browser.mjs` only on an isolated test machine with port 43187 free. This fixture owns the loopback port and uses test identities. To roll back, restore the previous complete revision and restart.

## Design references

The scene composition follows [Riot’s gameplay clarity principles](https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/). Pet gestures and landing follow-through draw on [Muriel Cartwright’s GDC animation talk](https://media.gdcvault.com/GDC2014/Presentations/Cartwright_Muriel_Animation_Bootcamp_Fluid.pdf#page=8). Reduced-motion controls draw on [Xbox Accessibility Guideline 117](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/117).

## Artwork

[Scout Rush background](../outputs/axo-pet/scout-rush.webp) was created with the built-in image generation tool and encoded as WebP for the game.

### Generation prompt

Create a stunning cinematic key art background for the original AXO Arena game mode Scout Rush. A wide 16:9 horizontal environment painting, NO typography, no UI. Designed specifically to place game interface over the RIGHT 59% of the image, so put the character as the focal point entirely within the LEFT 40 percent, face centered x=22%, y=43%, large and readable in that space. A pale cream baby axolotl hero with big expressive luminous emerald green eyes, fluffy richly detailed feathery coral pink external gills protruding through the hood, confident friendly determined smile, black technical hoodie with hood UP and electric chartreuse lime seams. AXO leaning forward in action, piloting a sleek black and lime miniature submersible speeder through a submerged lost city. One tiny baby axolotl companion at his side operates a luminous faceted turquoise crystal scanner. View is tilted slightly as they speed right. Spectacular rim lighting and volumetric turquoise shafts of light from above, sparkling air bubbles streaking behind them, wet polished materials, sparkling caustics, luminous coral spires and huge distant monumental circular gold and jade portal architecture. Layered silhouettes in deep blue marine mist on the right, dark foreground, darker low contrast background on right, vivid emerald and old gold accents on left. Premium high-end animated feature film cinematic 3D painterly rendering, physically detailed yet playful. Clear striking silhouettes. No other characters, no spectators, no numbers, no text, no charts, no floating overlays, NO border, no watermark.
