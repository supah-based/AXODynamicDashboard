# Project registration through GemPad

A manager signs in to Streams with the wallet that **owns** the lock. A verified Telegram administrator must connect the destination separately. An AXO lock by itself grants no access to a Telegram community.

## Manager flow

1. For an existing lock, use the signed manager lookup or enter the numeric GemPad lock ID. ID zero is valid. The lookup considers up to twelve entries from the manager’s normal token index. Ordering can change when a lock is removed. Use manual ID entry for older locks.
2. To create a lock, open [GemPad’s official lock page](https://gempad.app/create/lock), select Robinhood mainnet (4663), and confirm the exact [AXO token](https://robinhoodchain.blockscout.com/token/0x219b75d4068253cee3e83b8ad97ac8393d76fb1d). Use a standard ERC-20 token lock with your signed wallet as owner. Check the actual amount received by GemPad and the unlock time. Verify GemPad’s terms and fees directly. Streams never requests an approval, initiates a transfer, or handles a withdrawal.
3. Return to Streams to verify. Use one active lock containing at least **5,000,000 AXO** by default. Separate locks cannot be combined. If required, find the numeric ID in the GemPad transaction’s decoded `LockAdded.id` event. A transaction hash or project token address is invalid.
4. Only one project registration can consume a given ID. Server checks run again before publication. Expiry, ownership transfer, or failed on-chain checks prevent publication. Manage locks and withdrawals directly on [GemPad](https://gempad.app/locks).

## Operator notes

- The optional `AXO_RAID_LOCK_AMOUNT` is a positive decimal in AXO units, with up to 18 fractional digits. A malformed override disables verification. The default allows any active term. The on-chain release timestamp is the outer limit for access. For extensions, check the expiry saved in the project registration.
- The verifier uses the configured Robinhood Alchemy endpoint when the service has an Alchemy key, or the public mainnet endpoint used by GemPad. Requesters cannot choose an RPC, locker, token, or threshold. Never send credentials to a browser.
- `work/axo-project-lock.mjs` verifies the network, block timestamp and hash, the ERC-1967 implementation, token decimals, exact ID, current owner, active dates, escrow amount, and coverage of the GemPad aggregate AXO balance. It refuses vesting schedules, released locks, NFTs and liquidity tokens. The lookup supplies candidates only. The authoritative check calls `getLockAt(id)` for that specific wallet on a fresh pinned block.
- A new proxy implementation causes verification to stop. Reconfirm the official deployment, interface, token accounting and release rules against the verified implementation and update the pin and tests before resuming. Keep the consumed-ID ledger when upgrading.

## Read-only integration evidence

On 2026-12-29 the [GemPad token-lock UI](https://gempad.app/create/lock) mapped Robinhood to [ERC-1967 proxy 0x3cb3…9682](https://robinhoodchain.blockscout.com/address/0x3cb3D9E659653de02D8e3Aecd4963Ba1Ae429682?tab=contract). Blockscout's published ABI and source for [GempadLock 0x4e3D…3b91](https://robinhoodchain.blockscout.com/address/0x4e3D4493f6AD5e4FA50f25fd6F982F02F06D3b91?tab=contract) provided the lock tuple and owner-index semantics. A direct [Robinhood mainnet](https://docs.robinhood.com/chain/connecting/) read confirmed the implementation and token mapping. AXO lock 9 was already expired. The verifier rejected that record. No manager wallet credentials were used, and no transaction was sent.

Run `node work/test-project-lock.mjs` for deterministic, offline tests including exact-threshold acceptance, owner lookup, incorrect implementation, stale and reorganized blocks, incomplete coverage and release edge cases. A positive mainnet test still requires an eligible manager-owned lock. Never create or fund one solely to run this test.
