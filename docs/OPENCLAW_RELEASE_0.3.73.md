# AXO Streams 0.3.73 · Shared navigation and Raids projection

Streams, standalone Arena and Raids use the same OS, Streams, Arena and Raids icons. The underline marks the current app. Smaller layouts can open the same links from the layers button. Returning to Streams restores the saved stream from the current browser tab. Embedded pets continue to use their parent’s navigation.

Raids renders AXO as a moving relief made from the existing artwork. The portal includes orbital trails, code, projected points, a pointer reveal and a Source toggle. Replay restores the animated portrait. The motion control and the device’s reduced-motion preference take priority.

## Deploy Streams, Arena and Raids together

1. Preserve the running revision, configuration, receiver and private runtime. Follow the [0.3.72 notes](OPENCLAW_RELEASE_0.3.72.md) for earlier releases. No new keys, permissions or database migrations are required.
2. Use Node 24 and `pnpm install --frozen-lockfile`. Deploy the complete reviewed revision, restart the single Streams process and refresh cached frontend assets. Verify that `/axo-products.js` serves JavaScript and all three headers load. Keep the existing private Telegram forwarding route restricted.
3. On a Chrome-capable runner, run `pnpm run test:project-raids` and `pnpm run test:raid-services`. With a local Streams server on port 43187, run `node work/test-arena-section-browser.mjs` and `node work/test-pet-browser.mjs`. These checks use test data. No posting or wallet transactions are needed.

## Install the same navigation on www.axo.vision

The OS homepage is hosted separately. Updating Streams alone will leave the OS header unchanged.

1. Copy the reviewed `work/axo-products.js` from this release into the OS public asset directory as `axo-products.js`. Serve that local file from the same origin as the homepage.
2. In the actual OS homepage template, add this one script after the existing station script in the head. Keep the existing Apps launcher, wallet and motion control.

```html
<script defer data-axo-os src="/axo-products.js?v=0.3.73"></script>
```

3. Rebuild and reload the OS site. Check that the component appears once in `[data-os-top]` after `[data-motion]`. The OS version uses absolute public links to Streams, Arena and Raids. At 1050 px or below, the layers button opens the four destinations. Confirm the wallet, Apps, feed inspector and menu are reachable at 320, 390, 768 and 1440 px. No changes are needed in the OS renderer.
4. Verify the cross-product links from both domains. On Streams check that a selected chain survives a round trip through Raids and Arena. In Raids, check Source, Replay, pause and reduced motion. Report the deployed revisions on each host separately.

To roll back, restore the previous Streams revision and remove the opt-in script from the OS template. Refresh cached frontend assets on each host.
