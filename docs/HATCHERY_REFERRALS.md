# Daily friend quest

Open [Hatchery → Quests → Friends](https://streams.axo.vision/hatchery/#quests/friends) with your signed Hatchery wallet. Use **Copy link** or **Share** to invite someone who wants to join. Mention the potential XP incentive. The link opens AXO.pet’s own first-touch onboarding flow. The friend must choose to join there using a new eligible wallet.

## What counts

- **Qualified** means AXO.pet recorded a new pet with verified X and Telegram identities. A native social qualification dated today in UTC counts for today's friend quest. Copying, sending and opening links never count. Neither a submitted wallet nor a browser timer proves a join. An incomplete or truncated referral list leaves today's count unknown.
- **Activated** tracks web invite claims. Both players need an eligible passport and current AXO review. The invited player can explicitly activate a pending, unexpired invitation. AXO.pet enforces first-touch attribution, verified identity uniqueness, holder eligibility and anti-abuse limits.
- **Rewarded** tracks native scout rewards. The invitee's welcome credit does not imply the inviter received XP. The inviter may still need holder verification or have reached the weekly reward cap. Pet and Epoch XP remain separate from any token program. Check the signed ledger for actual credit and epoch eligibility.

## Host checks

Deploy the signed bridge, client and `work/axo-hatchery-referrals.mjs` together. The Hatchery requests an optional native `GET /api/hatchery/referrals` at sign-in, hatch or refresh. Successful reads are projected to the signed session. Repeated reads reuse that result for two minutes unless explicitly refreshed. Optional reads have a 2.2-second timeout and no effect on care, posts, reviews or scouting. No graph, invitee identities, purchases or social handles are sent to the browser. The inviter's own copyable link is rebuilt exclusively from a valid AXO.pet join path.

`POST /api/hatchery-heat/referrals/activate` requires the existing signed wallet and accepts only its owner. The bridge checks a fresh pending invite, submits an empty body to AXO.pet's `/api/hatchery/referrals/activate` and verifies the returned settlement, renewed referral state, same pet, increased XP and the matching welcome Epoch ledger entry. Unconfirmed writes are never automatically repeated.

Run `node --test work/test-hatchery-referrals.mjs` and `node work/test-hatchery-client.mjs`. These use disposable fixtures. With authorized test accounts, compare signed invite, qualification date, activation and both players' actual XP histories before and after onboarding. Confirm that switching wallets clears the previous link and that repeating activation never credits a second time. If the deployed AXO.pet host lacks the matching native fields or handlers, report the corresponding capability as unverified. No new bot, token transaction or referral database is required.
