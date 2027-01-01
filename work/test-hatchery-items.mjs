import test from 'node:test';
import assert from 'node:assert/strict';
import {projectItems} from './axo-hatchery-items.mjs';
import {itemMarket} from './axo-hatchery-items.js';

const wallet = '0x' + 'a'.repeat(40), other = '0x' + 'b'.repeat(40);
const state = {wallet, connected: true, hatched: true, pet: {level: 4}};
const item = {id: 'community_signal_crystal_123', name: 'Signal Crystal', slot: 'charm', sourceRaidId: 'private'};
const tool = {id: 'crystal_compass', name: 'Crystal Compass', slot: 'tool', rarity: 'GENESIS'};
const board = {hatched: true, player: {ownerAddress: wallet},
  pet: {inventory: [item, tool, item], equipped: {tool: tool.id, habitat: item.id}}};

test('Only a matching signed pet receives inventory, with an explicit unknown state', () => {
  for (const change of [{wallet: other}, {connected: false}, {hatched: false}, {pet: null}, {}]) {
    const source = Object.keys(change).length ? board : {...board, player: null};
    assert.equal(projectItems(source, {...state, ...change}), null);
  }
  assert.equal(projectItems({...board, wallet: {address: other}}, state), null);
  assert.equal(projectItems({...board, pet: {nft: {ownerAddress: other}, inventory: [item]}}, state), null);
  assert.equal(projectItems({...board, pet: {}}, state), null);
  assert.deepEqual(projectItems({...board, pet: {inventory: []}}, state), {count: 0, entries: []});
  assert.match(itemMarket(state), /inventory unavailable/);
});

test('Equipped items take priority over a bounded bag without passing identifiers or offers', () => {
  const projection = projectItems(board, state);
  assert.deepEqual(projection, {count: 2, entries: [
    {name: tool.name, slot: 'tool', rarity: 'GENESIS', equipped: true},
    {name: item.name, slot: 'charm', rarity: '', equipped: false}
  ]});
  const inventory = [...Array.from({length: 50}, (_, i) => ({...item, id: 'hidden' + i})), tool];
  const items = projectItems({...board, pet: {...board.pet, inventory}}, state);
  assert.equal(items.entries.length, 24);
  assert.equal(items.count, 51);
  assert.equal(items.entries[0].name, tool.name);
  assert.doesNotMatch(JSON.stringify(items), /private|hidden|crystal_compass/);
  const html = itemMarket({...state, items});
  assert.match(html, /full inventory/);
  assert.match(html, /Equipped/);
  assert.match(html, /hatchery\?view=wardrobe/);
  assert.doesNotMatch(html, /0x[a-f0-9]{40}|<button|<form|\/prepare/);
});

test('Bazaar opens only fixed AXO.pet destinations. Guests never see signed items', () => {
  const items = {count: 1, entries: [{slot: 'constructor', name: '<img src=x>', rarity: '<script>'}]};
  const guest = itemMarket({...state, connected: false, items});
  assert.match(guest, /Preview only/);
  assert.equal(itemMarket(null), guest);
  assert.doesNotMatch(guest, /Game inventory|wardrobe|img src/);
  assert.deepEqual(Array.from(guest.matchAll(/href="([^"]+)"/g), m => m[1]), [
    'https://axo.pet/marketplace#loadout-lab', 'https://axo.pet/marketplace#market'
  ]);
  assert.doesNotMatch(itemMarket({...state, items}), /<img|<script|function Object/);
});
