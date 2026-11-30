import test from 'node:test';
import assert from 'node:assert/strict';
import { exactField } from '../public/lib/exact-field.js';
import { experimentScenario, calculateScenario, upgradeScenario } from '../public/models/cp50-v2.js';
import { scenarioHash, scenarioFromHash } from '../public/lib/scenario-links.js';

const field = () => ({ value: '' });

test('a fee field shows cents and keeps the exact amount until the reader edits it', () => {
  const input = field(), fees = exactField(input);
  fees.fill(428.93218813452404);
  assert.equal(input.value, '428.93');
  assert.equal(fees.read(), 428.93218813452404);
  // Editing the field takes over, even back to the same digits plus a change.
  input.value = '428.94'; assert.equal(fees.read(), 428.94);
  input.value = '500'; assert.equal(fees.read(), 500);
  input.value = '  12.5 '; assert.equal(fees.read(), 12.5);
  input.value = ''; assert.ok(Number.isNaN(fees.read()));
  // Amounts that are already whole cents are shown as they are.
  for (const value of [0, 100, 44.87, 0.5, 1e9]) { fees.fill(value); assert.equal(input.value, String(value)); assert.equal(fees.read(), value); }
  // A new exact amount replaces the old one.
  fees.fill(44.8729810778068); assert.equal(input.value, '44.87'); assert.equal(fees.read(), 44.8729810778068);
  fees.fill(10); input.value = '44.87'; assert.equal(fees.read(), 44.87, 'An old exact amount does not come back.');
  // Rounding up is shown rounded and still read exactly.
  fees.fill(0.005000001); assert.equal(input.value, '0.01'); assert.equal(fees.read(), 0.005000001);
});

test('the amount that matches holding survives display, sharing and reopening', () => {
  const matched = experimentScenario(upgradeScenario({ investment: 5000, initialPrice: 2000, futurePrice: 4000, fees: 100 }), 'break-even');
  assert.doesNotMatch(String(matched.fees), /^\d+(\.\d{1,2})?$/, 'The exact amount has more than two decimals.');
  const input = field(), fees = exactField(input);
  fees.fill(matched.fees);
  assert.equal(input.value, '428.93');
  // What the lab calculates with is the exact amount: holding is matched to the last cent.
  const result = calculateScenario({ ...matched, fees: fees.read() });
  assert.ok(Math.abs(result.difference) < 1e-9);
  // The shared link carries it, and reopening shows cents again over the same amount.
  const reopened = scenarioFromHash(scenarioHash(result));
  assert.equal(reopened.fees, matched.fees);
  const again = field(), reread = exactField(again);
  reread.fill(reopened.fees);
  assert.equal(again.value, '428.93'); assert.equal(reread.read(), matched.fees);
});
