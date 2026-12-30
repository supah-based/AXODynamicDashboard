# AXO Streams 0.3.71 · Raids desktop

The standalone Raids home and project setup now use the AXO OS layout. AXO materializes from particles sampled from the illustrations. Panels reveal in sequence. Replay repeats the effect without reloading the project or altering its settings. The header motion toggle remembers the browser's choice. Reduced motion takes priority, and animations pause when the page is hidden.

The finder searches the current project directory in the browser by name, ticker or contract. Type `/` for tools. Results show the chain and shortened address so users can distinguish similar listings. The Agent terminal displays setup configuration and identity status from the existing project endpoint. Enabled configuration does not confirm the VPS receiver or a specific chat's permissions.

## OpenClaw rollout

1. Preserve the running revision, service environment, receiver and private runtime. Follow the [0.3.70 deployment notes](OPENCLAW_RELEASE_0.3.70.md) if upgrading from an earlier version. A working 0.3.70 installation needs no new keys, bot changes or data migrations.
2. Install the reviewed revision with Node 24 and `pnpm install --frozen-lockfile`. Run `pnpm run test:project-raids` and `pnpm run test:raid-services` on a Chrome-capable runner. Deploy all assets and restart the single Streams process. The asset router has changed.
3. Keep the existing private Telegram forwarding route blocked from public access. Serve the new public files `/raids/os.css`, `/raids/finder.css` and `/raids/finder.js` along with the updated Raids shell. Refresh cached HTML, JS and CSS. Keep APIs uncached.
4. Verify `/raids/` and `/raids/?raidTab=projects&projectRaid=new` at desktop and mobile widths. Check Replay, pause, keyboard selection and the Trace, Projects and Holders controls. No posting, registration, token lock or real X action is needed to check the interface.
5. For a dedicated bot, verify `pnpm run raids:check --dedicated` inside the configured service environment. Report the deployed revision, verified username and any unresolved setup checks. Keep secrets and personal data private.
