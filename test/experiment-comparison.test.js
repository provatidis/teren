import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentComparison, comparisonNote, comparisonScope, equalFeesNote } from '../public/lib/experiment-comparison.js';
import { experimentFacts, experimentView } from '../public/lib/saved-experiments.js';
import { validateExperimentDraft } from '../public/data/saved-experiments.js';
import { LST_DEFAULTS } from '../public/models/lst-loop-v2.js';
import { LST_DEFAULTS as LST_V1 } from '../public/models/lst-loop-v1.js';
import { LOAN_DEFAULTS } from '../public/models/collateral-loan-v2.js';
import { LOOP_DEFAULTS } from '../public/models/borrowing-loop-v1.js';
import { DEFAULT_SCENARIO } from '../public/models/cp50-v2.js';
import { DEFAULT_SCENARIO as SCENARIO_V1 } from '../public/models/cp50-v1.js';
import { DEFAULT_RANGE } from '../public/models/cl-range-v2.js';

const entry = (model, defaults) => (changes = {}, more = {}) => validateExperimentDraft({ model, inputs: { ...defaults, ...changes }, ...more });
const lst = entry('lst-loop-v2', LST_DEFAULTS), loan = entry('collateral-loan-v2', LOAN_DEFAULTS), loop = entry('borrowing-loop-v1', LOOP_DEFAULTS);
const full = entry('cp50-v2', { ...DEFAULT_SCENARIO, futurePrice: 4000, fees: 100 }), range = entry('cl-range-v2', DEFAULT_RANGE);
const texts = rows => Object.fromEntries(rows.map(({ label, cells }) => [label, cells.map(cell => cell.text)]));

test('the settings that differ are the ones changed, and every other setting is listed once as the same', () => {
  const { differs, same } = experimentComparison([lst({ discount: 35, oracleMode: 'market' }), lst({ discount: 20 }), lst()]);
  assert.deepEqual(texts(differs), { 'Market discount': ['35%', '20%', '0%'], Oracle: ['Market price', 'Conversion rate', 'Conversion rate'] });
  assert.equal(same.length, 20); assert.equal(new Set(same.map(([label]) => label)).size, 20);
  for (const [make, changes] of [
    [lst, { collateral: 6, rate: 1.3, targetExposure: 2, maxLTV: 91, threshold: 95, swapCost: .2, days: 30, stakingAPY: 4, lendingAPY: 1, borrowAPR: 5, exitCost: 1, flashFee: .1, gas: .01, ethUSD: 3000, repayPercent: 40, bonus: 5, buildFlashFee: .1, exitMode: 'wsteth', exitAvailable: false }],
    [loan, { collateral: 9, start: 2100, borrow: 900, future: 1900, days: 9, supplyAPR: 1.5, borrowAPR: 6.5, maxLTV: 74, threshold: 81, budget: 250, interestMode: 'simple' }],
    [loop, { collateral: 9, start: 2100, future: 1900, days: 9, supplyAPR: 1.5, borrowAPR: 6.5, maxLTV: 76, threshold: 84, rounds: 4, borrowPercent: 41, swapCost: .9, interestMode: 'simple' }],
    [full, { investment: 6000, initialPrice: 2100, futurePrice: 1900, fees: 7, feeDays: 9, openingCost: 1, collectionCost: 2, closingCost: 3 }],
    [range, { investment: 6000, initialPrice: 2100, futurePrice: 1900, lowerPrice: 1700, upperPrice: 2300, fees: 7, fullRangeFees: 8 }],
  ]) for (const [key, value] of Object.entries(changes)) {
    const changed = experimentComparison([make(), make({ [key]: value })]).differs;
    assert.equal(changed.length, 1, key); assert.notEqual(changed[0].cells[0].text, changed[0].cells[1].text, key);
  }
  assert.deepEqual(texts(experimentComparison([loan({ borrow: 0 }), loan({ borrow: 0, collateralEnabled: false })]).differs), { 'Supply used as collateral': ['Yes', 'No'] });
});

test('results are the ones each saved card shows, in the same order for every setup', () => {
  for (const entries of [[lst({ discount: 40, oracleMode: 'market' }), lst({ days: 0 }), entry('lst-loop-v1', LST_V1)()], [loan({ future: 900 }), loop(), loan({ borrow: 0 })], [full(), range(), entry('cp50-v1', SCENARIO_V1)()]]) {
    // The price that each setup needs to beat holding stands in the comparison only.
    const results = experimentComparison(entries).results.filter(({ label }) => label !== 'ETH price to beat holding'), plain = text => text.replace(/ WETH$/, '').replace(/^\+/, '');
    entries.forEach((item, column) => experimentFacts(item).filter(([label]) => !/boundary reached/.test(label)).forEach(([, value], row) =>
      assert.equal(plain(results[row].cells[column].text), plain(value))));
  }
});

test('liquidity setups name the ETH prices at which each beats holding, also when none does', () => {
  const row = entries => experimentComparison(entries).results[3];
  // The same $100 in fees covers a far narrower stretch for a range than for the full range.
  const both = row([full({ futurePrice: 2100 }), range({ fees: 100 }), entry('cp50-v1', SCENARIO_V1)()]);
  assert.equal(both.label, 'ETH price to beat holding'); assert.deepEqual(both.cells.map(cell => cell.text), ['$1,280.00 to $2,880.00', '$1,826.96 to $2,180.87', '$1,280.00 to $2,880.00']);
  assert.deepEqual(row([full({ fees: 0 }), full({ openingCost: 150 })]).cells, [{ text: 'None', note: 'Matches at $2,000.00' }, { text: 'None' }]);
  assert.ok(experimentComparison([lst(), lst({ days: 9 })]).results.every(({ label }) => label !== both.label));
  assert.match(comparisonScope([full(), range()]), /^Assumed fee income and any entered costs are included and stay the same at every ETH price; fees remain separate USD cash\. /);
});

test('loans and loops name the ETH price above which each beats holding, in the loop lab’s words', () => {
  const cells = entries => { const { label, cells: found } = experimentComparison(entries).results[2]; assert.equal(label, 'ETH price to beat holding'); return found; };
  const year = { collateral: 5, start: 2000, future: 2200, days: 365 };
  assert.deepEqual(cells([loop({ ...year, rounds: 4, borrowPercent: 70 }), loop({ ...year, rounds: 2, borrowPercent: 60 }), loan({ ...year, borrow: 5000 })]).map(cell => cell.text), ['Above $2,044.14', 'Above $2,025.17', 'Above $2,538.00']);
  assert.deepEqual(cells([loop({ ...year, rounds: 5, borrowPercent: 75, supplyAPR: 10, borrowAPR: 6, days: 1825 }), loop({ ...year, rounds: 0 }), loan({ ...year, borrow: 5000, supplyAPR: 0 })]), [{ text: 'Above liquidation', note: '$1,425.42' }, { text: 'Any price' }, { text: 'None' }]);
  // Before any time passes a loan is worth what holding is, and so is a supply without interest.
  assert.deepEqual(cells([loan({ days: 0 }), loop({ rounds: 0, days: 0 })]).map(cell => cell.text), ['None · always the same', 'None · always the same']);
});

test('a loan that can be liquidated says so in words', () => {
  const health = entries => experimentComparison(entries).results.find(row => row.label === 'Health factor').cells;
  assert.deepEqual(health([lst({ discount: 35, oracleMode: 'market' }), lst()]).map(cell => cell.warn), ['Eligible for liquidation', undefined]);
  assert.deepEqual(health([loan({ borrow: 0 }), loan()]).map(cell => cell.text === 'No debt'), [true, false]);
  // Rates alone can pass the boundary before the last day; only then does a row give the day.
  const row = entries => experimentComparison(entries).results.find(item => item.label === 'Liquidation boundary reached');
  assert.equal(row([lst({ discount: 35, oracleMode: 'market' }), lst()]), undefined);
  assert.deepEqual(row([lst({ targetExposure: 8, borrowAPR: 40 }), lst({ discount: 35, oracleMode: 'market' }), lst()]).cells.map(cell => cell.text.replace(/[\d.]+$/, 'N')), ['Around day N', 'At the end', 'Not reached']);
});

test('a setting that only one kind of setup has is a difference when it shapes the result', () => {
  const { differs, same } = experimentComparison([loop({ collateral: 5, start: 2000, future: 1400, days: 90 }), loan({ collateral: 5, start: 2000, future: 1400, days: 90 })]), rows = texts(differs);
  assert.deepEqual(rows.Model, ['Borrowing loop', 'Single loan']); assert.equal(rows['Borrowing rounds'][1], '—'); assert.equal(rows['Borrowed amount'][0], '—');
  assert.equal(rows['Additional budget'], undefined); assert.ok(same.some(([label]) => label === 'Additional budget'));
  assert.match(comparisonNote([loop(), loan(LOOP_DEFAULTS.future === LOAN_DEFAULTS.future ? {} : { future: LOOP_DEFAULTS.future })]), /Single loans keep the borrowed cash; loops spend it on ETH\.$/);
});

test('two values never print alike when they differ', () => {
  const pairs = [[2000.001, 2000.002], [2000, 2000.0001], [1e7, 1e7 - .001]];
  for (const [a, b] of pairs) { const [row] = experimentComparison([full({ futurePrice: a }), full({ futurePrice: b })]).differs; assert.notEqual(row.cells[0].text, row.cells[1].text); }
  assert.deepEqual(experimentComparison([full({ futurePrice: 2500.5 }), full({ futurePrice: 2500 })]).differs[0].cells.map(cell => cell.text), ['$2,500.50', '$2,500']);
});

test('the line above the results says what the setups share and when they are not a ranking', () => {
  for (const [entries, note] of [
    [[lst(), lst()], 'These setups are the same.'],
    [[lst(), lst({ targetExposure: 2 })], 'Same starting wstETH and conditions. Only the construction differs.'],
    [[lst(), lst({ discount: 5 })], 'Same starting wstETH, different conditions.'],
    [[lst(), lst({ collateral: 6 })], 'Different starting wstETH or conversion rates. Each loop is compared with holding its own tokens, so this is not a ranking.'],
    [[loan(), loan({ borrow: 900 })], 'Same original ETH and conditions.'],
    [[loan(), loan({ future: 900 })], 'Same original ETH, different conditions.'],
    [[loan(), loan({ start: 2100 })], 'Different starting ETH or prices. Each setup is compared with holding its own ETH, so this is not a ranking.'],
    [[full(), full({ fees: 7 })], 'Same starting tokens and future ETH price.'],
    [[full(), full({ futurePrice: 900 })], 'Same starting tokens, different future ETH prices.'],
    [[range(), range({ lowerPrice: 1500 })], 'Same budget and starting price, different starting tokens. Each position is compared with holding its own tokens, so this is not a ranking.'],
    [[full(), full({ investment: 10 })], 'Different budgets or starting prices. Each position is compared with holding its own tokens, so this is not a ranking.'],
  ]) assert.equal(comparisonNote(entries), note);
  assert.doesNotMatch(comparisonScope([lst(), lst()]), /reference/);
  assert.match(comparisonScope([loop({}, { comparison: { rounds: 1, borrowPercent: null } }), loop()]), /Each column shows the main setup\.$/);
});

test('the note on equal fees shows only when one range lies inside another and nothing but the ranges sets the fees apart', () => {
  const note = 'These setups assume the same fees. In the same pool, a narrower range earns more while ETH stays inside it, so equal fees can make the wider one look better.';
  const fees = { fees: 100, futurePrice: 2100 }, apr = { feeMode: 'apr', feeAPR: 20, feeDays: 30, futurePrice: 2100 }, wide = { lowerPrice: 1000, upperPrice: 3000 };
  for (const entries of [
    [full(fees), range(fees)], [range(fees), full(fees)], [range(fees), range({ ...fees, ...wide })], [range(fees), range({ ...fees, upperPrice: 2300 })],
    [range(fees), range({ ...fees, ...wide }), full(fees)], [full(apr), range(apr)], [full({ ...fees, futurePrice: 2600 }), range(fees)],
    // Costs do not change what a range earns.
    [full({ ...fees, openingCost: 20 }), range(fees)],
  ]) assert.equal(equalFeesNote(entries), note);
  for (const entries of [
    [full({ ...fees, fees: 5 }), range(fees)], [full({ ...fees, fees: 0 }), range({ ...fees, fees: 0 })], [full(apr), range({ ...apr, feeAPR: 21 })], [full(apr), range({ ...apr, feeDays: 31 })],
    [full(fees), range({ ...fees, investment: 6000 })], [full({ ...fees, initialPrice: 1900 }), range(fees)], [range(fees), range({ ...fees, futurePrice: 2500 })], [full(fees), full({ ...fees, futurePrice: 2500 })],
    [range({ ...fees, lowerPrice: 1500, upperPrice: 1900 }), range({ ...fees, lowerPrice: 1800, upperPrice: 2400 })], [loan(), loop()], [lst(), lst({ targetExposure: 2 })],
  ]) assert.equal(equalFeesNote(entries), null);
});

test('the note on equal fees is true: with the same budget, the range inside always holds more liquidity', () => {
  // Liquidity from the starting tokens, on whichever side of the price holds more of the range.
  const liquidity = (entry, low, high) => {
    const { eth, usdc } = experimentView(entry).initial, at = Math.sqrt(Math.min(Math.max(2000, low), high)), below = at - Math.sqrt(low), above = 1 / at - 1 / Math.sqrt(high);
    return below > above * 2000 ? usdc / below : eth / above;
  };
  const all = Math.sqrt(experimentView(full()).initial.eth * experimentView(full()).initial.usdc);
  for (const low of [500, 1200, 1800, 2100]) for (const high of [2150, 2600, 5000]) for (const a of [0, .1, .4]) for (const b of [.5, .8, 1]) {
    const from = low + (high - low) * a, to = low + (high - low) * b, outer = liquidity(range({ lowerPrice: low, upperPrice: high }), low, high), inner = liquidity(range({ lowerPrice: from, upperPrice: to }), from, to);
    assert.ok(outer > all, `${low}–${high} against the full range`);
    if (a > 0 || b < 1) assert.ok(inner > outer, `${from}–${to} inside ${low}–${high}`);
  }
});

test('loans and loops show the liquidation boundary with their results', () => {
  const seen = experimentComparison([loop({ future: 2200, days: 365, rounds: 4, borrowPercent: 70 }), loan({ future: 2200, days: 365, borrow: 5000 }), loop({ rounds: 0 })]);
  assert.deepEqual(texts(seen.results)['Liquidation boundary (ETH price)'], ['$1,648.41', '$1,288.07', 'No debt']);
  assert.equal(texts(seen.more)['Liquidation boundary (ETH price)'], undefined);
});
