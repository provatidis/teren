import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, deposit, swap, withdraw } from '../public/amm.js';
import { STORAGE_KEY, MAX_HISTORY, loadSession, saveSession, clearSession } from '../public/storage.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}

const activity = (title = 'Swap complete') => ({ title, details: '1 ETH → 1,974.32 USDC', icon: '→', time: '2026-09-30T12:00:00.000Z' });
const session = () => ({ version: 1, state: initialState(), actions: 0, history: [] });

test('new browser storage starts with the original sandbox', () => {
  const loaded = loadSession(() => memoryStorage());
  assert.equal(loaded.status, 'new');
  assert.deepEqual(loaded.state, initialState());
  assert.deepEqual(loaded.history, []);
});

test('swaps, deposits, and withdrawals round trip through storage', () => {
  const storage = memoryStorage();
  let state = initialState();
  for (const [index, next] of [
    (state) => swap(state, 'eth', 1),
    (state) => deposit(state, 1),
    (state) => withdraw(state, 1),
  ].entries()) {
    state = next(state);
    const history = Array.from({ length: index + 1 }, () => activity());
    assert.equal(saveSession(state, index + 1, history, () => storage), true);
    const loaded = loadSession(() => storage);
    assert.equal(loaded.status, 'restored');
    assert.deepEqual(loaded.state, state);
    assert.deepEqual(loaded.history, history);
    assert.equal(loaded.actions, index + 1);
  }
});

test('reset removes only this app’s saved session', () => {
  const storage = memoryStorage();
  storage.setItem('another-app', 'keep');
  saveSession(swap(initialState(), 'eth', 1), 1, [activity()], () => storage);
  assert.equal(clearSession(() => storage), true);
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(storage.getItem('another-app'), 'keep');
  assert.equal(loadSession(() => storage).status, 'new');
});

test('malformed JSON and incompatible versions reset safely', () => {
  for (const raw of ['{broken', 'null', '[]', JSON.stringify({ ...session(), version: 2 })]) {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, raw);
    const loaded = loadSession(() => storage);
    assert.equal(loaded.status, 'invalid');
    assert.deepEqual(loaded.state, initialState());
    assert.equal(storage.getItem(STORAGE_KEY), null);
  }
});

test('invalid reserves, balances, ownership, and asset totals are rejected', () => {
  const invalidStates = [
    {},
    { ...initialState(), pool: { ...initialState().pool, eth: 0 } },
    { ...initialState(), wallet: { ...initialState().wallet, eth: -1 } },
    { ...initialState(), wallet: { ...initialState().wallet, usdc: '20000' } },
    { ...initialState(), wallet: { ...initialState().wallet, lp: 1e10 } },
    { ...initialState(), pool: { ...initialState().pool, supply: 1e308 } },
    { ...initialState(), wallet: { ...initialState().wallet, eth: 20 } },
  ];
  for (const state of invalidStates) {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...session(), state }));
    assert.equal(loadSession(() => storage).status, 'invalid');
  }
  assert.equal(saveSession({ ...initialState(), wallet: { eth: NaN, usdc: 0, lp: 0 } }, 0, [], () => memoryStorage()), false);
});

test('invalid history entries and action counts are rejected', () => {
  for (const change of [
    { actions: -1 }, { actions: 0.5 }, { actions: 1, history: [] },
    { actions: 1, history: [{ ...activity(), time: 'not a date' }] },
    { actions: 1, history: [{ ...activity(), title: '<script>bad</script>' }] },
    { actions: 1, history: [{ ...activity(), details: 'x'.repeat(201) }] },
  ]) {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...session(), ...change }));
    assert.equal(loadSession(() => storage).status, 'invalid');
  }
});

test('activity history stays bounded while retaining the total action count', () => {
  const storage = memoryStorage();
  const history = Array.from({ length: MAX_HISTORY + 5 }, (_, index) => ({ ...activity(), details: `Action ${index}` }));
  assert.equal(saveSession(initialState(), history.length, history, () => storage), true);
  const loaded = loadSession(() => storage);
  assert.equal(loaded.actions, MAX_HISTORY + 5);
  assert.deepEqual(loaded.history, history.slice(0, MAX_HISTORY));
});

test('blocked storage getters, reads, writes, and resets do not throw', () => {
  const blocked = () => { throw new Error('SecurityError'); };
  assert.equal(loadSession(blocked).status, 'unavailable');
  assert.equal(loadSession(() => ({ getItem: blocked })).status, 'unavailable');
  assert.equal(saveSession(initialState(), 0, [], blocked), false);
  assert.equal(saveSession(initialState(), 0, [], () => ({ setItem: blocked })), false);
  assert.equal(clearSession(blocked), false);
  assert.equal(clearSession(() => ({ removeItem: blocked })), false);
});

test('what the open position put in is saved with it, and cleared when nothing is in the pool', () => {
  const storage = memoryStorage();
  // Nothing in the pool: nothing was put in, whatever is passed.
  assert.deepEqual(loadSession(() => memoryStorage()).deposited, { eth: 0, usdc: 0 });
  saveSession(initialState(), 0, [], () => storage, { eth: 3, usdc: 6000 });
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).deposited, undefined);
  assert.deepEqual(loadSession(() => storage).deposited, { eth: 0, usdc: 0 });
  // An open position keeps its record through a save and a reload.
  const open = swap(deposit(initialState(), 5), 'eth', 2);
  assert.equal(saveSession(open, 2, [activity('Liquidity added'), activity()], () => storage, { eth: 5, usdc: 10000 }), true);
  const loaded = loadSession(() => storage);
  assert.equal(loaded.status, 'restored');
  assert.deepEqual(loaded.deposited, { eth: 5, usdc: 10000 });
  assert.deepEqual(loaded.state, open);
  // After a full withdrawal the record is empty again.
  const closed = withdraw(open, 1);
  saveSession(closed, 3, [activity('Liquidity withdrawn'), activity('Liquidity added'), activity()], () => storage, { eth: 5, usdc: 10000 });
  assert.deepEqual(loadSession(() => storage).deposited, { eth: 0, usdc: 0 });
});

test('a session saved before deposits were recorded keeps its balances and reports the deposits as unknown', () => {
  const open = deposit(initialState(), 5), history = [activity('Liquidity added')];
  // Exactly what an earlier version wrote: no record at all.
  const older = memoryStorage();
  older.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: open, actions: 1, history }));
  const loaded = loadSession(() => older);
  assert.equal(loaded.status, 'restored');
  assert.deepEqual(loaded.state, open);
  assert.equal(loaded.deposited, null);
  assert.notEqual(older.getItem(STORAGE_KEY), null, 'The saved sandbox is not reset.');
  // Saving it again without a record writes none, so an earlier version can still read it.
  assert.equal(saveSession(open, 1, history, () => older), true);
  assert.deepEqual(Object.keys(JSON.parse(older.getItem(STORAGE_KEY))).sort(), ['actions', 'history', 'state', 'version']);
  // A record that does not fit the position is ignored. It never makes the session invalid.
  for (const deposited of [null, 5, 'all', [], {}, { eth: 5 }, { eth: 0, usdc: 0 }, { eth: -5, usdc: 10000 }, { eth: NaN, usdc: 10000 }, { eth: '5', usdc: '10000' }, { eth: Infinity, usdc: 1 }]) {
    const storage = memoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: open, actions: 1, history, deposited }));
    const read = loadSession(() => storage);
    assert.equal(read.status, 'restored', JSON.stringify(deposited));
    assert.equal(read.deposited, null, JSON.stringify(deposited));
    assert.deepEqual(read.state, open);
  }
  // Extra keys on a record are dropped, not passed on.
  const extra = memoryStorage();
  extra.setItem(STORAGE_KEY, JSON.stringify({ version: 1, state: open, actions: 1, history, deposited: { eth: 5, usdc: 10000, note: '<b>x</b>' } }));
  assert.deepEqual(loadSession(() => extra).deposited, { eth: 5, usdc: 10000 });
});

test('a tab can tell that the saved sandbox changed since it last read or wrote it', async () => {
  const { savedStamp } = await import('../public/storage.js');
  const storage = memoryStorage();
  // Nothing saved yet: the stamp is null, and it stays the same until something is written.
  assert.equal(savedStamp(() => storage), null);
  const first = loadSession(() => storage), seen = savedStamp(() => storage);
  // Another tab adds liquidity and saves.
  const added = deposit(first.state, 5);
  assert.equal(saveSession(added, 1, [{ title: 'Liquidity added', details: '5 ETH', icon: '+', time: new Date(0).toISOString() }], () => storage, { eth: 5, usdc: 10000 }), true);
  assert.notEqual(savedStamp(() => storage), seen, 'The first tab sees that the sandbox moved on.');
  // Reading the newer session gives the deposit, so an action taken next builds on it instead of erasing it.
  const latest = loadSession(() => storage);
  assert.equal(latest.state.wallet.lp, added.wallet.lp);
  assert.deepEqual(latest.deposited, { eth: 5, usdc: 10000 });
  // A reset in another tab is a change too.
  const before = savedStamp(() => storage);
  assert.equal(clearSession(() => storage), true);
  assert.notEqual(savedStamp(() => storage), before);
  // Unavailable storage never reads as a change.
  const blocked = () => { throw new Error('blocked'); };
  assert.equal(savedStamp(blocked), savedStamp(blocked));
});
