// AXO.pet /api/hatchery returns game items. Its separately verified
// marketplace balances and listings never follow from these records.
const slots = ['tool', 'charm', 'habitat'];
const address = v => typeof v === 'string' && /^0x[0-9a-f]{40}$/i.test(v) ? v.toLowerCase() : null;
const label = v => typeof v === 'string' && /^[\p{L}\p{N} .,’()&'·+-]{1,72}$/u.test(v) &&
  !/0x[0-9a-f]{40}/i.test(v) ? v.trim() : '';

export function projectItems(board, summary) {
  const owner = address(summary?.wallet);
  const pet = board?.pet;
  if (!owner || summary.connected !== true || summary.hatched !== true || !summary.pet ||
      board?.hatched !== true || !Array.isArray(pet?.inventory)) return null;
  const owners = [board.player?.ownerAddress, pet.ownerAddress, pet.nft?.ownerAddress].filter(v => v != null);
  if (!owners.length || owners.some(v => address(v) !== owner)) return null;
  const wallet = board.wallet;
  if (wallet !== undefined && (address(typeof wallet === 'string' ? wallet : wallet?.address) !== owner ||
      wallet?.verified === false)) return null;

  const seen = new Set(), equipped = [], bag = [];
  for (const raw of pet.inventory) {
    const name = label(raw?.name);
    if (!name || typeof raw.id !== 'string' || !raw.id || raw.id.length > 120 || seen.has(raw.id)) continue;
    seen.add(raw.id);
    const slot = slots.includes(raw.slot) ? raw.slot : null;
    const worn = !!slot && pet.equipped?.[slot] === raw.id;
    const target = worn ? equipped : bag;
    // Keep this small even for players who completed many community raids.
    if (target.length < 24) target.push({name, slot, rarity: label(raw.rarity), equipped: worn});
  }
  if (pet.inventory.length && !seen.size) return null;
  return {entries: [...equipped, ...bag].slice(0, 24), count: seen.size};
}
