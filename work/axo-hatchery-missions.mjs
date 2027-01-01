// Streams never posts or awards XP. The linked AXO.pet account submits one
// public link for verification, then reads the same wallet's signed board.
const missions = [
  {
    platform: 'x', title: 'X field note', actionUrl: 'https://x.com/intent/tweet',
    ideas: [
      'Share one AXO discovery, its source and what you still need to verify.',
      'Explain one AXO contract review and what would change your mind.',
      'Show a new scout how to check a contract in AXO with one example.',
    ],
  },
  {
    platform: 'telegram', title: 'Telegram community brief',
    actionUrl: 'https://t.me/share/url?url=https%3A%2F%2Faxo.pet%2Fhatchery',
    ideas: [
      'Teach a public group that welcomes AXO posts how to review a community find.',
      'Invite a public group that welcomes AXO posts to try a Hatchery challenge. Explain the first step.',
      'In a public group that welcomes AXO posts, recap an AXO Raids event and share one lesson.',
    ],
  },
];
const fail = (code,message,status=400) => Object.assign(Error(message),{code,status});
const uncertain = () => fail('social_unconfirmed','Receipt unconfirmed. Refresh Hatchery and check AXO.pet before trying again.',502);
const xp = n => Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000 ? n : null;
const timestamp = s => typeof s === 'string' && Number.isFinite(Date.parse(s)) ? Date.parse(s) : null;

// Keep only the public provider, author/channel and exact message. No tracking
// queries, credential-bearing URLs, private rooms, redirects or user-set hosts.
export function socialProofUrl(platform,value) {
  if (typeof value !== 'string' || value.length > 1024) return null;
  const raw = value.trim();
  if (/[\s\\]/.test(raw)) return null;
  if (platform === 'x') {
    const m = raw.match(/^https:\/\/(?:(?:www|mobile)\.)?(?:x|twitter)\.com\/([a-z0-9_]{1,15})\/status\/(\d{8,24})\/?(?:[?#].*)?$/i);
    return m ? 'https://x.com/'+m[1].toLowerCase()+'/status/'+m[2] : null;
  }
  if (platform === 'telegram') {
    const m = raw.match(/^https:\/\/(?:www\.)?(?:t|telegram)\.me\/(?:s\/)?([a-z][a-z0-9_]{3,31})\/((?:\d{1,24}\/)?\d{1,24})\/?(?:[?#].*)?$/i);
    if (!m || new URL(raw).searchParams.has('comment')) return null;
    return 'https://t.me/'+m[1].toLowerCase()+'/'+m[2];
  }
  return null;
}

function feeding(d,platform) {
  const rows = Array.isArray(d?.socialFeedings) ? d.socialFeedings.filter(row => row?.platform === platform) : [];
  return rows.length === 1 ? rows[0] : null;
}
function verified(platform,method) {
  return platform === 'x' ? method === 'PLATFORM_VERIFIED_POST' : method === 'TELEGRAM_PUBLIC_EMBED_EXACT_MESSAGE_LINKED_AUTHOR';
}
function disabled(row) {
  return row?.active === false || (row?.status != null && row.status !== 'ACTIVE');
}
export function socialMissions(c,d,now) {
  const quest = d?.dailyPromotionQuest, links = quest?.prerequisites, gate = d?.canonicalAxoCorroboration;
  return missions.map(({ideas,...mission}) => {
    const {platform} = mission, row = feeding(d,platform);
    const brief = ideas[Math.floor(now / 86400000) % ideas.length];
    const state = (state,reason,extra) => ({...mission,brief,state,reason,nextAt:null,petXp:null,epochXp:null,...extra});
    if (!c.connected || !d) return state('locked','Connect this wallet to AXO.pet first.');
    if (d.hatched !== true) return state('locked','Hatch your pet first.');
    if (!quest || !row || disabled(row) || disabled(quest) || row.blockedBy?.includes?.('social_reward_missions_retired'))
      return state('unavailable','AXO.pet has no active verification for this quest.');
    if (d.player?.accountStatus?.suspended === true) return state('locked','This account is suspended.');
    if (row.completedToday === true || row.coolingDown === true) {
      const nextAt = timestamp(row.nextAvailableAt);
      const confirmed = verified(platform,row.verification) && socialProofUrl(platform,row.postUrl);
      if (confirmed) c.pendingSocial?.delete(platform);
      return state('cooldown',confirmed ? 'Post verified. This quest is cooling down.' : 'Quest on cooldown. Check AXO.pet for your receipt.',{
        nextAt: nextAt > now ? nextAt : null,
        petXp: confirmed ? xp(row.historicalXpAwarded) : null,
        epochXp: confirmed ? xp(row.historicalEpochXpAwarded) : null,
      });
    }
    if (c.pendingSocial?.get(platform) > now) return state('uncertain',uncertain().message);
    if (links?.xConnected !== true || links?.telegramConnected !== true)
      return state('locked','Link both X and Telegram in your social passport.');
    if (gate?.complete !== true && gate?.questAccessComplete !== true)
      return state('locked','Make your AXO heat call to unlock social quests.');
    if (links.axoTelegramMember !== true) return state('locked','Verify official AXO Telegram membership in your passport.');
    if (row.available !== true || row.blockedBy?.length || row.verificationRequired === true || row.identityRequired === true)
      return state('unavailable','Refresh your passport to check AXO.pet availability.');
    return state('ready','Use your own public post from the last 24 hours. Disclose the XP incentive.');
  });
}

const guidance = new Map([
  ['social_reward_missions_retired','AXO.pet has paused this quest.'],
  ['social_post_url_already_used','This link has already been claimed.'],
  ['social_feeding_cooldown_active','This quest is cooling down. Refresh for the next opening.'],
  ['social_feeding_author_mismatch','Use the public post from your linked account.'],
  ['social_feeding_fresh_post_required','Use a new post from the last 24 hours.'],
  ['social_feeding_axo_reference_required','Describe a specific AXO or Hatchery experience.'],
  ['social_feeding_useful_original_required','Share a useful original observation in your own words.'],
  ['social_feeding_post_verification_required','AXO.pet could not verify this post against your linked account.'],
  ['axo_telegram_membership_required','Refresh your official AXO Telegram membership.'],
  ['telegram_post_author_public_handle_required','Use a linked Telegram account with a public username.'],
  ['telegram_post_author_unavailable','Choose a public message that shows the author.'],
  ['telegram_post_verification_failed','Telegram could not verify the public message.'],
]);

export async function submitSocialMission({c,d,input,now,native,live,refresh}) {
  if (!c.connected || typeof input.owner !== 'string' || input.owner.toLowerCase() !== c.owner)
    throw fail('wallet_changed','Reconnect the same Hatchery wallet first.',401);
  if (input.attested !== true || Object.keys(input).some(k => !['owner','platform','postUrl','attested'].includes(k)))
    throw fail('social_attestation_required','Confirm this is your own public post.');
  const {platform} = input, postUrl = socialProofUrl(platform,input.postUrl);
  if (!postUrl) throw fail('social_link_invalid',platform === 'telegram'
    ? 'Paste a public Telegram message link such as https://t.me/channel/123.'
    : 'Paste the direct X post link from your own account.');
  const mission = socialMissions(c,d,now()).find(m => m.platform === platform);
  if (mission.state !== 'ready') throw fail('social_unavailable',mission.reason,409);
  const handle = feeding(d,platform).identity?.handle;
  if (platform === 'x' && typeof handle === 'string' && handle.replace(/^@/,'').toLowerCase() !== postUrl.split('/')[3])
    throw fail('social_feeding_author_mismatch',guidance.get('social_feeding_author_mismatch'));

  live();
  c.checkedAt = 0;
  // Avoid immediate retries after ambiguous network failures. AXO.pet owns
  // cross-session deduplication and the independent 24h platform cooldowns.
  c.pendingSocial ??= new Map();
  c.pendingSocial.set(platform,now()+120000);
  let result;
  try {
    ({result} = await native(c,'/api/hatchery/social/daily-feed',{platform,postUrl,attested:true}));
  } catch (e) {
    if (e.status >= 400 && e.status < 500 && e.status !== 408) {
      c.pendingSocial.delete(platform);
      if (guidance.has(e.code)) throw fail(e.code,guidance.get(e.code),e.status);
      throw e;
    }
    throw uncertain();
  }
  live();
  let after;
  try { after = await refresh(); }
  catch (e) { if (e.status === 401) throw e; throw uncertain(); }
  live();
  const saved = feeding(after,platform);
  if (result?.platform !== platform || result.identityBundleVerified !== true || result.telegramMembershipVerified !== true ||
      !verified(platform,result.verification) || saved?.verification !== result.verification || saved.completedToday !== true ||
      after.hatched !== true || socialProofUrl(platform,result.postUrl) !== postUrl || socialProofUrl(platform,saved.postUrl) !== postUrl)
    throw uncertain();
  const petXp = xp(result.petXpAwarded ?? result.xpAwarded), epochXp = xp(result.epochXpAwarded);
  if (petXp === null || (result.epochXpAwarded != null && epochXp === null) ||
      (saved.historicalXpAwarded != null && saved.historicalXpAwarded !== petXp) ||
      (saved.historicalEpochXpAwarded != null && saved.historicalEpochXpAwarded !== epochXp))
    throw uncertain();
  c.pendingSocial.delete(platform);
  return {platform,petXp,epochXp};
}
