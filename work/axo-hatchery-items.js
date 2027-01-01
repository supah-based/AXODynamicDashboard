// External destinations stay fixed. No wallet address or session data travels
// in these links. All listing and wallet flows remain on AXO.pet.
const external = (path, title) =>
  `<a href="https://axo.pet/${path}" target="_blank" rel="noopener noreferrer">${title} <span aria-hidden="true">↗</span></a>`;
const text = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const symbols = {
  tool: 'M6 17 16 7m-2-3 6 6M4 16l4 4-3 1-2-2z M12 6l3-3 6 6-3 3',
  charm: 'M12 2 21 9 12 22 3 9z M3 9h18 M12 2 8 9l4 13 4-13z',
  habitat: 'M2 11 12 3l10 8M5 10v10h14V10M10 20v-6h4v6',
  item: 'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10'
};
const mark = slot => `<svg aria-hidden="true" viewBox="0 0 24 24" class="icon"><path d="${Object.hasOwn(symbols,slot) ? symbols[slot] : symbols.item}"/></svg>`;
function gameItems(state) {
  if (!state?.connected || !state.hatched || !state.pet) return '';
  const items = state.items;
  if (!Array.isArray(items?.entries)) return '<p>Game inventory unavailable. Check your wardrobe on AXO.pet.</p>';
  if (!items.count) return '<p>No game items in this pet’s inventory yet.</p>';
  const list = items.entries.map(i => `<div class="axo-bag-row">${mark(i.slot)}
    <div><b>${text(i.name)}</b><small>${text(i.slot || 'item')}${i.rarity ? ' · ' + text(i.rarity) : ''}</small></div>
    ${i.equipped ? '<strong>Equipped</strong>' : ''}</div>`).join('');
  return `<details class="axo-bag"><summary>Game inventory · ${text(items.count)}</summary>
    <p>These are in-game items. Only the Bazaar can confirm which gear you can trade.</p>
    ${list}${items.count > items.entries.length ? '<p>Open your wardrobe for the full inventory.</p>' : ''}
  </details>`;
}

export function itemMarket(state) {
  const wardrobe = state?.connected && state.hatched && state.pet;
  return `<section class="axo-item-market" aria-label="AXO.pet Bazaar">
    <div class="axo-item-heading"><h3>Gear &amp; cosmetics</h3><span>Preview only</span></div>
    <p>Your pet stays with your wallet. Try on gear in the Bazaar. Trading is closed here. Check AXO.pet for market availability.</p>
    ${gameItems(state)}
    <div class="axo-item-links">
      ${external('marketplace#loadout-lab', 'Preview gear')}
      ${external('marketplace#market', 'Market status')}
      ${wardrobe ? external('hatchery?view=wardrobe', 'Wardrobe') : ''}
    </div>
  </section>`;
}
