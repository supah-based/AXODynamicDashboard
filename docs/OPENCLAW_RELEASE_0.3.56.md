# Streams 0.3.56 · AXO Raids services

Start at `/raids` or **Markets → AXO Raids → Services**. The project team and holder views lead to distinct setup steps. Deep links use `/raids?raidTab=studio`, `/raids?raidTab=packt`, `/raids?raidTab=events` and `/raids?raidTab=polls`. Proxy `/raids` and its query to Streams. Preserve the current `/api/raids` routes, new CSS and JavaScript files, same-origin cookies and HTTP Origin. Deploy the server and dashboard assets together.

## Access and onboarding

| Service | Access |
| --- | --- |
| [Telegram projects](PROJECT_RAIDS.md) | Verified manager wallet, bot and manager admin permissions and one active standard [Robinhood GemPad AXO lock](PROJECT_LOCK.md). Default 5,000,000 AXO. Members sign in, link Telegram and hold strictly more than the manager’s threshold in project tokens. |
| Events and holder polls | Included with the active Telegram project. Managers can schedule one-hour events, create polls and close them. Eligible members can RSVP, export an event, vote or revise one vote. One choice per wallet and Telegram account. Results are advisory. The invite is a link for members. Creating an activity sends no announcement. |
| [X Studio](PROJECT_X.md) | Managers authorize their X account and set a separate, strictly higher token threshold. Contributors propose original text and an optional JPEG or PNG and description. Each project manager approves or declines an immutable submission. Access is checked again for both people before publishing. No contributor receives a credential. |
| [PACKT](PACKT.md) | Independent of Telegram. A verified X project with an active 5M AXO lock may start a group. Each joining X project needs a separate 1M AXO lock and host approval. A read-only X connection suffices. One lock ID backs one PACKT seat. The registry is independent of Telegram. Projects can share updates and offer to co-host events. |

The same qualifying lock can be checked once in each registry. The app reads existing locks on Robinhood. It has no transfer, staking, approval or withdrawal function. Group membership never triggers an X action. There is no automation or reward for reciprocal activity. See [X policy](https://help.x.com/en/rules-and-policies/authenticity).

## Operator rollout

1. Compare the host and release SHAs and review the [0.3.55 prerequisites](OPENCLAW_RELEASE_0.3.55.md) if not installed. Drain games first. Preserve private state, single-writer configuration, webhook ownership and operator customizations. Take a consistent backup. In addition to existing community records, the project store now includes private submissions, images, wallet and Telegram attribution for authorization, and hashed participation records. Keep it outside public paths. Treat backups as private.
2. Keep production integrations disabled during staging. Verify the existing project Telegram pairing on a controlled system and use an eligible manager-owned lock only with consent. Confirm threshold configuration. Do not spend or transfer tokens for testing.
3. For hosted X connections follow the [X setup guide](PROJECT_X.md). Use one authorized application with explicit X OAuth consent. The OAuth return goes to `/api/raids/projects/x/callback`, clears the query and completes through a same-origin POST bound to the signed wallet session. Disable query logging on the return route, request-body logging, caching and analytics on private APIs. Allow a 1,410,000-byte body on the draft submit endpoint. Never request third-party credentials. Do not enable private app intake on the hosted platform.
4. Test accounts and operator permissions on isolated state. Exercise the wrong account, balance equal to threshold, expired lock, revoked permissions, manager pause mid-upload, rejected proposal, duplicate approval and uncertain delivery. The review queue accepts three submissions per wallet or Telegram identity per project in 24 hours. A draft can be approved for 48 hours. A confirmed or ambiguous publication cannot be resubmitted automatically. Check the actual X profile if delivery is uncertain. Real posts require explicit approval of the account and content.
5. Check event and poll links from a second session, revised answers, cancellation, private results, PACKT host invitation, membership approval and renewal. The Apeforge group in the previews is sample data. Do not register any real account or group without the owner’s approval.
6. Verify `/api/release` and smoke-test all eight tabs, the old AXO pilot room and Pet links. Report separate readiness for Telegram, X, PACKT and GemPad. The local tests use simulated accounts, locks and provider responses.

Run `pnpm run test:project-raids` and `pnpm run test:raid-services` with Node 24 and Chrome. For the dashboard run `node work/test-intelligence-routes.mjs` and `node work/test-pet-browser.mjs` with a local server.

## Recovery

Disable Project Raids and X connections independently on the host. Drain in-flight publications before restart. Preserve the encrypted X vault, its key, project and PACKT registries, lock reuse protections, membership records, delivery evidence and pending drafts. Restore compatible application code and assets together. Never replay a public action to clear an unknown delivery. Rotate compromised operator credentials and revoke affected authorizations in X.
