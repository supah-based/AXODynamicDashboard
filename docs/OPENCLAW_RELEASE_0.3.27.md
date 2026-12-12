# AXO Streams 0.3.27

## Explore as a visitor

- Select **Find a project** under the Ask bar, or open Find with Ctrl+K or Cmd+K. Search loaded projects by name, ticker, address or pool. Paste a token address and choose a network to check for other pools. Solana addresses preserve case.
- AXO only queries the selected network after the user chooses it. A single exact result opens its project stream. For multiple pools, the user selects one. A new search or network selection cancels the previous request.
- A guest who enters a single contract in a question can open public lookup directly from the access panel. Only the address goes into the search field. AXO does not submit the draft.
- Find shows quick actions for new visitors. After navigation it shows up to three previously visited public views. These use the browser history of this tab, preserve stream filters and scroll position, and reset across wallet changes. Find also locates display settings, access, save and manage actions. The Saved filter can save the current stream when the list is empty.
- Keyboard users can skip to the cards, use the arrows in Find and close it with Escape. Drawer controls stay visible while scrolling and focus returns to the opener when available.

## Holder access

The access panel uses the existing access policy and signed wallet status. It distinguishes a missing sign-in, a minimum balance, a daily allowance, and a failed status check. Verification never resubmits a question or starts the microphone. The user returns to the original control. The live button runs the current holder check before audio capture. The existing credit preview stays in AXO Credits.

## Deployment and verification

Deploy the matching dashboard HTML, scripts and terminal stylesheet together through the normal release process. Restart and confirm `/api/release` reports 0.3.27 and the deployed commit. No new environment keys, permissions, migrations, tier thresholds or execution changes.

Run these against a local test instance with Chrome. The journey suite simulates wallet, microphone and project responses. The holder suite uses an isolated signing fixture.

```sh
node work/test-access-journeys-browser.mjs
node work/test-holder-browser.mjs
node work/test-reown-holder-flow.mjs
node work/test-wallet-lifecycle.mjs
node work/test-usability-browser.mjs
node work/test-workspace-ux-browser.mjs
node work/test-trading-desk-browser.mjs
node work/test-intelligence-routes.mjs
```

Check the public Find flow on a phone and keyboard, including two pools for a token. Check that the signed workspace uses its own allowances and that closing a panel keeps the original stream and question. Use an operator-controlled test wallet for any live sign-in check.
