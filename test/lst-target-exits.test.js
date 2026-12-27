import test from 'node:test';
import assert from 'node:assert/strict';
import { LST_DEFAULTS, LST_KEYS, LST_MODEL, calculateLST, validateLST, targetExposureLimit, upgradeLST } from '../public/models/lst-loop-v2.js';
import { LST_DEFAULTS as OLD_DEFAULTS, calculateLST as calculateOld } from '../public/models/lst-loop-v1.js';
import { lstHash, readLSTHash } from '../public/lib/lst-links.js';
import { LST_DRAFT_KEY, readLSTDraft, saveLSTDraft } from '../public/data/lst-state.js';
import { createExperiment, addExperiment, emptyLibrary, libraryJSON, parseLibrary } from '../public/data/saved-experiments.js';
import { experimentView, experimentSummary, defaultExperimentName } from '../public/lib/saved-experiments.js';
import { experimentComparison } from '../public/lib/experiment-comparison.js';
import { lstAheadLine, lstAheadVersions, lstBreakEvenLine, lstExitVersusHolding } from '../public/lib/lst-presentation.js';
import { daysToMatch } from '../public/models/lst-holding-time.js';
import { saveExperimentLocation, readExperimentLocation } from '../public/data/experiment-location.js';

const input = changes => ({ ...LST_DEFAULTS, ...changes });
const near = (actual, expected, tolerance = 1e-11) => assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)), `${actual} != ${expected}`);
const memory = () => { const values = new Map(); return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }; };

test('target exposure purchases the exact token quantity and finances each build cost once', () => {
  const r = calculateLST(input({ targetExposure: 3, days: 0, swapCost: 1, buildFlashFee: 1 }));
  // 5 original wstETH at 1.2 WETH. Buying 10 more after 1% loss needs
  // 12 / .99 WETH; long-term borrowing also finances the 1% flash fee.
  near(r.start.collateral, 15);
  near(r.start.debt, 12 / .99 * 1.01);
  near(r.buildCosts, 12 / .99 * .01);
  near(r.buildFlashCost, 12 / .99 * .01);
  near(r.start.net, 6 - r.buildCosts - r.buildFlashCost);
  assert.equal(r.exposure, 3);
  for (let i = 1; i < r.steps.length; i++) {
    const step = r.steps[i], before = r.steps[i - 1].position;
    near(step.position.net, before.net - (step.cost ?? 0));
  }
  const states = Object.fromEntries(r.steps.map(step => [step.action, step.position]));
  near(states['build-flash'].walletWETH, states['build-flash'].flashDebt);
  assert.equal(states['build-flash'].debt, 0);
  assert.equal(states.buy.walletWETH, 0);
  assert.equal(states.supply.walletLST, 0);
  near(states.finance.walletWETH, r.start.debt);
  near(states.finance.flashDebt, 12 / .99);
  assert.ok(states.finance.debt <= states.finance.collateralValue * .9);
  assert.equal(r.start.walletWETH, 0); assert.equal(r.start.flashDebt, 0);
});

test('1x target has no purchase, loan or flash fee and matches unlooped holding', () => {
  const r = calculateLST(input({ targetExposure: 1, discount: 20, lendingAPY: 0, days: 730 }));
  assert.equal(r.steps.length, 1); assert.equal(r.start.debt, 0);
  assert.equal(r.buildCosts, 0); assert.equal(r.buildFlashCost, 0);
  near(r.vsHolding, 0); assert.equal(r.end.healthFactor, null);
});

test('the target limit includes swap loss and financed flash fees and never clamps a requested position', () => {
  for (const swapCost of [0, .1, 5]) for (const buildFlashFee of [0, .05, 5]) for (const maxLTV of [10, 75, 90, 98]) {
    const p = input({ swapCost, buildFlashFee, maxLTV, threshold: 99, days: 0 });
    const limit = targetExposureLimit(p), at = calculateLST({ ...p, targetExposure: limit });
    near(at.start.debt / at.start.collateralValue, maxLTV / 100);
    assert.ok(at.start.healthFactor > 1);
    assert.ok(validateLST({ ...p, targetExposure: limit * 1.00001 }).targetExposure);
  }
  assert.throws(() => calculateLST(input({ targetExposure: 10 })), RangeError);
  assert.equal(validateLST(input({ maxLTV: 40, targetExposure: 1.5 })).borrowPercent, undefined);
  assert.ok(validateLST(input({ buildMode: 'rounds', maxLTV: 40 })).borrowPercent);
});

test('all new assumptions are required and malformed or nonfinite targets are rejected', () => {
  for (const key of LST_KEYS) { const p = input(); delete p[key]; assert.ok(Object.keys(validateLST(p)).length, key); }
  for (const changes of [{ targetExposure: .99 }, { targetExposure: Infinity }, { targetExposure: '3' },
    { buildMode: 'flash-on-aave' }, { exitMode: 'ETH' }, { buildFlashFee: -1 }, { buildFlashFee: NaN }]) {
    assert.throws(() => calculateLST(input(changes)), RangeError);
  }
});

test('round-mode upgrade preserves legacy construction, accrual, liquidation and full-WETH exit', () => {
  for (const rounds of [0, 1, 8]) for (const oracleMode of ['rate', 'market']) {
    const p = { ...OLD_DEFAULTS, rounds, oracleMode, days: 730, discount: 25, rateChange: true };
    const old = calculateOld(p), now = calculateLST(upgradeLST(p));
    for (const key of ['initial', 'steps', 'start', 'end', 'rate', 'exposure', 'firstRateBoundary', 'liquidation', 'vsHolding']) {
      assert.deepEqual(now[key], old[key], key);
    }
    for (const [key, value] of Object.entries(old.exit)) assert.deepEqual(now.exit[key], value, key);
    assert.equal(now.input.exitMode, 'weth'); assert.equal(now.input.buildMode, 'rounds');
    assert.equal(now.input.oracleMode, oracleMode);
  }
});

test('the value bridge and break-even rate include target-construction costs before interest', () => {
  for (const targetExposure of [1.1, 3, 8]) for (const stakingAPY of [-20, 0, 3, 20]) for (const discount of [0, 25, 50]) {
    const r = calculateLST(input({ targetExposure, stakingAPY, discount, lendingAPY: 2, rateChange: true }));
    near(r.end.net, r.initialValue - r.buildCosts - r.buildFlashCost + r.stakingGain + r.lendingGain - r.borrowInterest - r.discountLoss);
  }
  const r = calculateLST(input());
  const matched = calculateLST(input({ borrowAPR: r.breakEvenAPR }));
  near(matched.vsHolding, 0);
});

test('keep-wstETH exit sells only enough to clear principal, fee and flat cost', () => {
  const r = calculateLST(input({ collateral: 10, rate: 1, targetExposure: 2, swapCost: 0, buildFlashFee: 0,
    days: 0, exitCost: 20, flashFee: 5, gas: 1.5, exitMode: 'wsteth' }));
  const e = r.exit;
  // 20 wstETH and 10 WETH debt. Sell 15 tokens for 12 WETH after 20%
  // loss: 10 principal + .5 flash fee + 1.5 flat cost. Keep 5 tokens.
  assert.equal(e.status, 'complete'); near(e.sold, 15); near(e.retained, 5);
  near(e.swapLoss, 3); near(e.flashCost, .5); near(e.remaining.net, 5);
  assert.equal(e.cash, 0); assert.equal(e.remaining.debt, 0); assert.equal(e.remaining.flashDebt, 0);
  assert.equal(e.remaining.collateral, 0); near(e.remaining.walletLST, 5);
  near(r.exits.weth.cash, 4);
  near(e.remaining.net, r.end.net - e.swapLoss - e.flashCost - e.gas);
  const sale = e.steps.find(step => step.action === 'sell-part');
  near(sale.position.walletWETH, 12); near(sale.position.walletLST, 5);
  near(sale.position.flashDebt, 10);
});

test('retained exit uses the discounted sale price even when the oracle follows conversion', () => {
  const base = input({ days: 0, targetExposure: 2, exitMode: 'wsteth' });
  const plain = calculateLST(base), discounted = calculateLST({ ...base, discount: 20 });
  near(plain.end.healthFactor, discounted.end.healthFactor);
  assert.ok(discounted.exit.sold > plain.exit.sold);
  assert.ok(discounted.exit.retained < plain.exit.retained);
  near(discounted.exit.sold * discounted.end.marketPrice * (1 - base.exitCost / 100), discounted.end.debt + discounted.exit.flashCost + base.gas);
});

test('switching exit destination preserves the position and accounts for the different amount sold', () => {
  const p = input(), sell = calculateLST(p), keep = calculateLST({ ...p, exitMode: 'wsteth' });
  assert.deepEqual(sell.end, keep.end);
  assert.deepEqual(sell.exits, keep.exits);
  near(keep.exit.remaining.net - sell.exit.cash, keep.exit.retained * keep.end.marketPrice * p.exitCost / 100);
  for (const exit of Object.values(keep.exits)) {
    assert.equal(exit.remaining.debt, 0); assert.equal(exit.remaining.flashDebt, 0);
    assert.ok(exit.remaining.net <= keep.end.net);
  }
});

test('each exit has its own break-even rate and discount, at which it only matches holding', () => {
  // Selling all is compared with selling the original tokens; keeping wstETH, with the original tokens themselves.
  const ahead = r => r.input.exitMode === 'weth' ? r.exit.cash - r.holdingAfterExit : r.exit.retained - r.input.collateral;
  for (const exitMode of ['weth', 'wsteth']) {
    for (const changes of [{}, { targetExposure: 8 }, { days: 730, lendingAPY: 1 }, { exitCost: .4, flashFee: .2, gas: .01 }, { buildMode: 'rounds', oracleMode: 'market' }, { rateChange: true, laterAPR: 2.2 }]) {
      const p = input({ exitMode, ...changes }), before = calculateLST(p), { breakEvenAPR, breakEvenDiscount } = before.exit;
      assert.ok(breakEvenDiscount > 0 && breakEvenDiscount < before.breakEvenDiscount, 'exit costs leave less room for a discount');
      assert.ok(breakEvenAPR < before.breakEvenAPR, 'and for a borrow rate');
      const atDiscount = calculateLST({ ...p, discount: breakEvenDiscount }), atRate = calculateLST({ ...p, rateChange: false, borrowAPR: breakEvenAPR });
      for (const r of [atDiscount, atRate]) { assert.equal(r.exit.status, 'complete'); near(ahead(r), 0); }
      assert.ok(ahead(calculateLST({ ...p, discount: breakEvenDiscount + .1 })) < 0); assert.ok(ahead(calculateLST({ ...p, rateChange: false, borrowAPR: breakEvenAPR + .1 })) < 0);
    }
    assert.ok(calculateLST(input({ exitMode, days: 180 })).exit.breakEvenDiscount < 0, 'ahead of holding before the exit, behind it after');
    const none = calculateLST(input({ exitMode, targetExposure: 1 })).exit;
    assert.equal(none.breakEvenAPR, null); assert.equal(none.breakEvenDiscount, null);
    assert.equal(calculateLST(input({ exitMode, days: 0 })).exit.breakEvenAPR, null);
  }
  const free = calculateLST(input({ exitCost: 0, flashFee: 0, gas: 0 }));
  for (const exit of Object.values(free.exits)) { near(exit.breakEvenAPR, free.breakEvenAPR); near(exit.breakEvenDiscount, free.breakEvenDiscount); }
  // Both sellers pay the flat cost. Someone who keeps the tokens pays it alone.
  const flat = calculateLST(input({ gas: .05 })).exits, small = calculateLST(input({ gas: 0 })).exits;
  near(flat.weth.breakEvenDiscount, small.weth.breakEvenDiscount); assert.ok(flat.wsteth.breakEvenDiscount < small.wsteth.breakEvenDiscount);
});

test('each exit says how it ends against holding, and says nothing when it cannot', () => {
  for (const [changes, sale, kept] of [
    [{}, '0.056 WETH more than holding and then selling.', '0.043 wstETH more than you started with.'],
    [{ days: 180 }, '0.0035 WETH less than holding and then selling.', '0.0054 wstETH less than you started with.'],
    // Selling pays the flat cost either way. Keeping the original tokens pays nothing.
    [{ days: 200 }, '0.0028 WETH more than holding and then selling.', '0.0001 wstETH less than you started with.'],
    [{ targetExposure: 1 }, 'The same as holding and then selling.', '0.0024 wstETH less than you started with.'],
    [{ targetExposure: 1, gas: 0 }, 'The same as holding and then selling.', 'The same as you started with.'],
    [{ discount: calculateLST(input()).exits.weth.breakEvenDiscount - .0001 }, '<0.0001 WETH more than holding and then selling.', '0.0024 wstETH less than you started with.'],
    [{ exitAvailable: false }, '', ''], [{ targetExposure: 9, discount: 12 }, '', ''], [{ oracleMode: 'market', discount: 50 }, '', ''],
  ]) for (const exitMode of ['weth', 'wsteth']) {
    const r = calculateLST(input({ ...changes, exitMode }));
    assert.deepEqual([lstExitVersusHolding(r, 'weth'), lstExitVersusHolding(r, 'wsteth')], [sale, kept], JSON.stringify(changes));
  }
  const r = calculateLST(input());
  assert.equal(lstExitVersusHolding({ ...r, holdingAfterExit: -.001 }, 'weth'), '', 'no comparison with a sale that cannot cover its own costs');
});

test('the day the loop catches up is the first whole day it is level with holding or ahead', () => {
  // The lab's own result on one day: before exit costs, sold to WETH, and with the wstETH kept.
  const gaps = (p, days) => {
    const { end, vsHolding } = calculateLST({ ...p, days }), owed = end.debt * (1 + p.flashFee / 100), price = end.marketPrice * (1 - p.exitCost / 100);
    return [vsHolding, end.collateral * price - owed - p.collateral * price, end.collateral - (owed + p.gas) / price - p.collateral];
  };
  for (const [changes, ...expected] of [
    [{}, ['from', 58, 1825], ['from', 192, 1825], ['from', 201, 1825]],
    [{ targetExposure: 8 }, ['from', 58, 1825], ['from', 192, 1825], ['from', 194, 1825]],
    [{ discount: 3 }, ['from', 1221, 1825], ['from', 1355, 1825], ['from', 1364, 1825]],
    [{ discount: 5 }, ['never', null, null], ['never', null, null], ['never', null, null]],
    [{ rateChange: true, changeDay: 300 }, ['window', 58, 345], ['window', 192, 320], ['window', 201, 318]],
    [{ lendingAPY: 1 }, ['from', 23, 1825], ['from', 75, 1825], ['from', 79, 1825]],
    [{ lendingAPY: 8.9, borrowAPR: 13.88, laterAPR: 4.59, rateChange: true, changeDay: 1656, targetExposure: 3.78 }, ['several', 88, 1577], ['several', 367, 1255], ['several', 384, 1241]],
    [{ swapCost: 0, buildFlashFee: 0 }, ['always', 0, 1825], ['from', 134, 1825], ['from', 144, 1825]],
    // Level on the first day and behind on every other is not catching up.
    [{ swapCost: 0, buildFlashFee: 0, borrowAPR: 4 }, ['never', null, null], ['never', null, null], ['never', null, null]],
    [{ targetExposure: 1 }, ['no-loan', null, null], ['no-loan', null, null], ['no-loan', null, null]],
  ]) {
    const p = input(changes), r = calculateLST(p);
    [null, 'weth', 'wsteth'].forEach((destination, i) => {
      const { status, from, to } = daysToMatch(r, destination), name = JSON.stringify(changes) + ' ' + destination;
      assert.deepEqual([status, from, to], expected[i], name);
      if (from === null) return;
      assert.ok(gaps(p, from)[i] >= -1e-9 && gaps(p, to)[i] >= -1e-9, name + ' is level or ahead on both days');
      if (from > 0) assert.ok(gaps(p, from - 1)[i] < 0, name + ' is behind the day before');
      if (to < 1825) assert.ok(gaps(p, to + 1)[i] < 0, name + ' is behind the day after');
    });
  }
  // Two months at 40% make this loan eligible on the way to day 831.
  const doomed = input({ targetExposure: 9.5, rateChange: true, borrowAPR: 40, laterAPR: 0, changeDay: 60, days: 10 });
  assert.equal(daysToMatch(calculateLST(doomed)).status, 'liquidated');
  assert.ok(gaps(doomed, 831)[0] > 0 && calculateLST({ ...doomed, days: 831 }).firstRateBoundary < 60);
});

test('the line under the days slider names both days, before exit costs and after them', () => {
  const line = (changes, exit = true) => { const r = calculateLST(input(changes)); return lstAheadLine(daysToMatch(r), exit ? daysToMatch(r, r.input.exitMode) : null).replaceAll('\u00a0', ' '); };
  const risk = 'the loan can be liquidated before it catches up.';
  for (const [changes, expected] of [
    [{}, 'Ahead of holding from day 58. After exit costs, from day 192.'],
    [{ days: 30 }, 'Ahead of holding from day 58. After exit costs, from day 192.'],
    [{ exitMode: 'wsteth' }, 'Ahead of holding from day 58. After exit costs, from day 201.'],
    [{ discount: 3 }, 'Ahead of holding from day 1,221. After exit costs, from day 1,355.'],
    [{ exitCost: 5 }, 'Ahead of holding from day 58. After exit costs, not within five years.'],
    [{ discount: 5 }, 'Not ahead of holding within five years.'],
    [{ swapCost: 0, buildFlashFee: 0 }, 'Ahead of holding from the start. After exit costs, from day 134.'],
    [{ rateChange: true, changeDay: 300 }, 'Ahead of holding only from day 58 to day 345. After exit costs, only from day 192 to day 320.'],
    [{ targetExposure: 9.5, rateChange: true, borrowAPR: 40, laterAPR: 0, changeDay: 60, days: 10 }, 'T' + risk.slice(1)],
    // Ahead twice: no single day would be true, so none is named.
    [{ lendingAPY: 8.9, borrowAPR: 13.88, laterAPR: 4.59, rateChange: true, changeDay: 1656, targetExposure: 3.78 }, ''],
  ]) assert.equal(line(changes), expected, JSON.stringify(changes));
  assert.equal(line({}, false), 'Ahead of holding from day 58, before exit costs.', 'With no exit to compare it says which costs are left out');
  const from = day => ({ status: 'from', from: day, to: 1825 }), none = { from: null, to: null };
  assert.equal(lstAheadLine(from(58), { status: 'liquidated', ...none }), 'Ahead of holding from day\u00a058. After exit costs, ' + risk);
  assert.equal(lstAheadLine(from(58), { status: 'several', ...none }), 'Ahead of holding from day\u00a058, before exit costs.');
});

test('the line under the days slider keeps room for every discount', () => {
  for (const changes of [{}, { exitMode: 'wsteth' }, { exitCost: 5 }, { lendingAPY: 1 }, { rateChange: true, changeDay: 300 }, { rateChange: true, laterAPR: 9, changeDay: 1200, stakingAPY: 8, borrowAPR: 4, lendingAPY: 1, exitCost: 5 }]) {
    const { input: setup, start } = calculateLST(input(changes)), at = discount => [null, setup.exitMode].map(exit => daysToMatch({ input: { ...setup, discount }, start }, exit));
    const room = Math.max(...lstAheadVersions(Array.from({ length: 25 }, (_, step) => at(50 * (step / 24) ** 3)), 1825, setup.rateChange && setup.laterAPR > setup.borrowAPR).map(text => text.length));
    for (let step = 0; step <= 200; step++) {
      const text = lstAheadLine(...at(50 * (step / 200) ** 2.5));
      assert.ok(text.length <= room, JSON.stringify(changes) + ': ' + text);
    }
  }
});

test('where the line says so, more exposure moves no break-even, enlarges the gain or loss and lowers the health factor', () => {
  let said = 0;
  for (const stakingAPY of [1, 3, 8]) for (const borrowAPR of [0.5, 2, 6]) for (const discount of [0, 0.4, 5]) for (const days of [30, 365, 1500]) for (const oracleMode of ['rate', 'market']) for (const changes of [{}, { swapCost: 0, buildFlashFee: 0 }, { rateChange: true, laterAPR: 5, changeDay: 200 }]) {
    const at = targetExposure => calculateLST(input({ stakingAPY, borrowAPR, discount, days, oracleMode, ...changes, targetExposure })), less = at(2), more = at(3);
    if (![less, more].every(r => lstBreakEvenLine(r, daysToMatch(r)).includes('More exposure changes'))) continue;
    said++;
    const name = JSON.stringify(more.input);
    near(more.breakEvenAPR, less.breakEvenAPR, 1e-9); near(more.breakEvenDiscount, less.breakEvenDiscount, 1e-9);
    assert.deepEqual(daysToMatch(more), daysToMatch(less), name);
    assert.equal(Math.sign(more.vsHolding), Math.sign(less.vsHolding), name);
    assert.ok(Math.abs(more.vsHolding) > Math.abs(less.vsHolding), name);
    assert.ok(more.end.healthFactor < less.end.healthFactor, name);
  }
  assert.ok(said > 100, 'said in ' + said + ' setups');
});

test('the line under the break-evens names the day in each case', () => {
  const sold = 'you end with less WETH than holding and then selling.', kept = 'you end with less wstETH than you started with.';
  for (const [changes, before, after] of [
    [{}, 'Above either percentage, or before day 58, the loop ends behind holding. More exposure changes none of these, but makes the gain or loss larger and the health factor lower.', 'Above either percentage after costs, or before day 192, ' + sold],
    [{ exitMode: 'wsteth', days: 180 }, 'Above either percentage, or before day 58, the loop ends behind holding. More exposure changes none of these, but makes the gain or loss larger and the health factor lower.', 'Even with no discount, ' + kept + ' You catch up on day 201.'],
    [{ days: 30 }, 'Even with no discount, the loop ends behind holding. It catches up on day 58.', 'Even with no discount, ' + sold + ' You catch up on day 192.'],
    [{ rateChange: true, changeDay: 300 }, 'Even with no discount, the loop ends behind holding. It is ahead only from day 58 to day 345.', 'Even with no discount, ' + sold + ' You are ahead only from day 192 to day 320.'],
    [{ rateChange: true, changeDay: 300, days: 310 }, 'Above either percentage, or outside days 58–345, the loop ends behind holding. More exposure changes none of these, but makes the gain or loss larger and the health factor lower.', 'Above either percentage after costs, or outside days 192–320, ' + sold],
    [{ borrowAPR: 3 }, 'Even with no discount, the loop ends behind holding. It does not catch up within five years.', 'Even with no discount, ' + sold + ' You do not catch up within five years.'],
    [{ discount: 5 }, 'Above either percentage, the loop ends behind holding. At your discount, it does not catch up within five years. More exposure changes none of these, but makes the gain or loss larger and the health factor lower.', 'Above either percentage after costs, ' + sold + ' At your discount, you do not catch up within five years.'],
    [{ discount: 3 }, 'Above either percentage, or before day 1,221, the loop ends behind holding. More exposure changes none of these, but makes the gain or loss larger and the health factor lower.', 'Above either percentage after costs, or before day 1,355, ' + sold],
    [{ lendingAPY: 1 }, 'Above either percentage, or before day 23, the loop ends behind holding.', 'Above either percentage after costs, or before day 75, ' + sold],
    [{ swapCost: 0, buildFlashFee: 0 }, 'Above either percentage, the loop ends behind holding. More exposure changes neither, but makes the gain or loss larger and the health factor lower.', 'Above either percentage after costs, or before day 134, ' + sold],
    [{ targetExposure: 9.5, rateChange: true, borrowAPR: 40, laterAPR: 0, changeDay: 60, days: 10 }, 'Even with no discount, the loop ends behind holding. The loan can be liquidated before it catches up.', 'Even with no discount, ' + sold + ' The loan can be liquidated before you catch up.'],
    // Ahead twice: no single day would be true, so none is named.
    [{ lendingAPY: 8.9, borrowAPR: 13.88, laterAPR: 4.59, rateChange: true, changeDay: 1656, targetExposure: 3.78 }, 'Above either percentage, the loop ends behind holding.', null],
  ]) {
    const r = calculateLST(input(changes)), line = destination => lstBreakEvenLine(r, daysToMatch(r, destination), destination), plain = value => value.replaceAll('\u00a0', ' ');
    assert.equal(plain(line(null)), before, JSON.stringify(changes));
    if (after) assert.equal(plain(line(r.input.exitMode)), after, JSON.stringify(changes));
    assert.doesNotMatch(line(null) + line('weth'), /days? \d/, 'a day never parts from its number');
  }
});

test('without debt a retained exit skips flash borrowing, but funds a nonzero withdrawal cost', () => {
  const free = calculateLST(input({ targetExposure: 1, days: 0, gas: 0, exitMode: 'wsteth' })).exit;
  assert.equal(free.retained, 5); assert.equal(free.sold, 0);
  assert.deepEqual(free.steps.map(step => step.action), ['start', 'release', 'keep']);
  const paid = calculateLST(input({ targetExposure: 1, days: 0, gas: .01, exitMode: 'wsteth' })).exit;
  assert.ok(paid.sold > 0); assert.equal(paid.flashCost, 0);
  assert.ok(!paid.steps.some(step => step.action === 'flash'));
});

test('blocked exits move nothing and retain debt for unavailability, shortfall and current/earlier boundaries', () => {
  const cases = [{ exitAvailable: false }, { gas: 100 }, { discount: 50, targetExposure: 8, days: 0 },
    { oracleMode: 'market', discount: 50 },
    { targetExposure: 8, stakingAPY: 20, borrowAPR: 100, rateChange: true, laterAPR: 0, changeDay: 90 }];
  for (const changes of cases) {
    const r = calculateLST(input(changes));
    for (const e of Object.values(r.exits)) {
      assert.notEqual(e.status, 'complete'); assert.equal(e.cash, null); assert.equal(e.retained, null);
      assert.deepEqual(e.steps, []); assert.deepEqual(e.remaining, r.end);
    }
  }
});

test('complete new links retain target, fees and exit destination; old links remain unchanged', () => {
  const p = input({ targetExposure: 3.456789, buildFlashFee: .123, exitMode: 'wsteth' });
  for (const view of ['build', 'hold', 'exit']) assert.deepEqual(readLSTHash(lstHash(p, view)), { status: 'ready', input: p, view });
  const hash = lstHash(p);
  for (const broken of [hash + '&exitMode=weth', hash.replace('&targetExposure=3.456789', ''), hash.replace('lst-loop-v2', 'lst-loop-v3'), hash.replace('exitMode=wsteth', 'exitMode=eth')]) {
    assert.equal(readLSTHash(broken).status, 'invalid');
  }
  assert.deepEqual(readLSTHash(lstHash(OLD_DEFAULTS)).input, OLD_DEFAULTS);
});

test('both model versions survive drafts, mixed saved libraries, exports and Home resumption', () => {
  const store = memory(), storage = () => store, p = input({ exitMode: 'wsteth' });
  assert.equal(readLSTDraft(storage).input.buildMode, 'target');
  assert.ok(saveLSTDraft(OLD_DEFAULTS, 'exit', storage));
  assert.deepEqual(readLSTDraft(storage).input, OLD_DEFAULTS);
  assert.ok(saveLSTDraft(p, 'exit', storage));
  assert.equal(JSON.parse(store.getItem(LST_DRAFT_KEY)).version, 2);
  assert.deepEqual(readLSTDraft(storage), { input: p, view: 'exit', status: 'ready' });
  assert.equal(saveLSTDraft({ ...p, targetExposure: 50 }, 'exit', storage), false);
  assert.deepEqual(readLSTDraft(storage).input, p);
  const old = createExperiment({ model: 'lst-loop-v1', inputs: OLD_DEFAULTS }, 'Original rounds', '');
  const fresh = createExperiment({ model: LST_MODEL, inputs: p }, 'Keep staked ETH', '');
  const restored = parseLibrary(libraryJSON(addExperiment(addExperiment(emptyLibrary(), old), fresh)));
  assert.deepEqual(restored.experiments, [fresh, old]);
  const view = experimentView(fresh);
  assert.equal(view.result.exit.mode, 'wsteth');
  const differs = Object.fromEntries(experimentComparison([fresh, old]).differs.map(({ label, cells }) => [label, cells.map(cell => cell.text)]));
  assert.deepEqual(differs['How to build'], ['Target exposure', 'Borrowing rounds']);
  assert.deepEqual(differs['Exit destination'], ['Keep unsold wstETH', 'Sell all to WETH']);
  assert.ok(saveExperimentLocation(LST_MODEL, view.hash, storage));
  assert.equal(readExperimentLocation(storage).route, 'lending.html' + view.hash);
});

test('saved LST descriptions retain fractional time and discount assumptions', () => {
  for (const [model, defaults] of [['lst-loop-v1', OLD_DEFAULTS], [LST_MODEL, LST_DEFAULTS]]) {
    for (const [days, discount] of [[7.25, .55], [7.123456, .123456]]) {
      const entry = { model, inputs: { ...defaults, days, discount } };
      const same = Object.fromEntries(experimentComparison([entry, entry]).same);
      assert.equal(same['Time held'], `${days} days`); assert.equal(same['Market discount'], `${discount}%`);
      assert.ok(experimentSummary(entry).includes(`${days} days · ${discount}% market discount`));
      assert.ok(defaultExperimentName(entry).endsWith(`${discount}% discount`));
    }
  }
});
