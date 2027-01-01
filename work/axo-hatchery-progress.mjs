// Project only the fields used by the Hatchery. In particular, social IDs,
// wallet balances, evidence hashes and raw XP event metadata stay on AXO.pet.
import Crew from './axo-hatchery-networks.cjs';

const address = v => Crew.exact('robinhood', v)?.address || null;
const epoch = v => typeof v === 'string' && /^AXO-\d{4}-W\d{2}$/.test(v) ? v : null;
const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null;
const stamp = v => typeof v === 'string' && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null;
const text = (value, max) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max) : '';
const list = value => Array.isArray(value) ? value : [];
const fail = (code, message, status = 409) => Object.assign(Error(message), {code, status});
const canonicalKey = row => Crew.resolve(row, 'robinhood') === 'robinhood' ? address(row?.address) : null;

export function passportStatus(d) {
  const gate = d?.player?.participation, quests = d?.dailyPromotionQuest, checks = quests?.prerequisites;
  const completed = (field, id) => typeof checks?.[field] === 'boolean' ? checks[field] :
    list(gate?.steps).some(s => s?.id === id && s.complete === true);
  const canonical = d?.canonicalAxoCorroboration;
  return {
    x: completed('xConnected', 'x'),
    telegram: completed('telegramConnected', 'telegram'),
    member: completed('axoTelegramMember', 'membership'),
    joinUrl: 'https://t.me/AXO_RH',
    canonical: canonical?.complete === true,
    questAccess: canonical?.questAccessComplete === true || canonical?.complete === true,
    canonicalAddress: canonicalKey(canonical)
  };
}

// AXO.pet may have enabled the onboarding call before there is a Crew row.
// The provider can then use its own daily scout task for the canonical token
// only. A free-form address must never acquire a vote from that fallback.
export function reviewQueue(d) {
  const canonical = d?.canonicalAxoCorroboration;
  const key = canonicalKey(canonical);
  const rows = list(d?.projectQuests).filter(p => Crew.resolve(p, 'robinhood') === 'robinhood' && address(p?.address));
  if (!key || canonical.required !== true) return rows.slice(0, 200);
  const existing = rows.find(p => address(p.address) === key);
  const task = existing?.task || list(d.tasks).find(t => t?.type === 'contract_scout' && !t.projectQuest && !t.completed);
  const first = {
    ...existing, task, address: key,
    accepting: existing ? existing.accepting === true && canonical.available !== false : canonical.available === true,
    // The onboarding gate is permanent, but Crew can issue a new weekly vote.
    completedByPlayer: existing ? existing.completedByPlayer === true : canonical.complete === true,
    symbol: 'AXO', name: 'AXO',
    feedCount: existing?.feedCount ?? canonical.project?.feedCount,
    userJudgment: existing?.userJudgment ?? canonical.project?.userJudgment
  };
  return [first, ...rows.filter(p => address(p.address) !== key).slice(0, 199)];
}

export function reviewFacts(d, project) {
  return {
    name: text(project.name, 64), symbol: text(project.symbol, 20),
    feedCount: count(project.feedCount),
    canonical: address(project.address) === canonicalKey(d.canonicalAxoCorroboration),
    nominatedAt: stamp(project.nominatedAt), expiresAt: stamp(project.expiresAt)
  };
}

export function milestoneStatus(d, now) {
  const m = d?.crewMilestones, epochId = epoch(m?.epochId), resetsAt = stamp(m?.resetsAt);
  if (!d?.hatched || !epochId || epochId !== d.ledger?.currentEpochId || !count(m.goal) ||
      count(m.progress) === null || !Array.isArray(m.tiers) || m.tiers.length > 32) return null;
  const tiers = m.tiers.map(t => ({
    threshold: count(t?.threshold), label: text(t?.label, 64), bonusXp: count(t?.bonusXp),
    claimed: t?.claimed === true, unlocked: t?.unlocked === true,
    claimable: t?.claimable === true && t?.unlocked === true && t?.claimed === false
  }));
  if (new Set(tiers.map(t => t.threshold)).size !== tiers.length || tiers.some(t => !t.threshold || !t.bonusXp)) return null;
  const claimableXp = count(m.claimableXp);
  const ready = d.player?.participation?.complete === true || d.dailyPromotionQuest?.prerequisitesMet === true;
  const canClaim = ready && d.player?.accountStatus?.suspended !== true && resetsAt > now && claimableXp > 0 &&
    tiers.filter(t => t.claimable && t.threshold <= m.progress).reduce((sum, t) => sum + t.bonusXp, 0) === claimableXp;
  return {progress: m.progress, goal: m.goal, epochId, resetsAt, claimableXp, canClaim, tiers};
}

export function rewardHistory(d) {
  if (!d?.hatched || !d.ledger) return null;
  const {ledger, rewardHolding: h} = d;
  const rows = key => list(ledger[key]).flatMap(row => {
    const at = stamp(row?.at), label = text(row?.label, 100);
    if (!at || !label || !Number.isSafeInteger(row?.delta)) return [];
    const entry = {label, at, delta: row.delta};
    if (key === 'epoch') {
      entry.epoch = epoch(row.epochId);
      if (!entry.epoch) return [];
      entry.eligible = row.settlementEligible === true;
    }
    return [entry];
  }).slice(0, 10);
  let holding = null;
  if (h?.active === true && epoch(h.epochId) && h.epochId === ledger.currentEpochId &&
      ['FROZEN_VERIFIED','VERIFIED_PREVIEW','BALANCE_EVIDENCE_REQUIRED'].includes(h.status)) {
    const pct = h.multiplierPct;
    holding = {status: h.status, multiplierPct: h.status !== 'BALANCE_EVIDENCE_REQUIRED' &&
      Number.isFinite(pct) && pct >= 0 && pct <= 100 ? pct : null};
  }
  return {pet: rows('pet'), epoch: rows('epoch'), holding};
}

// A milestone release is an XP ledger write, never a financial transaction.
// An award needs both the exact native receipt and a matching refreshed board.
export async function claimMilestones({d, now, submit, refresh}) {
  const before = milestoneStatus(d, now());
  if (!before?.canClaim) throw fail('no_claim', 'No Crew milestone is ready. Refresh your passport and progress.');
  const result = (await submit())?.result;
  const after = milestoneStatus(await refresh(), now());
  const expected = before.tiers.filter(t => t.claimable);
  const reported = list(result?.claimedThresholds);
  if (after?.epochId !== before.epochId || result?.epochId !== before.epochId ||
      expected.length !== reported.length || expected.some(t => !reported.includes(t.threshold) ||
        !after.tiers.some(a => a.threshold === t.threshold && a.claimed && a.bonusXp === t.bonusXp)) ||
      result.petXpAwarded !== before.claimableXp || result.epochXpAwarded !== before.claimableXp)
    throw fail('claim_unconfirmed', 'Milestone receipt unconfirmed. Refresh the XP ledger before trying again.', 502);
  return {epoch: result.epochId, petXP: result.petXpAwarded, epochXP: result.epochXpAwarded, claimedThresholds: reported};
}
