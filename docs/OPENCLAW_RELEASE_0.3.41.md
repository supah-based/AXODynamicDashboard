# AXO Streams 0.3.41 · Pet finishers

Open [AXO Pet → Battle](https://streams.axo.vision/pet/#battle), choose a fighter and select **Preview ultimate**. The **E** button beneath the fighter picker previews the quick special. Previews leave the daily match and XP untouched.

| Pet | E · Special | F · Ultimate | Finishing shot |
| --- | --- | --- | --- |
| AXO | Whale Bid | Whale Wake | Ride a breaching whale as the camera rises with the surf. |
| Runner | Gas Boost | Gas Wars | Race a rocket along a row of green candles in a low tracking shot. |
| Cat | Bear Trap | Short Squeeze | Claw through red candles as the camera switches sides. |
| Shiba | Diamond Paws | Much Moon | Toss a paw coin skyward and follow it down into the slam. |
| Frog | Liquidity Grab | Rug Pull | Yank a woven rug out from under a rival in a high-to-low shot. |

## Playing

- **Community arcade** uses E and F on the keyboard or Pet and Ult on touch. The pet determines the animation and sound. Lineage gives F its range, timing, damage and extra effect. All six lineages work with every pet. The small camera move during a live cast keeps movement aligned with the arena. A deciding strike can get a longer camera move during the skippable replay.
- **Moon Gate** uses 5 for the pet special and 4 for the ultimate. The ultimate still costs four energy and deals 43 base damage. The attack and the rival's reply use the same timeline as the hit sounds and HP bars.
- **Accessibility** respects the effects mute button and the device's reduced motion preference. The game continues if audio cannot start.

## Deployment

Let active rooms finish, update the server and Pet web assets together, restart Streams and refresh cached scripts and styles. Keep the existing WebSocket proxy. Check that `/pet/ultimate.js` serves JavaScript and `/pet/ultimate-fx.wav` serves WAV audio. The effects bank contains five original Sound effects, each 2.4 seconds long, in the fighter order above. The browser decodes it locally after a gesture. This release adds no service, key, payment, dependency or XP change.

## Verification

Run the combat, animation, rig, field and room checks with `node work/test-pet-combat.mjs`, `node work/test-pet-animation.mjs`, `node work/test-pet-rig.mjs`, `node work/test-pet-field.mjs` and `node work/test-pet.mjs`. With Streams running locally, use `node work/test-pet-stickers.mjs` and `node work/test-pet-browser.mjs` to exercise the previews, audio, layouts and guest flow. Run `node work/test-pet-live-browser.mjs` separately on a free loopback port 43187 for the signed two-player fixture.
