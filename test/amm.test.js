import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initialState, quoteSwap, swap, quoteDeposit, deposit, withdraw, withdrawable, impermanentLoss, portfolioValue } from '../public/amm.js';

const close = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} ≠ ${expected}`);

test('ETH swap uses the constant-product formula and keeps its fee in reserves', () => {
  const state = initialState();
  const quote = quoteSwap(state.pool, 'eth', 1);
  close(quote.output, 1974.3160687941227);
  close(quote.fee, 0.003);
  const next = swap(state, 'eth', 1);
  close(next.pool.eth, 101);
  close(next.wallet.eth, 9);
  close(next.wallet.usdc, 20000 + quote.output);
  assert.ok(next.pool.eth * next.pool.usdc > state.pool.eth * state.pool.usdc);
  assert.equal(state.pool.eth, 100, 'Original state is unchanged');
});

test('USDC swap conserves the combined wallet and pool balances', () => {
  const state = initialState();
  const next = swap(state, 'usdc', 2000);
  close(next.wallet.eth + next.pool.eth, 110);
  close(next.wallet.usdc + next.pool.usdc, 220000);
  close(next.wallet.eth - state.wallet.eth, 0.9871580343970613);
});

test('larger trades have greater price impact', () => {
  const { pool } = initialState();
  assert.ok(quoteSwap(pool, 'eth', 5).priceImpact > quoteSwap(pool, 'eth', 1).priceImpact);
});

test('slippage rejects a stale quote without changing state', () => {
  const original = initialState();
  const minimum = quoteSwap(original.pool, 'eth', 1).output * 0.99;
  const changed = swap(original, 'eth', 5);
  const snapshot = structuredClone(changed);
  assert.throws(() => swap(changed, 'eth', 1, minimum), /slippage/);
  assert.deepEqual(changed, snapshot);
});

test('invalid and unaffordable swaps are rejected', () => {
  const state = initialState();
  for (const amount of [0, -1, NaN, Infinity]) assert.throws(() => swap(state, 'eth', amount), /positive/);
  assert.throws(() => swap(state, 'eth', 11), /funds/);
  assert.throws(() => swap(state, 'btc', 1), /ETH or USDC/);
  assert.throws(() => swap(state, 'eth', 1, NaN), /minimum/);
});

test('liquidity deposit preserves the reserve ratio and issues proportional LP tokens', () => {
  const original = initialState();
  const quote = quoteDeposit(original.pool, 1);
  close(quote.usdc, 2000);
  const next = deposit(original, 1);
  close(next.pool.usdc / next.pool.eth, 2000);
  close(next.wallet.lp / next.pool.supply, 1 / 101);
  close(portfolioValue(next), 40000);
});

test('deposit and complete withdrawal round trip restores the original balances', () => {
  const original = initialState();
  const next = withdraw(deposit(original, 2), 1);
  for (const key of ['eth', 'usdc', 'supply']) close(next.pool[key], original.pool[key]);
  for (const key of ['eth', 'usdc', 'lp']) close(next.wallet[key], original.wallet[key]);
});

test('partial withdrawal redeems only the requested fraction', () => {
  const before = deposit(initialState(), 2);
  const next = withdraw(before, 0.5);
  close(next.wallet.lp, before.wallet.lp / 2);
  close(next.wallet.eth - before.wallet.eth, 1);
  close(next.wallet.usdc - before.wallet.usdc, 2000);
});

test('LP tokens redeem a proportional share of post-trade reserves including fees', () => {
  const liquidity = deposit(initialState(), 2);
  const traded = swap(liquidity, 'eth', 1);
  const share = traded.wallet.lp / traded.pool.supply;
  const next = withdraw(traded, 1);
  close(next.wallet.eth - traded.wallet.eth, traded.pool.eth * share);
  close(next.wallet.usdc - traded.wallet.usdc, traded.pool.usdc * share);
  close(next.wallet.lp, 0);
});

test('invalid liquidity actions are rejected', () => {
  const state = initialState();
  assert.throws(() => deposit(state, 11), /funds/);
  assert.throws(() => deposit({ ...state, wallet: { ...state.wallet, usdc: 1 } }, 1), /funds/);
  assert.throws(() => deposit(state, -1), /positive/);
  assert.throws(() => withdraw(state, 1), /Add liquidity/);
  assert.throws(() => withdraw(deposit(state, 1), 1.1), /Add liquidity/);
  assert.throws(() => withdraw(deposit(state, 1), 0), /positive/);
});

test('impermanent loss matches reference scenarios and reciprocal symmetry', () => {
  close(impermanentLoss(1), 0);
  close(impermanentLoss(2), -5.719095841793664);
  close(impermanentLoss(4), -20);
  close(impermanentLoss(0.25), impermanentLoss(4));
  assert.throws(() => impermanentLoss(0), /positive/);
});

test('the average price is USDC per ETH for the whole trade, fee included, in both directions', () => {
  const pool = initialState().pool;
  // Selling ETH: what each ETH brought in. Lesson 1's 10 ETH trade averages $1,813.22.
  for (const amount of [.01, 1, 5, 10, 50]) {
    const quote = quoteSwap(pool, 'eth', amount);
    close(quote.averagePrice, quote.output / amount);
    assert.ok(quote.averagePrice < 2000 * (1 - 0.003) + 1e-9, 'A seller never averages more than the pool price less the fee.');
  }
  assert.equal(quoteSwap(pool, 'eth', 1).averagePrice.toFixed(2), '1974.32');
  assert.equal(quoteSwap(pool, 'eth', 10).averagePrice.toFixed(2), '1813.22');
  // A larger sale averages less; a larger purchase averages more.
  assert.ok(quoteSwap(pool, 'eth', 10).averagePrice < quoteSwap(pool, 'eth', 1).averagePrice);
  for (const amount of [20, 2000, 20000]) {
    const quote = quoteSwap(pool, 'usdc', amount);
    close(quote.averagePrice, amount / quote.output);
    assert.ok(quote.averagePrice > 2000 / (1 - 0.003) - 1e-9, 'A buyer never averages less than the pool price plus the fee.');
  }
  assert.ok(quoteSwap(pool, 'usdc', 20000).averagePrice > quoteSwap(pool, 'usdc', 2000).averagePrice);
});

test('the tokens that could be withdrawn are what a withdrawal then pays, without changing anything', () => {
  assert.deepEqual(withdrawable(initialState()), { eth: 0, usdc: 0 });
  let state = deposit(initialState(), 5);
  // Straight after a deposit the claim is the deposit.
  close(withdrawable(state).eth, 5); close(withdrawable(state).usdc, 10000, 1e-6);
  for (const step of [state => swap(state, 'eth', 2), state => swap(state, 'usdc', 3000), state => deposit(state, 1)]) {
    state = step(state);
    const frozen = JSON.stringify(state), preview = withdrawable(state), after = withdraw(state, 1);
    assert.equal(JSON.stringify(state), frozen, 'Looking does not withdraw.');
    close(after.wallet.eth - state.wallet.eth, preview.eth);
    close(after.wallet.usdc - state.wallet.usdc, preview.usdc, 1e-6);
  }
  // A trade by anyone leaves the share alone and changes the tokens behind it.
  const before = deposit(initialState(), 5), traded = swap(before, 'eth', 2);
  close(traded.wallet.lp / traded.pool.supply, before.wallet.lp / before.pool.supply);
  assert.ok(withdrawable(traded).eth > 5 && withdrawable(traded).usdc < 10000);
});

// Spending a whole balance is allowed and leaves nothing to pay with. The page then offers the
// sandbox reset beside its message. Those buttons sit inside forms, so they must not submit them.
test('spending a whole balance empties it, and the page offers the reset beside the message', () => {
  const state = swap(initialState(), 'usdc', 20000);
  assert.equal(state.wallet.usdc, 0);
  assert.throws(() => swap(state, 'usdc', 20000), /Not enough virtual funds\./);
  const page = readFileSync(new URL('../public/liquidity.html', import.meta.url), 'utf8');
  const heading = page.match(/<button[^>]*id="reset"[^>]*>([^<]*)<\/button>/)[1];
  for (const id of ['swap-reset', 'lp-reset']) {
    const [tag, label] = page.match(new RegExp('<button([^>]*id="' + id + '"[^>]*)>([^<]*)</button>')).slice(1);
    assert.match(tag, /type="button"/);
    assert.match(tag, /\bhidden\b/);
    assert.equal(label, heading);
  }
  // The swap just made is reported in the same row, in a region of its own that is always in the page.
  assert.match(page, /<div class="form-error-row"><p class="form-done" id="swap-done" role="status"><\/p><p class="form-error" id="swap-error" role="status"><\/p>/);
  assert.match(page, /<div class="form-error-row"><p class="form-done" id="lp-done" role="status"><\/p><p class="form-error" id="lp-error" role="status"><\/p>/);
});

test('both liquidity labs describe invalid inputs with the same sentence', () => {
  const page = readFileSync(new URL('../public/liquidity.html', import.meta.url), 'utf8');
  const copy = id => page.match(new RegExp('<div id="' + id + '"[^>]*>.*?<p class="body-copy">([^<]*)</p></div>'))[1];
  assert.equal(copy('cl-invalid'), 'Check the highlighted input message. Results and sharing will return when all inputs are valid.');
  assert.equal(copy('cl-invalid'), copy('scenario-invalid'));
});
