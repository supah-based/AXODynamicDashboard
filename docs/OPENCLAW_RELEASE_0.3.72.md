# AXO Streams 0.3.72 · Raids hologram and guided setup

Raids opens in night mode with a day theme switch, a fullscreen option and a holographic AXO. The projection sheds characters and rebuilds on a loop. The motion toggle pauses the effect. Device preferences for reduced motion override it.

The desk explains two ways to participate. Project owners verify their AXO lock, connect the Telegram bot and set holder rules. Eligible holders can preview a public X link and confirm sharing it in their project's Telegram chat. The AXO room hosts separate group rounds. The three-step guide uses local examples and sends nothing. Use `?` for the guide and `/` for the app launcher outside text fields.

## OpenClaw rollout

1. Preserve the running revision, service configuration and private runtime. Follow the [0.3.71 notes](OPENCLAW_RELEASE_0.3.71.md) when upgrading from earlier releases. This update requires no new credentials or schema changes.
2. Use Node 24 and `pnpm install --frozen-lockfile`. Run `pnpm run test:project-raids` and `pnpm run test:raid-services` on a Chrome-capable runner.
3. Deploy the whole revision and restart the single Streams process. Confirm that `/raids/desktop.js` and `/raids/desktop.css` are publicly served with correct MIME types alongside the updated shell and ghost script. Refresh cached frontend assets. Keep the private receiver restricted and leave APIs uncached.
4. Check `/raids/`, `/raids/?raidTab=raid` and `/raids/?projectRaid=new` at desktop and mobile widths. Verify the guide, navigation, motion controls, reduced motion and day theme. Confirm that Replay and opening and closing the guide preserve partially completed setup fields.
5. For a dedicated bot, run `pnpm run raids:check --dedicated` inside the configured service environment. Report the deployed revision and any remaining setup issues without exposing secrets. These checks require no posts, token locks or registrations.
