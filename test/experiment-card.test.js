import test from 'node:test';
import assert from 'node:assert/strict';
import { experimentCard, experimentFacts, experimentView } from '../public/lib/saved-experiments.js';
import { experimentComparison } from '../public/lib/experiment-comparison.js';
import { validateExperimentDraft } from '../public/data/saved-experiments.js';
import { LST_DEFAULTS } from '../public/models/lst-loop-v2.js';
import { LOAN_DEFAULTS } from '../public/models/collateral-loan-v2.js';
import { LOOP_DEFAULTS } from '../public/models/borrowing-loop-v1.js';
import { DEFAULT_SCENARIO } from '../public/models/cp50-v2.js';
import { DEFAULT_SCENARIO as SCENARIO_V1 } from '../public/models/cp50-v1.js';
import { DEFAULT_RANGE } from '../public/models/cl-range-v2.js';

const entry = (model, defaults) => (changes = {}, more = {}) => validateExperimentDraft({ model, inputs: { ...defaults, ...changes }, ...more });
const lst = entry('lst-loop-v2', LST_DEFAULTS), loan = entry('collateral-loan-v2', LOAN_DEFAULTS), loop = entry('borrowing-loop-v1', LOOP_DEFAULTS);
const full = entry('cp50-v2', DEFAULT_SCENARIO), old = entry('cp50-v1', SCENARIO_V1), range = entry('cl-range-v2', DEFAULT_RANGE);
const rising = { targetExposure: 8, borrowAPR: 5, rateChange: true, laterAPR: 25, changeDay: 90 }, beside = { comparison: { targetExposure: 2 } };
const words = rows => rows.map(([label, value]) => [label, value]);

test('a card shows two results, and the other figures wait under More', () => {
  assert.deepEqual(words(experimentCard(lst()).results), [['Difference vs holding', '+0.0992 WETH'], ['Health factor', '1.42']]);
  assert.deepEqual(experimentCard(lst()).more.map(([label]) => label), ['Assets minus debt · before liquidation', 'WETH debt']);
  assert.deepEqual(experimentCard(loan()).results.map(([label]) => label), ['Difference vs holding', 'Health factor']);
  assert.deepEqual(experimentCard(loan()).more.map(([label]) => label), ['Assets minus debt · before liquidation', 'USDC debt']);
  assert.deepEqual(experimentCard(range({ fullRangeFees: 7 })).results.map(([label]) => label), ['Position after fees & costs', 'Difference vs holding']);
  assert.deepEqual(words(experimentCard(range({ fullRangeFees: 7, openingCost: 3 })).more).slice(1), [['Costs', '$3.00'], ['50/50 reference fees', '$7.00']]);
  assert.deepEqual(experimentCard(old()).results.map(([label]) => label), ['Position + assumed cash fees', 'Difference vs holding']);
  assert.deepEqual(experimentCard(old()).more.map(([label]) => label), ['Holding the starting tokens'], 'An older setup has no costs to show.');
});

test('a liquidation warning is always in view, never only under More', () => {
  const byRates = experimentCard(lst(rising));
  assert.deepEqual(byRates.results.slice(1), [['Health factor', '0.90 · Eligible for liquidation', true], ['Liquidation boundary reached', 'Around day 197.8', true]]);
  assert.equal(byRates.note, 'Later balances assume no liquidation.');
  const atEnd = experimentCard(lst({ discount: 35, oracleMode: 'market' }));
  assert.deepEqual(atEnd.results.slice(1), [['Health factor', '0.92 · Eligible for liquidation', true]]);
  assert.equal(atEnd.note, 'Balances assume no liquidation.');
  assert.deepEqual(experimentCard(lst(rising, beside)).results.map(([label]) => label), ['Your setup · vs holding', 'Your setup · health factor', 'Your setup · liquidation boundary reached']);
  const loans = [loan({ collateral: 5, start: 2000, future: 1000, borrow: 5000, days: 90 }), loop({ collateral: 5, start: 2000, future: 1400, days: 90, rounds: 4, borrowPercent: 70 })];
  for (const item of loans) assert.match(experimentCard(item).results[1][1], / · Eligible for liquidation$/);
  assert.equal(experimentCard(lst()).note, ''); assert.ok(experimentCard(lst()).results.every(row => !row[2]));
});

test('no figure of a saved setup is lost between the card and More', () => {
  let seed = 7; const pick = (low, high) => low + (seed = seed * 16807 % 2147483647) / 2147483647 * (high - low);
  let warned = 0, compared = 0;
  for (let i = 0; i < 400; i++) {
    const price = pick(500, 5000), drafts = [
      () => lst({ collateral: pick(1, 50), targetExposure: pick(1.2, 9), discount: pick(0, 40), days: pick(1, 900), borrowAPR: pick(0, 30), oracleMode: i % 2 ? 'market' : LST_DEFAULTS.oracleMode }, i % 3 ? {} : beside),
      () => loan({ collateral: pick(1, 20), start: price, future: price * pick(.4, 1.6), borrow: price * pick(0, .7), days: pick(0, 700) }),
      () => loop({ collateral: pick(1, 20), start: price, future: price * pick(.4, 1.6), rounds: 1 + i % 5, borrowPercent: pick(10, 70), days: pick(0, 700) }),
      () => full({ investment: pick(100, 1e6), initialPrice: price, futurePrice: price * pick(.2, 4), fees: pick(0, 900), openingCost: pick(0, 50) }),
      () => range({ investment: pick(100, 1e6), initialPrice: price, lowerPrice: price * pick(.4, .9), upperPrice: price * pick(1.1, 3), futurePrice: price * pick(.2, 4), fees: pick(0, 900) }),
    ];
    for (const draft of drafts) {
      let item; try { item = draft(); experimentView(item); } catch { continue; } // Some random loans are not valid setups.
      const { results, more, note } = experimentCard(item), said = [...results, ...more].map(([, value]) => value).join(' | ') + ' | ' + note; compared++;
      for (const [label, value] of experimentFacts(item)) if (!/boundary reached/.test(label)) assert.ok(said.includes(value), label + ' ' + value + ' not in ' + said);
      const { end } = experimentView(item).result;
      if (end && ['eligible', 'boundary'].includes(end.status)) { warned++; assert.ok(results.some(([, , warning]) => warning)); }
    }
  }
  assert.ok(compared > 1200 && warned > 50, `${compared} setups, ${warned} with a warning`);
});

test('the comparison and the cards call the result against holding by one name', () => {
  for (const make of [lst, loan, loop, full, range]) {
    const rows = experimentComparison([make(), make()]).results.map(({ label }) => label.replace(/ \(WETH\)$/, ''));
    assert.ok(rows.includes('Difference vs holding'), rows.join(', '));
    assert.ok(experimentCard(make()).results.some(([label]) => label === 'Difference vs holding'));
  }
});
