# Project X connections for Studio and PACKT

Use the hosted OAuth app for external communities. Each manager signs in to Streams with a wallet, identifies the intended X account and authorizes it on X. A project token balance may qualify someone to draft content in Studio. The account manager reviews and approves each publication. A PACKT-only connection requests read access for account verification.

The adapter can create one original text post with an optional image. It has no endpoint for automated likes, replies, reposts or following. Do not organize engagement exchanges or offer rewards for X activity. Review [X authenticity rules](https://help.x.com/en/rules-and-policies/authenticity), [automation rules](https://help.x.com/en/rules-and-policies/x-automation) and the [developer agreement](https://docs.x.com/developer-terms/agreement) before enabling the integration. Confirm the operator’s permitted use and API capacity with X.

## Configure the operator

1. Create a confidential **Web App** in the [X Developer Console](https://console.x.com/). Configure OAuth 2.0 user authorization. Set read and write permissions for Studio, or read permissions for a PACKT-only deployment. Set the exact production callback to `https://streams.axo.vision/api/raids/projects/x/callback`. For another host use its own HTTPS origin and the same path. Do not add a trailing slash.
2. Set `AXO_PUBLIC_ORIGIN` to the canonical HTTPS origin, for example `https://streams.axo.vision`. Provide `AXO_PROJECT_X_KEY` as a unique, securely generated 32-byte value in standard padded base64. Generate and store it in the server secret manager. Keep a recoverable encrypted backup separate from the data file.
3. For the hosted flow set both `AXO_PROJECT_X_CLIENT_ID` and `AXO_PROJECT_X_CLIENT_SECRET` from the operator’s OAuth 2.0 app. A signing key, OAuth 1.0 API key, app-only bearer token or a personal X password cannot replace these credentials. Hosted mode takes precedence over manual credential intake. It rejects unexpected credentials from the browser.
4. Maintain one server process per private store. Preserve the request origin, cookies, callback query and POST bodies over TLS. Disable query logging on the callback. Disable body capture, caching, analytics and error payload collection for `/api/raids/projects/x/*`. Allow an encoded 1 MiB photo plus JSON overhead on the Studio submission route. Preserve the existing private store outside web roots and Git.
5. Restart the service. In AXO Raids, choose your registered community under Projects, then **Connect X account**. Use **X Studio → Accounts** for general account management. Sign in, enter a label and give the project’s **@handle** or numeric X ID. A handle is checked on the first successful authorization. Its permanent numeric ID then becomes the only identity that can reconnect to that slot. Select publishing access to enable drafts. The general account form starts with read-only access for PACKT. Connect on X with that account in the same browser and wallet session. Only a matching account can complete authorization. Each signed wallet can add up to eight slots, with a service-wide cap of 256. Unused self-service entries without a grant are cleared on new registrations after 24 hours. Before changing the hosted client ID or switching between private and hosted modes, disconnect and remove unused slots and plan migration for active PACKT seats. Keep the original application settings and encryption key available for rollback.

## Optional per-project credentials

Where the operator controls multiple authorized apps, add server-managed slots in `AXO_PROJECT_X_APPS_FILE`, an absolute path to a private JSON file accessible only to the service account. These can coexist with the hosted flow. Use lowercase slugs beginning with a letter, up to 48 characters including digits and hyphens. The `self-` prefix is reserved. Each app slot has one manager wallet and a unique expected X ID. Example placeholders must be replaced on the host.

```json
{
  "forge": {
    "label": "Forge Studio",
    "owner": "0x1111111111111111111111111111111111111111",
    "userId": "1234567890123456789",
    "clientId": "REPLACE_WITH_OAUTH2_CLIENT_ID",
    "clientSecret": "REPLACE_WITH_OAUTH2_CLIENT_SECRET",
    "readOnly": false
  }
}
```

Leave `AXO_PROJECT_X_SELF_SERVE` unset for external communities. The [X developer agreement](https://docs.x.com/developer-terms/agreement) restricts sharing API credentials. Only on a deployment controlled by the app owner with appropriate permission, and without the hosted app settings, `AXO_PROJECT_X_SELF_SERVE=1` enables entry of confidential app credentials over HTTPS. Those credentials are encrypted before persistence. Avoid sharing credentials with other parties, including operators of unrelated deployments.

No valid host configuration means X integration is disabled. A malformed operator file or incomplete hosted client pair disables all X connections until corrected.

## Lifecycle and delivery

- [Authorization Code with PKCE](https://docs.x.com/fundamentals/authentication/oauth-2-0/authorization-code) uses a five-minute, single-use state bound to the manager wallet, session and app. Restarting invalidates open challenges. The callback clears the code from browser history. The same-origin completion request checks the existing session and exchanges the code on the server.
- Read access requests `tweet.read users.read offline.access`. Studio adds `tweet.write media`. The current X documentation names the upload scope `media`. Older grants using `media.write` are recognized. [Get My User](https://docs.x.com/x-api/users/get-my-user) verifies the numeric account ID at connection and before publication. A username change cannot redirect a post to another account.
- The private file `raid-room.json.projects.json.x.json` holds encrypted OAuth grants and any self-service registrations, plus opaque indices. For file-based slots the operator config remains separate. Access tokens and refresh tokens never enter browser responses. Refresh rotation is persisted before further API calls. Keep the master key stable. Disconnect and clean up affected slots before replacing origin, client IDs, owners, grant keys or intake modes.
- The manager reviews the exact content and destination. After approval, the adapter can [upload an image](https://docs.x.com/x-api/media/upload-media), [set a description](https://docs.x.com/x-api/media/create-media-metadata) and [create one standalone post](https://docs.x.com/x-api/posts/create-post). Studio accepts a static PNG or JPEG up to 1 MiB. An upload or validation failure prevents posting. If delivery is unconfirmed after a network error, check the project profile. Do not automatically retry.
- Disconnect removes the local grant first and attempts [revocation on X](https://docs.x.com/fundamentals/authentication/oauth-2-0/user-access-token). Confirm removal in X connected apps if delivery was uncertain or compromise is suspected. An operator can stop new X activity by disabling the integration settings and restarting. Preserve delivery and account records for recovery.

## Verification

Run `node work/test-project-x.mjs` with Node 24. It uses mock X endpoints, disposable wallets and a private temporary directory. It checks all three setup modes, crossed wallet and session rejection, exact account binding, secret isolation, token rotation, upload, alt text, read-only restrictions, unknown delivery, duplicate requests and removal. A passing test does not confirm real account permissions. On an authorized staging account verify login, misselected account rejection, disconnect and revocation. A real post requires separate approval of its exact text, image and account.
