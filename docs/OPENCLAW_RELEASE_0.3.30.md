# AXO Streams 0.3.30 • Project scores

Each compact project card has one upper-right reading. Hover, focus or tap it to see both values. Escape, scrolling or tapping away dismisses the tooltip. On a full project card the button also opens the score breakdown. The shield opens the evidence and score history.

- The number is the AXO research score out of 100. It uses the same calculation and risk caps as Discovery. A dash means the market observation needs refreshing.
- The arc shows conviction out of 100. Live setups use current conviction for that pool. Other sampled pools can show a separate reading from the paper strategy’s entry checks. The tooltip identifies the source. These checks use cached observations and never issue a signal, request a trade or place an order.
- A dashed ring means conviction is unavailable. A measured zero has a continuous empty track. The client matches the chain, token, pool, provider and observation time and removes expired readings. Risk flags suppress conviction. Neither scale measures the probability of profit.

## Release checks

Update the frontend and backend together using the existing Streams procedure. Restart only the Streams service and preserve the private runtime directory and database. Verify that `/api/release` reports 0.3.30. No new credentials, storage migration or scheduled jobs are needed.

With the isolated app running on port 43187, run `npm run test:markets`, `node work/test-signal-book.mjs`, `node work/test-axo-score.mjs` and `node work/test-discovery-rich-browser.mjs`. Verify one reading per card, matching project and Discovery scores, distinct missing and zero states, and no overlap with Watchlist or trade controls. The trading desk response can include a dated `entry` on each sampled row. It can be null when evidence is incomplete.
