import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateLoan, LOAN_DEFAULTS } from '../public/models/collateral-loan-v2.js';
import { moveAfterResponses } from '../public/models/loan-accounting.js';
import { boundaryStatus, budgetOutcome, healthLabel } from '../public/lib/lending-presentation.js';

const loan = changes => calculateLoan({ ...LOAN_DEFAULTS, ...changes });
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected)), actual + ' is not ' + expected);

test('a later price move keeps what each response bought or repaid', () => {
  const result = loan({ future: 1500, budget: 1000 }), before = structuredClone(result);
  const same = moveAfterResponses(result, 1500);
  for (const name of ['unchanged', 'repay', 'add']) for (const key of ['collateralTokens', 'debt', 'healthFactor', 'boundaryPrice', 'status']) assert.equal(same[name][key], result.responses[name][key], name + ' ' + key);
  close(same.addGain, 0);
  const later = moveAfterResponses(result, 1100);
  close(later.unchanged.healthFactor, 0.88); close(later.repay.healthFactor, 1.1); close(later.add.healthFactor, 8500 / 1500 * 1100 * 0.8 / 5000);
  assert.deepEqual([later.unchanged.status, later.repay.status, later.add.status], ['eligible', 'above', 'eligible']);
  close(later.add.collateralTokens, 5 + 1000 / 1500);
  // Buying at $1,100 is another case: it adds more ETH, and that loan is still above its boundary.
  assert.equal(loan({ future: 1100, budget: 1000 }).responses.add.status, 'above');
  assert.deepEqual(result, before);
});

test('repaying is level with keeping the budget at any price, and adding ETH gains or loses with it', () => {
  for (const days of [0, 365]) for (const budget of [0, 250, 1000, 9000]) for (const price of [0.01, 700, 1500, 2100, 9000]) {
    const result = loan({ future: 1500, budget, days }), later = moveAfterResponses(result, price);
    const worth = (position, cash) => position.collateralValue - position.debt + cash, kept = worth(later.unchanged, budget);
    close(worth(later.repay, result.responses.repay.unused), kept);
    close(worth(later.add, 0) - kept, later.addGain);
  }
});

test('while the supplied ETH is worth more than the debt, adding ETH always reaches its boundary before repaying does', () => {
  for (const future of [900, 1250, 1500, 4000]) for (const threshold of [50, 80, 95]) for (const budget of [1, 1000, 4400]) {
    const { repay, add, unchanged } = moveAfterResponses(loan({ borrow: 4500, maxLTV: 45, threshold, future, budget }), future);
    if (unchanged.collateralValue <= unchanged.debt) continue;
    assert.ok(add.boundaryPrice > repay.boundaryPrice && add.boundaryPrice < unchanged.boundaryPrice, [future, threshold, budget].join());
  }
});

test('each loan names the price its state turns on, and the budget line names a gain or a loss', () => {
  const at = price => moveAfterResponses(loan({ future: 1500, budget: 1000 }), price);
  assert.equal(boundaryStatus(at(1500).add), 'Above the boundary at $1,102.94');
  assert.equal(boundaryStatus(at(1000).repay), 'At the boundary, $1,000.00');
  assert.equal(boundaryStatus(at(1100).add), 'Eligible for liquidation below $1,102.94');
  assert.equal(healthLabel(at(1100).add.healthFactor), '< 1.00');
  assert.equal(boundaryStatus(moveAfterResponses(loan({ budget: 6000 }), 900).repay), 'No loan to liquidate');
  assert.equal(budgetOutcome(1000, at(1500).addGain), 'Before any liquidation, both choices are level with keeping the $1,000.00.');
  assert.equal(budgetOutcome(1000, at(1050).addGain), 'Before any liquidation, repaying is level with keeping the $1,000.00. Adding ETH is $300.00 behind.');
  assert.equal(budgetOutcome(1000, at(1950).addGain), 'Before any liquidation, repaying is level with keeping the $1,000.00. Adding ETH is $300.00 ahead.');
});
