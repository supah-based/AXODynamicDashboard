# AXO Pet · Arcade art sources

The arcade uses five original fighters. HD is a set of pre-rendered cutouts with individually drawn poses, live lighting, contact shadows, depth and motion on a Three.js stage. Ink and the fully modeled 3D option can show your custom gear.

## Production

I used the built-in OpenAI image generation tool for the fifteen transparent sprite sheets and two opaque panoramic settings. The AXO and Runner sheets referenced the existing [Emerald Sprout showcase](../outputs/axo-pet/emerald_sprout.webp). Each movement and action sheet used the corresponding finished combat sheet as its reference. AXO and Frog received an additional background extraction pass.

[Runtime assets](../outputs/axo-pet/) include the WebP combat, motion and action sheets, fallback portraits and both arena backgrounds. The separate AXO-Pet-Source folder contains the seventeen production PNGs. No service is called at game time. To repack after an art change, run `node art/axo/atlas.mjs <path-to-AXO-Pet-Source>` from the repository root with Chrome and Playwright installed. [Sprite code](../work/axo-pet-sprites.js) records crop boundaries and foot positions. Check them against the printed bounds after changing a sheet.

| Fighter | Combat | Movement | Action |
| --- | --- | --- | --- |
| AXO | [arena-axo](../outputs/axo-pet/arena-axo.webp) | [motion-axo](../outputs/axo-pet/motion-axo.webp) | [action-axo](../outputs/axo-pet/action-axo.webp) |
| Runner | [arena-runner](../outputs/axo-pet/arena-runner.webp) | [motion-runner](../outputs/axo-pet/motion-runner.webp) | [action-runner](../outputs/axo-pet/action-runner.webp) |
| Cat | [arena-cat](../outputs/axo-pet/arena-cat.webp) | [motion-cat](../outputs/axo-pet/motion-cat.webp) | [action-cat](../outputs/axo-pet/action-cat.webp) |
| Shiba | [arena-pup](../outputs/axo-pet/arena-pup.webp) | [motion-pup](../outputs/axo-pet/motion-pup.webp) | [action-pup](../outputs/axo-pet/action-pup.webp) |
| Frog | [arena-frog](../outputs/axo-pet/arena-frog.webp) | [motion-frog](../outputs/axo-pet/motion-frog.webp) | [action-frog](../outputs/axo-pet/action-frog.webp) |

## Prompts

The following sections show the shared opening, subject insertion and direction. For a combat sheet, join the opening, one matching subject and the direction in order.

```text
Game production art. Create ONE high-resolution transparent game animation sprite atlas. A beautiful extremely detailed AAA quality cinematic 3D CG character pre-rendered into 6 separate full-body animation keyframes. This is a technical game sprite sheet, exact landscape aspect ratio 3:2, GRID THREE COLUMNS and TWO ROWS of six equal square cells, one pose in each. Completely transparent empty space between characters. Absolutely no visible grid or dividers. Each figure fits entirely WITHIN its own square cell, centered at 16.7%, 50%, 83.3% X, 25% or 75% Y, each takes 82% cell height. Respect clear space on all sides. Never crop an ear, gill, toe or tail. No floor, no shadow plane, no environment, no labels, no text, no watermark, no speed lines, no effects, no aura, no weapon, no floating particles. Clean alpha right up to character edge with no white sticker border.
Think very high-end theatrical creature animation with real PBR roughness maps, rich subsurface scattering and fine tactile texture, expressive very shiny reflective wet eyes with catchlights, fine material microcontrast, detailed creases, smooth clean antialiased CG silhouette, NOT flat / vector / cel shaded / drawn. Dramatic warm key light from above left, rich ambient occlusion, purple reflected in the shadows, brilliant cyan rim light on right. Give presence and VOLUME. Consistent body, face, colours, accessories and lighting in every cell.
SUBJECT:
```

### arena-axo.png

```text
Image 1 is my original AXO Pet NFT artwork. Match its gorgeous tactile modeling and recognizable facial anatomy, the huge curious glassy emerald green eyes, pale cream peach rubbery softly spotted skin, round face, six branching fluffy coral pink external gills, chubby pink webbed tail and little hands with pudgy toes closely. This is the younger, cuter free-spirited version, BARE HEADED with a cheeky tiny smile, wearing only a short black open cropped technical vest with subtle electric lime trim and one cut emerald pendant. Bare round tummy showing, bare feet. No goggles, no face covering, no instruments, no headgear. Leave the entire adorable natural face and gills unobstructed.
```

### arena-runner.png

```text
Image 1 is my original AXO Pet NFT artwork. Match its gorgeous tactile modeling, huge curious glassy emerald green eyes, pale cream peach speckled subsurface skin, round face, six branching fluffy coral pink gills, chubby pink webbed tail and bare toes closely. This is the mischievous HACKER version. His iconic black ripstop technical hoodie has its HOOD UP, rounded hood with ear openings for full pink gills, utility details, sculpted black cloth folds and glowing electric lime piping, tiny brass zipper and a geometric enamel badge. Bare feet. No goggles, no face covering, no instruments. Entire face visible.
```

### arena-cat.png

```text
An ORIGINAL goofy wide-eyed crypto meme black and white tuxedo kitten. Richly realistic silky charcoal fur with white blaze and mittens, white whiskers and pink nose, triangular ears. Its expression is a hilarious candid internet reaction cat, baffled wide shining amber eyes, wild asymmetric eye lines and a small round surprised open mouth, totally alive, cute and ridiculous. Compact fluffy humanoid kitten fighter in just a crumpled raspberry red scarf with a tiny golden coin fastener, bare paws, short black tail, no other clothes. Iconic candid animal expression grounded in real feline anatomy. Same kitten in all frames.
```

### arena-pup.png

```text
An ORIGINAL cheeky golden red Shiba Inu, the quintessential crypto meme dog. Face has authentic anatomical canine proportions, warm cream cheeks, orange fur, fluffy plush chest and curled tail, little dark brown knowing side-eye, black wet nose, sly skeptical raised eyebrow with goofy asymmetrical tight-lipped grin. Ears pricked. Like an instantly funny candid photo of a real cheeky shiba dog with dramatic studio lighting and astonishingly detailed individual hairs. Compact bipedal body on two legs, both paws raised, chunky bare paws and rolled orange tail. The only accessory is a chunky short gold chain and a little antique coin around its neck. No clothes. Same dog every frame.
```

### arena-frog.png

```text
An ORIGINAL highly realistic anthropomorphic lime and olive green dumpy tropical tree frog with beautiful wet pebbled blotchy skin, tiny suction cup fingers and toes, pale yellow throat and pear-shaped cream belly. Genuine amphibian head anatomy. Wide protuberant gloss gold frog eyes with black horizontal slit pupils, deadpan half-lidded sly side eye, broad closed thin-lipped frog mouth curved into a smug smirk. An instantly funny candid internet reaction animal. Bipedal, adorable barrel-shaped compact big belly, tiny rugged plum crossbody pouch with a small gold coin clasp. Bare feet and hands. No pants, no shirt, no humanoid lips, no other character. Same creature all frames.
```

### Shared combat direction

```text
All six are exactly the SAME compact, charming bipedal creature, large head about half of height, two short arms and two short legs, compact feet. All shots same fixed eye-level game camera, THREE QUARTERS facing SCREEN RIGHT, visible face, full body and feet, tiny gap around each, same body proportions.
Top row LEFT 1: fighting idle, smirk, feet planted apart, curled paws raised ready, eyes open looking screen-right. CENTER 2: crouch in anticipation for a strike, lowers shoulders and draws fist BACK, determined eyes narrowed. RIGHT 3: explosive powerful action pose lunging to screen right throwing a big straight punch extending the forward paw far to the RIGHT, mouth open, dynamic twist in torso.
Bottom row LEFT 4: flying high side kick with one foot extended towards screen right, other knee tucked up, both feet off ground, strong foreshortening. CENTER 5: impact reaction reeling BACK to the LEFT with staggered legs, eyes squeezed, mouth open in comical shock. RIGHT 6: dramatic guarding pose, forearms raised together in front across face, crouched, peeking over paws.
It is VITAL that these six poses all have full bodies with clean transparent margins around all of them. Exactly 3 columns and 2 rows.
```

### AXO extraction

```text
Background extraction only. This is my game asset sheet on white, all SIX poses of a highly detailed 3D cream axolotl with pink feathery gills in a black open vest. Remove the entire background including ALL white residue and shadows and make it fully TRANSPARENT clean alpha around and between each individual full body. Imagine it will be used on a black ground. Preserve EXACT six characters including stunning 3D materials, anatomy, full bodies, style, emerald eyes, gills, gestures, positions, proportions, size, spacing and 3 columns x 2 rows layout. 1536 by 1024 transparent PNG. No redesign, no outlines, no grid marks no text no crop. No drop shadows.
```

### Frog extraction

```text
Background extraction only. This is my game asset sheet on white, all SIX poses of a highly detailed green 3D frog wearing a purple crossbody pouch. Please put all six poses onto pure TRANSPARENT clean alpha, as a sprite on a dark background. FULLY REMOVE all the light or checkerboard background and white residue and shadows. Keep the six identical bodies and anatomy and materials, style and stance, spacing, 3 columns x 2 rows and 1536 by 1024 canvas. Every figure isolated surrounded by transparent space. No other changes, no redesign, no outlines, no lines, no grid marks no text no crop no drop shadows.
```

### Action direction for all five fighters

```text
Use the reference image as the EXACT model sheet of a single original video game character, and create its THIRD sprite atlas with NEW full-body action poses. Same beautiful tactile 3D movie quality, the exact same character, proportions, face shape, eyes, colours, costume and accessories. The SAME adorable biped in all six frames. Keep the warm cinematic key, subsurface scattering, glossy eyes, fine surface and hair textures, gold and cyan rim lights, extreme crisp detail and consistency. Preserve the same angle and height.
One technical 1536 by 1024 landscape PNG sprite atlas again, TRANSPARENT background like the first, no white, no ground or drop shadows. EXACTLY 6 isolated full-body sprites evenly spaced, 3 columns by 2 rows, same alignment and scale as the reference. Each frame entirely INSIDE its own 512px square with about 8 percent air on all sides. Character takes 82 percent of cell height. No cropping, no grid, no writing or motion effects. No duplicate overlapping limbs. The same bipedal fighter with 2 arms 2 legs.
This time SIX DIFFERENT POSES from the previous sheet. Facing SCREEN RIGHT three-quarter game side view.
TOP LEFT 1: PASSING pose of run cycle. LEFT supporting foot planted straight beneath the hip, RIGHT knee lifted bent in front, left arm pumped forward in bent elbow. Leaning forwards in fast motion.
TOP CENTER 2: opposite passing pose in run cycle, RIGHT supporting foot planted straight beneath the body, LEFT knee lifted bent in front, right arm pumped forward. Same size and body angle as frame 1 but the other leg raised.
TOP RIGHT 3: DASH sprinting low! leaning very far forwards horizontally to the RIGHT, head leading, both arms trailing back swept behind, one leg driving back. Subtle fierce look.
BOTTOM LEFT 4: Leaping powerful rising UPPERCUT with one paw punching up above head to upper right, face tilted up, mouth open, bent knee up, one leg extended down, triumphant expression.
BOTTOM CENTER 5: COMING DOWN after a jump, both feet extended down preparing to land, arms spread to both sides to balance, looking slightly down to the RIGHT, tail up, eyes wide and focused, knees a little bent.
BOTTOM RIGHT 6: Dazed comical defeat, SITTING ON THE GROUND with feet stretched out in front, slumped head, dizzy stunned expression, ears or gills drooping, hands resting on floor at sides. NOT standing.
Keep every single pose including all feet AND tail completely within its own cell! No text, no decorations. Clean alpha even around fine hairs.
```

### Movement direction for all five fighters

```text
Use the reference image as the EXACT model sheet of a single original video game character, and create its SECOND sprite atlas for locomotion. Keep the same gorgeous high-end AAA 3D movie quality, the exact same character, proportions, face shape, eyes, colours and materials, outfit and accessories. The SAME character in all frames. Keep the reference's warm cinematic key, subsurface scattering, glossy eyes, fine surface and hair textures, gold and cyan rim lights. No loss of detail. Preserve the same angle and height.
One technical 1536 by 1024 landscape PNG sprite atlas again, TRANSPARENT background like the first, no white, no ground or drop shadows. EXACTLY 6 isolated full-body sprites evenly spaced, 3 columns by 2 rows, same alignment and scale as the reference. Each frame entirely INSIDE its own 512px square with about 8 percent air on all sides. Character takes 84 percent of cell height. No cropping, no grid, no writing or motion effects. No duplicate overlapping limbs. The same bipedal fighter with 2 arms 2 legs.
This time SIX DIFFERENT POSES from the previous sheet. Facing SCREEN RIGHT three-quarter game side view.
TOP LEFT 1: SAME fighting IDLE as upper left image in reference, both fists raised and feet planted, but with eyes CLOSED in a relaxed smiling blink.
TOP CENTER 2: RUNNING briskly to screen right, LEFT foot reaching forward, right arm pumping forward, opposite foot kicked back.
TOP RIGHT 3: opposite stride of the RUN CYCLE, right foot forward this time, left fist forward.
BOTTOM LEFT 4: JUMPING straight UP with knees tucked in air, one paw up, mid-air delighted expression.
BOTTOM CENTER 5: very low three-point landing crouched forward, deep bent knees and one paw touching the ground in front, looking ahead with focused eyes.
BOTTOM RIGHT 6: huge happy VICTORY grin, standing tall facing the camera slightly right, both paws raised high in the air celebrating a win, delight and exuberance. Preserve all hands and feet within the frame.
All six separate entire characters on transparent alpha, no extra objects. High fidelity.
```

### [Launchpad 404](../outputs/axo-pet/venue-launch.webp)

```text
Create one cinematic ultra-wide 2.4:1 environment painting for a gorgeous AAA quality playful 3D fantasy creature brawler. This is a panoramic background plate BEHIND the playable 3D battleground, a vast scene with deep parallax cues. No game elements, no ground or platform or arena disk at all. The camera looks slightly down into a vast open void. IMPORTANT COMPOSITION: a HUGE EMPTY deep dark navy open space and atmospheric haze across the center and bottom center 65% of the frame where a big floating fighting ring will later appear. All the action and illuminated detail at left and right quarter and upper edge. Clever visual satire about crypto degens. Gorgeous feature animation production design, cinematic AAA game environment art, intricate realistic materials with hand painted worn patina, pin sharp, rich colors glowing, dramatic volumetric god rays, light scattering, golden lantern specks, strong silhouette, depth. Charming, lively and slightly goofy. NO floating UI, no overlays, no readable words, no labels, no candles chart, no numbers, no logos, no watermark, no characters from existing IP and no fighter. LAUNCHPAD 404. Sky-high crypto spaceport in a neon floating Asian tech city at indigo dusk. On the far right third a giant gorgeous cream and vermillion gas rocket, held on a ring-shaped brass launch gantry and comically bound with cargo straps and pieces of duct tape, venting luminous peach steam. On the far left top, an LED sign shaped like a big lime-green rising zigzag arrow mounted on a pagoda market building, a luminous golden coin-shaped moon in the distance. The balconies overhang clouds and are crowded with little original animal critter spectators frantically waving pennants. Distant tiny rocket launches, high tech signage represented by graphic abstract illustrations of a red downward arrow, stars and diamonds, warm windows, tethered flags, bustling market at dusk. Huge open empty chasm in center. Blackened petrol blue and emerald with golden orange and magenta contrast.
```

### [Whale Tank](../outputs/axo-pet/venue-tank.webp)

```text
Create one cinematic ultra-wide 2.4:1 environment painting for a gorgeous AAA quality playful 3D fantasy creature brawler. This is a panoramic background plate BEHIND the playable 3D battleground, a vast scene with deep parallax cues. No game elements, no ground or platform or arena disk at all. The camera looks slightly down into a vast open void. IMPORTANT COMPOSITION: a HUGE EMPTY deep dark navy open space and atmospheric haze across the center and bottom center 65% of the frame where a big floating fighting ring will later appear. All the action and illuminated detail at left and right quarter and upper edge. Clever visual satire about crypto degens. Gorgeous feature animation production design, cinematic AAA game environment art, intricate realistic materials with hand painted worn patina, pin sharp, rich colors glowing, dramatic volumetric god rays, light scattering, golden lantern specks, strong silhouette, depth. Charming, lively and slightly goofy. NO floating UI, no overlays, no readable words, no labels, no candles chart, no numbers, no logos, no watermark, no characters from existing IP and no fighter. THE WHALE TANK. Above a mystical submerged neon undersea city inside a towering aquarium dome of cobalt glass, deep ocean. Above, an absolutely ENORMOUS beautiful blue humpback whale with two tiny posh gold rimmed sunglasses and a gold chain, gliding diagonally from upper left towards the light at the top. An absurdly opulent undersea casino with terraces in the shapes of giant clam shells with pearls and piles of gold coins sits on the far right edge, brass and turquoise pagodas with finials. Tropical coral gardens at the edges in radiant pink and cyan, kelp, small fish and schools of glowing jellyfish, glitter and bubbles, god rays from the surface, playful magical and majestic. Spectator balconies with tiny golden light sticks far left and right. Blue lagoon palette, rich emerald and purple, cyan jellyfish shafts and pink highlights. Keep the whale, buildings and corals towards the edges and top. Huge empty deep-blue center.
```
