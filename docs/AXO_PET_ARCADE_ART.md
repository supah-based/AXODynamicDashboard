# AXO Pet • Penguin, Capy and Bandit

The three original animals have eighteen HD poses each. The 3D option uses the existing articulated pal skeleton with new skin shading and bone attachments. Ink uses custom illustrations with the live pose system. Switching the art setting leaves the simulation unchanged.

## Production

I used the built-in image generation tool with transparency enabled to make the HD atlases. The production set comprises nine 1536 × 1024 PNGs. Each character has `arena`, `motion` and `action` sheets. Save the PNGs as `<set>-<animal>.png` in a local source directory. The character keys are `penguin`, `capy` and `bandit`. Only the packed WebP files in [outputs/axo-pet](../outputs/axo-pet/) are needed to play.

Run these from the repository root. Start the local Streams server before the second command.

```sh
node art/axo/atlas.mjs <source-directory> penguin capy bandit
node art/axo/ink.mjs penguin capy bandit
```

The runtime uses the per-pose feet and cell boundaries in [sprites.js](../work/axo-pet-sprites.js). If an atlas is regenerated, check the reported extents and inspect the six cells for crossed margins and opaque backgrounds before replacing production files.

## Prompt set

First generate each combat sheet with the three sections below joined by one newline, inserting exactly one subject between the common brief and pose instructions.

```text
Game production art. Create ONE high-resolution transparent game animation sprite atlas. A beautiful extremely detailed AAA quality cinematic 3D CG character pre-rendered into 6 separate full-body animation keyframes. This is a technical game sprite sheet, exact landscape aspect ratio 3:2, GRID THREE COLUMNS and TWO ROWS of six equal square cells, one pose in each. Completely transparent empty space between characters. Absolutely no visible grid or dividers. Each figure fits entirely WITHIN its own square cell, centered at 16.7%, 50%, 83.3% X, 25% or 75% Y, each takes 82% cell height. Respect clear space on all sides. Never crop an ear, gill, toe or tail. No floor, no shadow plane, no environment, no labels, no text, no watermark, no speed lines, no effects, no aura, no weapon, no floating particles. Clean alpha right up to character edge with no white sticker border.
Think very high-end theatrical creature animation with real PBR roughness maps, rich subsurface scattering and fine tactile texture, expressive very shiny reflective wet eyes with catchlights, fine material microcontrast, detailed creases, smooth clean antialiased CG silhouette, NOT flat / vector / cel shaded / drawn. Dramatic warm key light from above left, rich ambient occlusion, purple reflected in the shadows, brilliant cyan rim light on right. Give presence and VOLUME. Consistent body, face, colours, accessories and lighting in every cell.
SUBJECT:
```

### penguin

```text
An ORIGINAL cheeky stocky emperor penguin chick. Deep midnight navy short downy feathers, those comical big icy blue eyes under angular raised expressive brows, milky white face and belly, golden coral beak and bright orange three-toed webbed feet. Tiny sleeveless chartreuse bomber vest with a black high collar, flipper wings curled into fists like tiny boxing mitts. Streetwise manic day trader energy. Smug overconfidence makes this a riotously funny meme animal.
```

### capy

```text
An ORIGINAL deeply unbothered chunky golden brown capybara. Extremely recognizable long blunt rectangular snout with black nose, tiny rounded ears, sleepy narrow eyes, endearing calm deadpan expression, tiny tangerine with a single green leaf balanced on top of his head in every pose, thick teal terrycloth spa towel looped around the neck like a martial arts scarf, no other clothing, short powerful chocolate brown paws. Unmistakable viral chill capybara energy. Individual wiry golden fur.
```

### bandit

```text
An ORIGINAL wildly mischievous raccoon, large expressive emerald eyes in the iconic charcoal black eye mask of a grey raccoon, white V eyebrow markings, expressive smart grin, two pointy furry ears one with a small gold hoop, silver tipped detailed fur, compact curved fluffy black and grey ringed tail close to the back, violet ninja bandana neck scarf with a short knot, bare furry charcoal paws. Unmistakable trash panda chaos in his face.
```

### Combat poses

```text
All six are exactly the SAME compact, charming bipedal creature, large head about half of height, two short arms and two short legs, compact feet. All shots same fixed eye-level game camera, THREE QUARTERS facing SCREEN RIGHT, visible face, full body and feet, tiny gap around each, same body proportions.
Top row LEFT 1: fighting idle, smirk, feet planted apart, curled paws raised ready, eyes open looking screen-right. CENTER 2: crouch in anticipation for a strike, lowers shoulders and draws fist BACK, determined eyes narrowed. RIGHT 3: explosive powerful action pose lunging to screen right throwing a big straight punch extending the forward paw far to the RIGHT, mouth open, dynamic twist in torso.
Bottom row LEFT 4: flying high side kick with one foot extended towards screen right, other knee tucked up, both feet off ground, strong foreshortening. CENTER 5: impact reaction reeling BACK to the LEFT with staggered legs, eyes squeezed, mouth open in comical shock. RIGHT 6: dramatic guarding pose, forearms raised together in front across face, crouched, peeking over paws.
It is VITAL that these six poses all have full bodies with clean transparent margins around all of them. Exactly 3 columns and 2 rows.
```

### Motion and action

Use the original generated combat sheet for the same animal as the reference for each of the following two calls.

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
IMPORTANT: empty space around sprites must be 100% clear alpha=0. NO atmospheric background or lighting behind silhouettes. Keep clear of the outer canvas edges with at least 22px padding on each side.
```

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
IMPORTANT: empty space around sprites must be 100% clear alpha=0. NO atmospheric background or lighting behind silhouettes. Keep clear of the outer canvas edges with at least 22px padding on each side.
```

### Alpha cleanup

These three follow-up edits referenced the corresponding original generated sheet. The outputs replace those three originals at packing time.

```text
Background extraction ONLY. This is my game asset sheet of my golden capybara with tangerine on head and teal towel. REMOVE the entire background including ALL white or coloured residue and shadows and make it fully TRANSPARENT clean alpha around and between each individual full body. Imagine it will be used on black ground. Preserve EXACT six characters including stunning 3D materials, anatomy, full bodies, style, facial expressions, outfit, gestures, positions, proportions, size, spacing and 3 columns x 2 rows layout. 1536 by 1024 transparent PNG. No redesign, no outlines, no grid marks no text no crop. No drop shadows. Everything except the figures must be fully erased to zero opacity.
```

```text
Background extraction ONLY. This is my game asset sheet of my silver raccoon with purple scarf. REMOVE the entire background including ALL white or coloured residue and shadows and make it fully TRANSPARENT clean alpha around and between each individual full body. Imagine it will be used on black ground. Preserve EXACT six characters including stunning 3D materials, anatomy, full bodies, style, facial expressions, outfit, gestures, positions, proportions, size, spacing and 3 columns x 2 rows layout. 1536 by 1024 transparent PNG. No redesign, no outlines, no grid marks no text no crop. No drop shadows. Everything except the figures must be fully erased to zero opacity.
```

```text
Background extraction ONLY. This is my game asset sheet of my golden capybara with tangerine on head and teal towel in 6 poses of the original motion sheet (smile, two run, jump, crouch, victory). REMOVE the entire background including ALL white or coloured residue and shadows and make it fully TRANSPARENT clean alpha around and between each individual full body. Imagine it will be used on black ground. Preserve EXACT six characters including stunning 3D materials, anatomy, full bodies, style, facial expressions, outfit, gestures, positions, proportions, size, spacing and 3 columns x 2 rows layout. 1536 by 1024 transparent PNG. No redesign, no outlines, no grid marks no text no crop. No drop shadows. Everything except the figures must be fully erased to zero opacity.
```
