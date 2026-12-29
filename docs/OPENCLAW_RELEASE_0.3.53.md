# AXO Streams 0.3.53 · Scout Rush duels

## Challenge a friend

Open `/pet/#log` from the Arena or Hatchery. Select a network or All chains, choose **Challenge a friend** and sign in with a wallet. Copy the invitation or use the system share sheet. Your friend opens the private link and joins with a different verified wallet. Opening the link alone leaves the seat free. The first other wallet to accept takes it. The host can start once both pets are online.

The lobby closes after five minutes. There is a three-second countdown, then three 18-second rounds on liquidity, one-hour trading volume and turnover. Tap a pool or use A/B or 1/2. Only the first answer counts. Each reveal lasts four seconds and starts when both answers arrive or the timer runs out. Accuracy wins. Equal scores draw. Both players can request a rematch for two minutes after the result.

## Data and rewards

- The host selects any of the five Streams chains. Each question compares two different projects on the same chain. All chains allows the chain to change between rounds.
- The server draws both players’ questions together at match start. Readings are no more than two minutes apart within a pair and must remain under ten minutes old for the full match. Only eligible pools with positive price, liquidity and hourly volume qualify. Close calls under 5% are skipped. When the feed cannot support three questions, retry later or host with All chains.
- The server controls timing and scoring. Opponents receive lock status only until the reveal. Reconnecting with the same signed wallet resumes the same seat, clock and pick. Public player details include pet form and lineage. Wallet addresses stay private.
- Both players must answer at least two rounds for a scored record. A correct answer earns 2 pet play XP. Winning adds 2 XP. A draw pays only for correct answers. Each wallet can earn 24 Scout Rush XP per UTC day. The server persists both players’ results together, including wins, correct answers, XP and the daily counter. Passport displays the totals. A rematch starts with a new match ID. Leaving early cancels the game without awarding XP. Network disconnects leave the clock running.
- Play XP contributes to the Streams pet level. The AXO.pet Hatchery, epoch XP, token balances and trading are unchanged. Guest practice remains free and unscored. Results link to the original token and pool in Streams.

## Deployment

Deploy the whole revision after active games finish. Restart Streams with the new Pet client assets and server code. Preserve the existing pet data directory. No data migration or new secrets are needed. The existing `/api/pet/arena` WebSocket endpoint now accepts `mode=rush`. Keep WebSocket upgrades, query strings, origin and wallet session cookies intact. The game expects the same single room service as Arena. A restart clears active matches. Stored pet progress survives.

Confirm `/api/release` and the new `/pet/duel.js` and `/pet/duel.css` routes. Test an invite using two separate browsers or profiles on the deployed origin. A loopback invitation stays on that machine. Check that the selected chain matches, a reload after locking a pick preserves it, and both Passport pages show the resulting XP.

## Tests

- `node work/test-pet-rush-server.mjs` uses a controlled clock for privacy, timeouts, wallet changes, replay protection, awards, the cap and UTC rollover.
- `node work/test-pet-rush-live.mjs` runs with two disposable wallets and a temporary data store on port 43187. Run it on an isolated test machine with that port free. It supports `AXO_CAPTURE_DIR` for screenshots and `AXO_RUSH_SNAPSHOT` for a recent public candidate array containing Base pools.
- `node work/test-pet-live-browser.mjs` uses the same isolated port for the existing match and cup flow. Run these tests sequentially. Run `node work/test-pet-rush.mjs` against the normal local preview to verify guest drills.
