// The Streams wallet session and the AXO.pet sign-in are separate. The bridge
// holds the native cookie. Only signed snapshots and scoped receipts come back.
const prefix = '/api/hatchery-heat';
const failure = (code, message, status) => Object.assign(new Error(message), {code, status});
const changed = () => failure('wallet_changed', 'Your wallet changed. Reconnect Hatchery with the same account.');
const address = v => typeof v === 'string' && /^0x[0-9a-f]{40}$/i.test(v) ? v.toLowerCase() : null;
const read = value => typeof value === 'function' ? value() : value;

export function createHatcheryClient({owner, provider = () => globalThis.ethereum, fetchImpl = globalThis.fetch} = {}) {
  let writing = false;
  const account = () => address(read(owner));
  function current() {
    const wallet = account();
    if (!wallet) throw failure('wallet_required', 'Connect and verify your Streams wallet first.');
    return wallet;
  }
  async function request(wallet, route, payload) {
    if (account() !== wallet) throw changed();
    let response, data;
    try {
      response = await fetchImpl(prefix + route, {
        cache: 'no-store', credentials: 'same-origin', redirect: 'error',
        signal: AbortSignal.timeout(payload ? 95000 : 35000),
        ...(payload ? {
          method: 'POST', headers: {'Content-Type': 'application/json', 'x-axo-request': '1'},
          body: JSON.stringify(payload)
        } : {})
      });
      data = await response.json();
    } catch {
      throw failure('unconfirmed', 'Hatchery did not respond. Refresh your passport before trying again.');
    }
    if (account() !== wallet) throw changed();
    if (!response.ok) throw failure(data?.code || 'unavailable', data?.error || 'Check your Hatchery connection.', response.status);
    if (route !== '/challenge' && data?.wallet !== wallet) throw changed();
    if (route !== '/challenge' && route !== '/scout-preview' && typeof data.connected !== 'boolean')
      throw failure('invalid_response', 'Refresh your Hatchery connection.');
    return data;
  }
  // Never queue a second edit or silently retry one after a lost response.
  async function write(run) {
    if (writing) throw failure('in_progress', 'Wait for the current Hatchery request to finish.');
    writing = true;
    try { return await run(current()); } finally { writing = false; }
  }
  function send(route, fields = {}) {
    return write(wallet => request(wallet, route, {owner: wallet, ...fields}));
  }
  async function signIn(wallet) {
    const signer = read(provider);
    if (!signer?.request) throw failure('wallet_required', 'Open your connected wallet to sign in to AXO.pet.');
    const check = async () => {
      const accounts = await signer.request({method: 'eth_accounts'});
      if (address(accounts?.[0]) !== wallet || account() !== wallet) throw changed();
    };
    await check();
    const challenge = await request(wallet, '/challenge', {});
    const message = challenge?.message;
    if (challenge?.origin !== 'https://axo.pet' || challenge.chainId !== 4663 ||
        typeof message !== 'string' || message.length > 2048 ||
        !message.toLowerCase().startsWith('axo.pet wants you to sign in with your ethereum account:\n' + wallet + '\n') ||
        !message.includes('\n\nSign in to AXO. This does not submit a transaction or grant token approval.\n\nURI: https://axo.pet\nVersion: 1\nChain ID: 4663\n') ||
        !Number.isFinite(challenge.expiresAt) || challenge.expiresAt <= Date.now())
      throw failure('invalid_challenge', 'AXO.pet sign-in could not be verified. Request a new sign-in.');
    const hex = '0x' + Array.from(new TextEncoder().encode(message), b => b.toString(16).padStart(2, '0')).join('');
    await check();
    const signature = await signer.request({method: 'personal_sign', params: [hex, wallet]});
    await check();
    const snapshot = await request(wallet, '/verify?referrals=1', {signature});
    await check();
    if (!snapshot.connected) throw failure('not_connected', 'Hatchery sign-in was not completed.');
    return snapshot;
  }
  return {
    load: (refresh = false) => request(current(), refresh ? '?refresh=1&referrals=1' : '?referrals=1'),
    connect: () => write(signIn),
    disconnect: () => send('/disconnect'),
    hatch: name => send('/hatch?referrals=1', {name}),
    chooseCharacter: (genesisId,form) => send('/character',{genesisId,form}),
    activateReferral: () => send('/referrals/activate'),
    care: action => send('/care', {action}),
    membership: () => send('/membership'),
    claim: () => send('/claim'),
    social: ({platform, postUrl, attested}) => send('/social', {platform, postUrl, attested: attested === true}),
    review: (address, heatScore) => send('/vote', {address, heatScore, chain: 'robinhood'}),
    // Always use native scouting, including for Solana. If the host has no
    // verified mint support, a local-only nomination must not replace it.
    preview: (chain, reference) => send('/scout-preview', {chain, reference, hatchery: true}),
    feed: (id, {share = false, radar = false} = {}) => send('/scout', {id, share: share === true, radar: share === true && radar === true})
  };
}
