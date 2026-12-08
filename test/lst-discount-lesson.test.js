import assert from 'node:assert/strict';
import test from 'node:test';
import { checkLSTDiscountUnderstanding, LST_DISCOUNT_LESSON, lstDiscountCase } from '../public/learning/lst-discount-lesson.js';
import { readLSTHash } from '../public/lib/lst-links.js';
import { calculateLST } from '../public/models/lst-loop-v2.js';

test('the discounted sale reduces the WETH left after repayment with balances, time and lender price fixed', () => {
  const { stages: { start, discount } } = lstDiscountCase();
  assert.deepEqual(discount.input, { ...start.input, discount: 10 });
  assert.equal(start.input.days, 0);
  for (const { result } of [start, discount]) {
    assert.equal(result.end.collateral, 4);
    assert.equal(result.end.debt, 3.75);
    assert.equal(result.end.oraclePrice, 1.25);
    assert.equal(result.end.healthFactor.toFixed(2), '1.10');
    assert.equal(result.end.status, 'above');
    assert.equal(result.exit.status, 'complete');
  }
  assert.equal(start.result.end.collateralValue, 5);
  assert.equal(discount.result.end.collateralValue, 4.5);
  assert.equal(start.result.exit.cash, 1.25);
  assert.equal(discount.result.exit.cash, 0.75);
});

test('changing only the oracle crosses the boundary without a second market loss or an executed exit', () => {
  const { stages: { discount, market } } = lstDiscountCase();
  assert.deepEqual(market.input, { ...discount.input, oracleMode: 'market' });
  const { end, exit } = market.result;
  assert.equal(end.oraclePrice, end.marketPrice);
  assert.equal(end.healthFactor.toFixed(2), '0.99');
  assert.equal(end.status, 'eligible');
  for (const key of ['marketPrice', 'collateral', 'debt', 'collateralValue', 'net']) {
    assert.equal(end[key], discount.result.end[key]);
  }
  assert.equal(end.net, 0.75);
  assert.equal(exit.status, 'boundary');
  assert.equal(exit.cash, null);
  assert.equal(exit.remaining.debt, 3.75);
});

test('each scene hands off its exact model input to Hold and stress as an independent lesson example', () => {
  const { result, stages } = lstDiscountCase();
  assert.equal(result, stages.discount.result);
  for (const { href, input } of Object.values(stages)) {
    const url = new URL(href, 'https://teren.sh/');
    assert.equal(url.pathname, '/lending.html');
    // Each stage's link lands on the market discount and brings no question.
    assert.equal(url.search, '?from=lesson&show=discount');
    assert.deepEqual(readLSTHash(url.hash), { status: 'ready', input, view: 'hold' });
  }
});

test('one partial liquidation cancels half the WETH debt and transfers collateral worth the repayment plus its bonus', () => {
  const { stages: { market }, liquidations: { withBonus } } = lstDiscountCase();
  const { end, liquidation } = withBonus.result;
  const { repay, seized, remaining } = liquidation;
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} differs from ${expected}`);
  assert.deepEqual(withBonus.input, market.input);
  assert.deepEqual(end, market.result.end);
  assert.equal(end.status, 'eligible');
  assert.equal(end.net, 0.75);
  assert.equal(end.marketPrice, 1.125);
  assert.equal(end.marketPrice, end.oraclePrice);
  assert.equal(withBonus.input.repayPercent, 50);
  assert.equal(withBonus.input.bonus, 3);
  assert.equal(repay, 1.875);
  assert.equal(remaining.debt, end.debt - repay);
  close(seized, 1.93125 / 1.125);
  close(remaining.collateral + seized, end.collateral);
  close(liquidation.marketValueTaken, 1.93125);
  close(liquidation.bonusAtOracle, 0.05625);
  close(remaining.net, 0.69375);
  close(end.net - remaining.net, liquidation.marketValueTaken - repay);
});

test('repeating the same liquidation without a bonus reduces collateral and debt by equal market value', () => {
  const { withBonus, zeroBonus } = lstDiscountCase().liquidations;
  assert.deepEqual(zeroBonus.input, { ...withBonus.input, bonus: 0 });
  assert.deepEqual(zeroBonus.result.end, withBonus.result.end);
  const { end, liquidation } = zeroBonus.result;
  assert.equal(liquidation.repay, withBonus.result.liquidation.repay);
  assert.equal(liquidation.bonusAtOracle, 0);
  assert.ok(liquidation.remaining.collateral < end.collateral);
  assert.equal(liquidation.remaining.debt, 1.875);
  assert.ok(Math.abs(liquidation.marketValueTaken - liquidation.repay) < 1e-12);
  assert.ok(Math.abs(liquidation.remaining.net - end.net) < 1e-12);
});

test('the liquidation panel’s lab link opens the lesson’s assumptions in the lab’s liquidation disclosure', () => {
  const { liquidations: { withBonus, zeroBonus } } = lstDiscountCase();
  const url = new URL(withBonus.href, 'https://teren.sh/');
  assert.equal(url.pathname, '/lending.html');
  assert.equal(url.searchParams.get('from'), 'lesson');
  assert.equal(url.searchParams.get('show'), 'liquidation'); assert.equal(url.searchParams.get('ask'), 'bonus');
  assert.deepEqual(readLSTHash(url.hash), { status: 'ready', input: withBonus.input, view: 'hold' });
  // The zero-bonus case is told in one sentence. The lab is where the bonus is changed.
  assert.equal(new URL(zeroBonus.href, 'https://teren.sh/').search, '?from=lesson&show=discount');
});

const lesson = LST_DISCOUNT_LESSON;
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, actual + ' is not ' + expected);

test('the lesson asks one prediction and one question after the figure, with no “why” question', () => {
  for (const key of ['reasoning', 'reasons', 'reasonFeedback', 'applicationEvidence', 'predictionNotes']) assert.equal(lesson[key], undefined, key);
  const example = lstDiscountCase();
  assert.deepEqual(lesson.predictions.map(([value]) => value), ['health-only', 'sale-only', 'both']);
  assert.equal(lesson.listedPredictions, true, 'One, the other, then both.');
  assert.equal(example.prediction, 'sale-only');
  assert.equal(lesson.listedApplications, undefined, 'Three unlike answers: the page shuffles them.');
  for (const [application] of lesson.applications) {
    assert.ok(lesson.applicationFeedbackByChoice[application]);
    const checked = checkLSTDiscountUnderstanding(lesson.id, application);
    assert.equal(checked.passed, application === 'boundary');
    assert.equal(checked.passed, application === example.application);
  }
  assert.throws(() => checkLSTDiscountUnderstanding('other', 'boundary'), RangeError);
});

test('the intro and the first question state the lesson’s own position', () => {
  const { stages: { start, discount } } = lstDiscountCase();
  assert.deepEqual([start.input.rate, start.input.collateral, start.result.end.collateral, discount.input.discount], [1.25, 1, 4, 10]);
  assert.match(lesson.intro, /^wstETH wraps stETH, Lido’s staked ETH\. In this example, 1 wstETH unwraps into 1\.25 stETH\./);
  assert.match(lesson.intro, /You started with 1 wstETH and borrowed WETH to buy 3 more\. Your lender shows a health factor of 1\.10\.$/);
  assert.equal(lesson.question, 'Buyers now offer 10% less for your wstETH. Your lender still values each one at 1.25 WETH. What falls?');
  assert.equal(discount.result.end.oraclePrice, 1.25);
});

test('the outcome: only what you would keep falls, by 40%, and at 25% nothing is left with the health factor unmoved', () => {
  const { stages: { start, discount }, nothingLeft } = lstDiscountCase();
  assert.deepEqual([discount.result.end.collateralValue, start.result.end.collateralValue, discount.result.end.debt], [4.5, 5, 3.75]);
  assert.deepEqual([discount.result.exit.cash, start.result.exit.cash], [0.75, 1.25]);
  assert.equal(lesson.finding, 'The WETH you would keep. Buyers now offer 4.5 WETH for the four wstETH, down from 5, and you still owe 3.75. ' +
    'You would keep 0.75 WETH instead of 1.25. Your health factor stays at 1.10, because the lender still counts 1.25 WETH per wstETH.');
  // Under the figure: the size of the fall, then the discount that leaves nothing.
  close((start.result.exit.cash - discount.result.exit.cash) / start.result.exit.cash, .4);
  assert.deepEqual(nothingLeft.input, { ...start.input, discount: 25 });
  assert.equal(nothingLeft.result.end.collateralValue, nothingLeft.result.end.debt);
  assert.deepEqual([nothingLeft.result.exit.status, nothingLeft.result.exit.cash, nothingLeft.result.end.status], ['complete', 0, 'above']);
  assert.equal(nothingLeft.result.end.healthFactor, start.result.end.healthFactor);
  assert.equal(lesson.takeaway, 'The discount applies to all four wstETH, and the debt does not shrink. So 10% off the price takes 40% of what you would keep. ' +
    'A 25% discount would leave you with zero WETH after repaying. Your health factor would still read 1.10.');
});

test('the second question: only at the market-price lender can a discount push the loan below its boundary', () => {
  const { stages: { start, discount, market } } = lstDiscountCase();
  assert.equal(lesson.applicationContext, 'Back at the 10% discount. A second lender values wstETH at what buyers offer for it. ' +
    'You have the same loan there: 4 wstETH supplied, 3.75 WETH owed. Before the discount it showed a health factor of 1.10 too.');
  assert.equal(lesson.applicationQuestion, 'What can a discount do at the second lender that it cannot do at the first?');
  // Before the discount the two lenders count the same price, so both show 1.10.
  const marketBefore = calculateLST({ ...start.input, oracleMode: 'market' });
  assert.equal(marketBefore.end.healthFactor, start.result.end.healthFactor);
  // At the first lender no discount in the model's range moves the health factor.
  for (const cut of [0, 10, 25, 50]) assert.equal(calculateLST({ ...start.input, discount: cut }).end.status, 'above', cut + '%');
  // At the second, this 10% discount is already enough, and buyers offer what they offered.
  assert.equal(market.result.end.healthFactor.toFixed(2), '0.99');
  assert.equal(market.result.end.status, 'eligible');
  assert.deepEqual([market.result.end.marketPrice, market.result.end.collateralValue], [1.125, 4.5]);
  assert.equal(market.result.end.collateralValue, discount.result.end.collateralValue);
  const feedback = lesson.applicationFeedbackByChoice;
  assert.equal(feedback.boundary, 'The second lender’s count follows buyers down, so a discount lowers its health factor. This 10% discount is already enough: ' +
    'the health factor falls from 1.10 to 0.99, and below 1 the loan can be liquidated. Buyers still offer the same 4.5 WETH for the four wstETH.');
  assert.match(feedback.offer, /^Buyers offer 1\.125 WETH per wstETH whichever lender holds it: 4\.5 WETH for the four\./);
  for (const copy of [feedback.offer, feedback.nothing]) assert.match(copy, /This 10% discount takes it from 1\.10 to 0\.99, and below 1 the loan can be liquidated\.$/);
  // The lab stops its exit preview below the boundary, so the text says what buyers offer, not what a sale brings.
  assert.equal(market.result.exit.status, 'boundary');
  for (const copy of [lesson.applicationContext, ...Object.values(feedback)]) assert.doesNotMatch(copy, /sale would|would sell|closing/i, copy);
  // The lessons say a loan can be liquidated. None says it is.
  for (const copy of [lesson.finding, lesson.takeaway, ...Object.values(feedback), lesson.accomplishment, lesson.liquidation.note]) assert.doesNotMatch(copy, /is liquidated|eligible/i, copy);
});

test('nothing above the second question says what a market-price lender’s health factor does', () => {
  const before = [lesson.intro, lesson.setup.action, lesson.setup.assumptions, lesson.question, ...lesson.predictions.map(([, text]) => text),
    lesson.finding, lesson.takeaway, lesson.pitfall, ...lesson.deeper];
  for (const copy of before) assert.doesNotMatch(copy, /0\.99|falls below 1|market[- ]price lender|second lender|used the buyers/i, copy);
});

test('after the answer: the market-price loan opens in the lab, and one liquidation is told with its cost', () => {
  const { stages: { market }, liquidations: { withBonus, zeroBonus } } = lstDiscountCase();
  const evidence = lesson.answerEvidence();
  assert.deepEqual([evidence.title, evidence.note, evidence.explore.text], ['See it in the lab', 'Opens this loan at the market-price lender.', 'Open the market-price loan in the lab ↗']);
  // The same loan as the market stage, with the lesson's question beside the market discount.
  assert.equal(evidence.explore.href, market.href.replace('&show=discount', '&show=discount&ask=discount'));
  const panel = lesson.liquidation, event = withBonus.result.liquidation;
  assert.equal(panel.intro, 'A liquidator repays 50% of your debt for a 3% bonus. The market and this lender both value each wstETH at 1.125 WETH.');
  assert.deepEqual(panel.transfers, [['The liquidator pays the lender', '1.875 WETH'], ['The liquidator takes from your collateral', '1.7167 wstETH']]);
  close(event.seized, 1.93125 / 1.125);
  assert.equal(panel.note, 'The collateral taken is worth 1.93125 WETH. Of that, 1.875 WETH clears debt. The other 0.05625 WETH is the liquidator’s bonus, ' +
    'and it is what the liquidation costs you. With no bonus, the collateral taken would be worth exactly the debt it clears, and your position would still be worth 0.75 WETH after debt.');
  close(withBonus.result.end.net - event.remaining.net, event.bonusAtOracle);
  close(zeroBonus.result.liquidation.marketValueTaken, zeroBonus.result.liquidation.repay);
  close(zeroBonus.result.liquidation.remaining.net, withBonus.result.end.net);
  assert.equal(panel.link, 'Try a 3% bonus in the lab ↗');
});
