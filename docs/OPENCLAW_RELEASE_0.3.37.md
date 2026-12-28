# AXO Streams 0.3.37 · AXO Pet characters

In [My pet](https://streams.axo.vision/pet/) and [Moon Gate](https://streams.axo.vision/pet/#battle), each of the six AXO lineages now uses a skinned model with an animated face, signature equipment and an individual stance. Tidefall keeps the same actions, game rules and server timing. Saved pet and NFT inventory data are unchanged.

## Deployment

1. Deploy the application and assets together. Keep the existing Three.js dependency, including its `examples/jsm/loaders` and `examples/jsm/utils` files. Include both `outputs/axo-pet/runner*.glb` models and all six `runner-0.webp` through `runner-5.webp` stills. The server handles local module imports and gzip delivery. Preserve the content encoding and existing same-origin content policy.
2. Restart Streams. Confirm `/api/release` reports 0.3.37 and the deployed commit. Verify GET requests to `/pet/runner.glb`, `/pet/runner-lite.glb`, `/pet/runner-0.webp` and `/pet/addons/loaders/GLTFLoader.js` return 200. Both model routes should return `model/gltf-binary`. The app uses the existing runtime dependencies. No Blender installation, new credential or database migration is needed on the server.
3. Check drag rotation, all six lineages, changing gear, the daily duel and four-player practice. On a private test server run `node work/test-pet-rig.mjs` and `node work/test-pet-browser.mjs`. Set `AXO_TEST_URL` to that server if needed. The separate `node work/test-pet-live-browser.mjs` fixture owns loopback port 43187. Use a development machine with that port free.
4. For rollback, restore the previous server, client and assets together. Retain the existing runtime data. Earlier installations should also follow [the community pilot prerequisites](OPENCLAW_RELEASE_0.3.35.md).

[Art pipeline and source notes](AXO_PET_ART.md)
