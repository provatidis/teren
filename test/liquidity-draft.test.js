import test from 'node:test';
import assert from 'node:assert/strict';
import { LIQUIDITY_DRAFT_KEY, readLiquidityDraft, saveLiquidityDraft } from '../public/data/liquidity-draft.js';
import { DEFAULT_SCENARIO } from '../public/models/cp50-v2.js';
import { DEFAULT_RANGE } from '../public/models/cl-range-v2.js';
import { linkedLab } from '../public/lib/link-router.js';
import { pickedPrice } from '../public/lib/price-slider.js';

const memory = (entries = {}) => { const map = new Map(Object.entries(entries)); return { map, getItem: key => map.get(key) ?? null, setItem: (key, value) => { map.set(key, value); } }; };
const full = investment => ({ model: 'cp50-v2', inputs: { ...DEFAULT_SCENARIO, investment }, origin: null });
const range = investment => ({ model: 'cl-range-v2', inputs: { ...DEFAULT_RANGE, investment }, origin: null });
const investments = draft => Object.fromEntries(draft.drafts.map(item => [item.model, item.inputs.investment]));

test('each liquidity lab keeps its own last setup, and the lab edited last opens first', () => {
  const storage = memory(), get = () => storage;
  assert.equal(readLiquidityDraft(get), null);
  assert.equal(saveLiquidityDraft(range(7777), get), true);
  assert.equal(saveLiquidityDraft(full(8888), get), true);
  assert.deepEqual(investments(readLiquidityDraft(get)), { 'cl-range-v2': 7777, 'cp50-v2': 8888 });
  assert.equal(readLiquidityDraft(get).activeModel, 'cp50-v2');
  // Another tab edits the range. The next full-range edit here leaves that range alone.
  saveLiquidityDraft(range(6000), get); saveLiquidityDraft(full(9000), get);
  assert.deepEqual(investments(readLiquidityDraft(get)), { 'cl-range-v2': 6000, 'cp50-v2': 9000 });
  // An older version of the same lab is replaced, not kept beside the new one.
  saveLiquidityDraft({ model: 'cp50-v1', inputs: { investment: 100, initialPrice: 2000, futurePrice: 2500, fees: 0 }, origin: null }, get);
  assert.deepEqual(investments(readLiquidityDraft(get)), { 'cl-range-v2': 6000, 'cp50-v1': 100 });
});

test('unreadable, invalid or blocked storage never stops a liquidity lab', () => {
  for (const raw of ['{', '[]', JSON.stringify({ version: 9 })]) {
    const storage = memory({ [LIQUIDITY_DRAFT_KEY]: raw });
    assert.equal(readLiquidityDraft(() => storage), null);
    assert.equal(saveLiquidityDraft(full(5000), () => storage), true, 'The next edit replaces what cannot be read.');
    assert.equal(readLiquidityDraft(() => storage).drafts.length, 1);
  }
  const storage = memory();
  assert.equal(saveLiquidityDraft(full(-1), () => storage), false);
  assert.equal(storage.map.size, 0);
  const blocked = () => { throw new Error('blocked'); };
  assert.equal(readLiquidityDraft(blocked), null);
  assert.equal(saveLiquidityDraft(full(5000), blocked), false);
});

test('an address names at most one liquidity lab', () => {
  for (const [hash, lab] of [['', null], ['#experiment', null], ['#range-lab', null], ['#scenario=cp50-v1&investment=1', 'full'], ['#scenario=cp50-v2', 'full'], ['#scenario=cl-range-v2&x=1', 'range'], ['#scenario=unknown', 'full']]) assert.equal(linkedLab(hash), lab, hash);
});

test('an edited address is written again later when the browser refuses it, unless the reader has moved on', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const written = []; let refuse = true;
  globalThis.location = { hash: '#loan=old' };
  globalThis.history = { state: { kept: true }, replaceState(state, title, hash) { if (refuse) throw new Error('SecurityError'); written.push([state, hash]); location.hash = hash; } };
  t.after(() => { delete globalThis.location; delete globalThis.history; });
  const { followSetup } = await import('../public/lib/setup-address.js');
  followSetup('#loan=first'); followSetup('#loan=second');
  assert.deepEqual(written, []);
  refuse = false; t.mock.timers.tick(1000);
  assert.deepEqual(written, [[{ kept: true }, '#loan=second']], 'Only the last setup is written.');
  refuse = true; followSetup('#loan=third'); location.hash = '#learn'; refuse = false; t.mock.timers.tick(1000);
  assert.equal(written.length, 1, 'The page the reader went to keeps its address.');
});

test('a dragged price lands on a step the control can resolve, inside its scale', () => {
  assert.equal(pickedPrice(7625.4321, { low: 500, high: 10000 }), 7625);
  assert.equal(pickedPrice(1175.57251908397, { low: 500, high: 3500 }), 1176);
  assert.equal(pickedPrice(.0456789, { low: .0125, high: .0875 }), .04568);
  assert.equal(pickedPrice(10000.4, { low: 500, high: 10000 }), 10000);
  assert.equal(pickedPrice(499.6, { low: 500.5, high: 3500 }), 500.5);
});
