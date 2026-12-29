# AXO PACKT · Project groups

Open `/?view=compact-intel&stream=home&room=raid&raidTab=packt`. A wallet can bring several projects to the same group. Each project must control its own connected X account and qualify separately. Apeforge is an example of a group name. The release creates no group, assumes no ownership of project handles and makes no live posts.

## Start and join

1. Confirm [X Studio configuration](PROJECT_X.md) and [GemPad verification](PROJECT_LOCK.md). PACKT follows X Studio availability and works independently of Telegram setup. Its X integration only requires identity access. A read-only connection is sufficient. Until configured, the page displays the access tiers and a disabled setup preview.
2. Sign in with the wallet that owns the existing standard AXO lock on Robinhood. Authorize the project account in X Studio. X API reads may use the project's developer quota. Reconnect the same account and app if its grant expires or is revoked.
3. Choose **Start a group** and complete the public group description. Host access requires a single active lock of at least **5,000,000 AXO**. Copy the invitation link to share the group listing. Anyone can see the group description, host handle and count of seats with unexpired locks. A link alone grants no board access.
4. To apply, choose an X account and a separate active lock of at least **1,000,000 AXO** per joining project. Each numeric X identity may appear once per group. A host approves or declines applications. Pending applications expire after seven days or when the lock ends, whichever comes first. The applicant can withdraw.
5. The host can remove a member. Members can leave from the board. Lock info lets a wallet recheck an extension or verify a replacement. A pending ID is reserved until the request is released. Once approved, that lock ID stays bound to its PACKT seat and cannot back another seat, including after departure. The PACKT ledger is independent of the Telegram project registry. No lock is pooled and no transaction is initiated in Streams.

## Group board

Members share original project updates, creative briefs and co-host invitations inside Streams. An optional source link must use the connected account's handle and a numeric X status ID. The URL is supplied by the member. PACKT validates its format and handle without fetching or verifying the post itself. Teams can offer help and edit their offer. Authors and hosts can close or remove a collaboration. Dates are displayed in local time.

Each group supports up to 50 seats including pending requests and retains its latest 100 board items. Hosts see pending messages. Approved members see the group roster and board. Wallets and lock IDs of other projects stay private. The public directory uses the recorded lock expiry. Every board access and change rechecks the signed wallet, active on-chain lock and X identity for the acting seat and host. Approval rechecks the applicant. Revoked connections, rejected ownership, removed members and expired locks prevent access. A host must renew before members can resume. Leaving or withdrawing only requires the registered wallet.

PACKT has no cross-account publishing, social engagement tasks or rewards. [X authenticity rules](https://help.x.com/en/rules-and-policies/authenticity) prohibit exchanging engagement. [X automation rules](https://help.x.com/en/rules-and-policies/x-automation) prohibit automated likes.

## Operator checks

- Preserve the private `raid-room.json.projects.json.packt.json` state, including lock assignments and team history. Keep one writer and do not cache `/api/raids/projects/packt` or its subroutes. No OAuth secrets are stored in the group file.
- Run `node work/test-packt.mjs` and `node work/test-packt-browser.mjs`. Tests use synthetic sessions, lock data and X accounts. The Chrome test uses the real Raid Room panel and PACKT handler. Set `AXO_CAPTURE_DIR` to an existing directory to save sample screenshots.
- Before a production pilot, verify manager identity, account revocation, below-threshold refusal and expiration with consenting test owners and existing locks. Do not fund a test lock. No positive live lock or X token was used during development. Preserve the private state across a rollback.
