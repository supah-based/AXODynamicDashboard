# AXO Streams 0.3.26

## Research and design decisions

The workflow starts with choosing a network, then a token, then checking the exact pool. [Terminal’s discovery guide](https://docs.terminal.trade/docs/trenches/navigating-the-interface) shows how traders filter by token age, trades, volume and liquidity. AXO places chain breadth above the same filtered desk and lets readers take a shortlist into the comparison view.

[Phantom’s token security guide](https://help.phantom.com/articles/52627052972819) recommends reading several signals together. The setup shows the evidence for core checks, on-chain identity and an observed exit quote or simulation separately. A verified identity says nothing about a token’s future value or tradability. Conviction still measures evidence. Profit rates still require the existing historical sample.

[Chrome’s element-scoped view transitions](https://developer.chrome.com/blog/element-scoped-view-transitions) keep user-triggered selection changes local to the signal board. Other browsers use a short reveal when supported. Automatic data arrivals do not trigger either effect. The ticker can be paused or stopped, following [W3C guidance for moving content](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide).

## Using the desk

- The chain strip shows the 24-hour DEX volume change when available. A dot and count indicate pool coverage instead when volume is absent. The lower bar shows rising, unchanged and falling tokens over one hour. Each token contributes one current pool on its chain, following the same selection as Market pulse. Unknown changes are omitted. Counts cover the desk sample and are independent of table search.
- On wide screens, use the ranked list beside the selected setup. Use J or K to cycle, / to search pools and Ctrl+K or Cmd+K for the finder. The sliders beside the sidebar title open display preferences. On phones, tap Explore first. Compact spacing, reduced motion and single-key shortcuts are local preferences. System reduced motion takes precedence.
- Copy the token address from a setup or open Review evidence to inspect full identities. Add up to three exact pools across Setups and All pools. Each comparison bar uses zero and the largest selected value for that metric. Expanding Contract & pool reveals both identifiers and observation time.
- When no setup qualifies, an activity list shows up to three current pools by five-minute volume. It requires positive buy and sell counts and at least $25,000 in observed liquidity. Promoted, excluded, warned and restricted rows are omitted. These are research leads only. They never enter the signal book or paper trader through this display.
- Price history now plots dollar volume below verified candles. Each bar shares the corresponding candle’s time and color, using zero and the largest displayed volume as bounds. Missing intervals remain blank. Arrow keys move the readout, including open-to-close change. The volume icon toggles the pane without refetching the data.
- Explicit contract inspection can expand a project card while the reading anchor protects its neighbors. Earlier responses remain tied to their own token.

## Operator checks

Deploy the matching dashboard HTML, work files and assets together. Serve /terminal.css, /terminal.js and the three /type/*.woff2 files from the same origin. The [Space Grotesk](https://fontsource.org/fonts/space-grotesk), [Geist](https://fontsource.org/fonts/geist) and [Geist Mono](https://fontsource.org/fonts/geist-mono) Latin variable fonts include their OFL licenses in outputs/assets. There are no new environment keys, database migrations, wallet permissions or order types.

1. Restart the application through the normal release procedure. Check /api/release for 0.3.26 and the deployed commit.
2. Run `node work/test-intelligence-routes.mjs` against the restarted instance. Verify the font responses and JavaScript paths. Purge mismatched cached HTML, JS and CSS if assets were previously cached.
3. Run `node work/test-trading-desk-browser.mjs` with headless Chrome. Check Setups with multiple, single and zero qualifying entries, comparison across views and the volume toggle. Also run `test-project-browser.mjs`, `test-risk-chart-browser.mjs` and `test-reading-layout-browser.mjs` on a local test instance.
4. Check a narrow phone and a desktop in both themes. Reopen display preferences after refresh. Verify that a quote that ages out loses its active score and that the wallet and Ask Axo bar stay in place.
