import test from 'node:test';
import assert from 'node:assert/strict';
import { LENDING_LESSONS } from '../public/learning/lending-essentials.js';
import { LOOP_LESSONS } from '../public/learning/borrowing-loops.js';
import { LST_DISCOUNT_LESSON } from '../public/learning/lst-discount-lesson.js';

const lessons = [...LENDING_LESSONS, ...LOOP_LESSONS, LST_DISCOUNT_LESSON];
const card = id => { const lesson = lessons.find(item => item.id === id); return [lesson.takeaway ?? null, lesson.explanation ?? null, lesson.pitfall]; };

test('the card after a lending figure keeps a line only where the page has not said it yet', () => {
  // By the card the reader has the outcome, the figure's caption and its fine print. A takeaway or an
  // explanation that said one of those again is gone; every caution stays.
  assert.deepEqual(card('supply'), ['Borrowers pay interest to use ETH from the pool. As a supplier, you receive part of that interest.', null,
    'Even without debt, the token’s price can fall, the protocol can have problems, or funds may be unavailable when you want to withdraw.']);
  assert.deepEqual(card('borrow'), [null, 'The liquidation rule counts 80% of your ETH’s value against what you owe. In a liquidation, someone else repays some or all of your debt and takes ETH of yours worth that much, plus a bonus. That ETH does not come back if the price recovers.',
    'Keeping the borrowed USDC in your wallet does not repay the loan. Interest can keep adding to what you owe.']);
  assert.deepEqual(card('conditions'), [null, null,
    'This example uses simple interest. On a protocol like Aave, debt compounds: you also pay interest on earlier interest, so it grows faster than shown here.']);
  assert.deepEqual(card('respond'), [null,
    'Repaying takes $1,000 off the debt. Adding collateral adds $1,000 of ETH, and the liquidation rule counts 80% of it. Both use outside money; a higher health factor does not make either action a profit.',
    'If the loan can already be liquidated, someone may repay some of your debt and take ETH from you, plus a bonus, before your response goes through.']);
  assert.deepEqual(card('build'), ['The extra ETH is financed by debt. This is leverage: more price exposure from the same starting money.', null,
    'The USDC was spent on ETH. Counting both would count the same money twice.']);
  assert.deepEqual(card('stress'), [null, null, 'Borrow interest can push the loan toward liquidation even if ETH’s price stays flat.']);
  assert.deepEqual(card('unwind'), [null, null, 'Going in and coming out both cost swaps. At an unchanged price you get back 4.97 of your 5 ETH: about $52 less.']);
  const [takeaway, explanation, caution] = card('discount');
  assert.match(takeaway, /So 10% off the price takes 40% of what you would keep\. A 25% discount would leave you with zero WETH after repaying\./);
  assert.deepEqual([explanation, caution], [null, 'Unwrapping wstETH gives you stETH. To repay this loan you still need WETH.']);
});

test('what left the card and is not said elsewhere on the page is optional reading', () => {
  const deeper = id => lessons.find(item => item.id === id).deeper;
  assert.equal(deeper('borrow')[0], 'The loan starts with a 50% debt-to-collateral ratio. The model uses 75% maximum starting LTV and an 80% liquidation threshold as illustrative settings, not current Aave market parameters. A price fall can take the debt past the borrowing limit without yet making the loan eligible for liquidation.');
  assert.equal(deeper('respond')[2], 'In a liquidation, someone repays debt and receives collateral plus a bonus. The repayment reduces what is owed; the extra collateral taken as the bonus reduces net assets. After a partial liquidation, a price recovery raises the value of the ETH you still hold. It does not return the ETH already taken. Experiment shows a separate, hypothetical single-event illustration.');
  // Said in full there already, so its short form left the card's caution.
  assert.match(deeper('respond')[3], /Repayment lowers the debt balance on which future interest accrues.*Adding ETH leaves that debt in place/);
});
