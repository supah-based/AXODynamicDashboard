# AXO Streams 0.3.61 · Full-screen Arena

## What changed

Open the controller in Streams to play, or visit `/arena/` directly. The lobby, tour and gameplay use the entire viewport. Press the fullscreen control to hide browser chrome on supported devices. The top-left arrow returns to Streams. The habitat is still at `/pet/`.

The picker covers eleven games. Use left and right to change stage or open Rules & stages. Press Enter from the lobby background for guest practice. Use Tour to orbit, tilt and zoom. Try jumping just before landing, a quick down tap near the apex, or an angled air dodge in a platform match. Dodging up consumes an air jump. A gold arrow helps locate an off-screen objective.

## Operator checks

1. Follow the existing release process. Preserve the environment, runtime data, pet records, sessions, XP and paper ledger. No new dependencies, payments, keys, or schema migration are required. Leave trading and payout settings unchanged.
2. Verify the target checkout and run `pnpm run test:arena` with Node 24. Update the browser assets and the room server together. Wait for active matches to finish before restarting the existing Streams service.
3. If the reverse proxy filters paths, forward both `/arena` and `/arena/` to Streams. Keep `/pet/*`, `/api/pet/*` and the WebSocket upgrade for `/api/pet/arena`. Revalidate cached HTML, JS and CSS.
4. Visit `/arena?mode=ball` and verify the redirect preserves the mode. Try the stage picker, tour, guest practice, exit and return. Check portrait and landscape controls and a private invite in a second session. Existing Pet links should still work. No wallet is needed for practice.
5. On a local test instance with Chrome and Playwright installed, run `pnpm run test:arena-browser` and `node work/test-pet-browser.mjs`. The separate `node work/test-pet-live-browser.mjs` fixture needs a free loopback port 43187. Run it on a test host, away from the production service. It uses disposable accounts.

If a route, game load, or WebSocket smoke check fails, restore the previous client and server versions together and keep the existing runtime data.
