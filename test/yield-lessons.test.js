import test from 'node:test';
import assert from 'node:assert/strict';
import { YIELD_LESSONS } from '../public/learning/yield-lessons.js';
import { readSplitSetup } from '../public/data/split-yield-state.js';
import { DEPOSIT, SPLIT_DEFAULTS, splitDeposit } from '../public/models/split-yield-v1.js';
import { splitAtExit } from '../public/models/split-yield-exit-v1.js';

function handoff(lesson) {
  const url = new URL(lesson.experimentHref, 'https://teren.sh/');
  assert.equal(url.pathname, '/yield.html');
  assert.equal(url.searchParams.get('from'), 'lesson');
  return readSplitSetup(url.hash);
}

test('the split follows one deposit; the zero-yield buyers receive its principal and no interest', () => {
  const [split, buyers] = YIELD_LESSONS;
  const { inputs } = handoff(split);
  assert.equal(inputs.ytPrice, 0.02);
  assert.equal(inputs.days, 90);
  const sale = split.scene.stages.find(stage => stage.transfer);
  assert.deepEqual(sale.transfer, { from: 'YT buyer', to: 'Your wallet', value: '20 USDC' });
  assert.equal(split.scene.stages[split.scene.outcome].retainedPayment.value, sale.transfer.value);
  const owners = sale.rows.map(([label, , role]) => [label, role]);
  assert.deepEqual(owners, [['You keep', 'pt'], ['The buyer gets', 'yt']]);
  const { inputs: zero } = handoff(buyers);
  assert.deepEqual([zero.firstApy, zero.secondApy], [0, 0]);
  const payments = buyers.scene.stages[0].rows.map(([, value]) => value);
  const redemptions = buyers.scene.stages[buyers.scene.outcome].rows.map(([, value]) => value);
  assert.deepEqual(payments, ['980 USDC paid', '20 USDC paid']);
  assert.deepEqual(redemptions, ['1,000 USDC in principal', '0 USDC in interest']);
});

test('timing shows opposite YT outcomes on one scale and sends the earlier rise to Experiment', () => {
  const lesson = YIELD_LESSONS.find(item => item.id === 'timing');
  const { inputs, exit } = handoff(lesson);
  assert.deepEqual([inputs.firstApy, inputs.secondApy, inputs.switchDay, inputs.days], [5, 15, 10, 90]);
  assert.equal(exit, null);
  const ratePeriods = lesson.scene.stages.map(({ path }) => [
    [path.switchDay, path.firstApy], [path.days - path.switchDay, path.secondApy],
  ]);
  assert.deepEqual(ratePeriods, [[[80, 5], [10, 15]], [[10, 5], [80, 15]]]);
  const [late, early] = lesson.scene.stages.map(stage => stage.bars);
  assert.equal(late.max, early.max);
  // The same 20 USDC purchase earns ~13.90 or ~30.86 after the yield fee.
  const money = bars => bars.items.map(item => item.value.toFixed(2));
  assert.deepEqual(money(late), ['20.00', '13.90']);
  assert.deepEqual(money(early), ['20.00', '30.86']);
  assert.equal(lesson.scene.stages[lesson.scene.outcome].bars, early);
  const reversed = splitDeposit({ ...inputs, firstApy: 15, secondApy: 5, switchDay: 10 });
  assert.equal(reversed.netInterest.toFixed(2), money(late)[1], 'Ten high-rate days earn the same total at either end of the term.');
});

test('both day-45 offers keep the seller’s earned yield; the question opens the higher quote', () => {
  const lesson = YIELD_LESSONS.find(item => item.id === 'exit');
  const { inputs, exit } = handoff(lesson);
  assert.equal(inputs.budget, 1000);
  assert.deepEqual(exit, { exitDay: 45, exitApy: 15 });
  const [low, high] = lesson.scene.stages;
  const money = stage => stage.bars.items.map(item => item.value.toFixed(2));
  assert.deepEqual(money(low), ['299.86', '286.58']);
  assert.deepEqual(money(high), ['854.17', '286.58']);
  assert.equal(low.bars.max, high.bars.max);
  assert.deepEqual(high.rows.map(([, value]) => value), ['1,002.98 USDC', '1,140.75 USDC']);
  assert.equal(lesson.scene.stages[lesson.scene.outcome], high);
});

// Every figure in the four lessons' text comes from the model.
const lessonById = id => YIELD_LESSONS.find(item => item.id === id);
const late = splitDeposit(SPLIT_DEFAULTS), early = splitDeposit({ ...SPLIT_DEFAULTS, switchDay: 10 });
const none = splitDeposit({ ...SPLIT_DEFAULTS, firstApy: 0, secondApy: 0 });
const quote = apy => splitAtExit(SPLIT_DEFAULTS, { exitDay: 45, exitApy: apy });

test('each yield lesson asks one prediction and one question after the figure, with no “why” question', () => {
  assert.deepEqual(YIELD_LESSONS.map(lesson => lesson.id), ['split', 'buyers', 'timing', 'exit']);
  for (const lesson of YIELD_LESSONS) {
    for (const key of ['reason', 'reasons', 'reasoning']) assert.equal(lesson[key], undefined, lesson.id + ' ' + key);
    for (const key of ['prediction', 'application']) {
      const question = lesson[key], ids = question.choices.map(([id]) => id);
      assert.equal(question.choices.length, 3, lesson.id + ' ' + key);
      assert.equal(new Set(ids).size, 3);
      assert.ok(ids.includes(question.correct), lesson.id + ' ' + key);
      assert.match(question.question, /\?$/);
    }
    // A different prediction is told what it would need to be true. The right one needs no note.
    assert.deepEqual(Object.keys(lesson.prediction.notes).sort(), lesson.prediction.choices.map(([id]) => id).filter(id => id !== lesson.prediction.correct).sort());
    assert.equal(lesson.prediction.feedback, undefined, 'The outcome is stated once, in the finding.');
    assert.deepEqual(Object.keys(lesson.application.feedback).sort(), lesson.application.choices.map(([id]) => id).sort());
    assert.ok(lesson.finding && lesson.applicationLabel && lesson.applicationContext && lesson.hint && lesson.accomplishment, lesson.id);
  }
  assert.deepEqual(YIELD_LESSONS.map(lesson => [lesson.prediction.correct, lesson.application.correct]),
    [['principal-sale', 'sale-interest'], ['mina', 'both'], ['early', 'same'], ['higher', 'buyer']]);
  // Answers on a scale are listed as written; the others are shuffled.
  assert.deepEqual(YIELD_LESSONS.map(lesson => [lesson.prediction.listed === true, lesson.application.listed === true]),
    [[false, false], [false, false], [true, true], [false, false]]);
  // Only lessons 3 and 4 keep a line under the figure.
  assert.deepEqual(YIELD_LESSONS.map(lesson => Boolean(lesson.takeaway)), [false, false, true, true]);
});

test('lesson 1: selling the YT leaves the principal and the sale price; the mirror case leaves the price and the interest', () => {
  const lesson = lessonById('split');
  assert.deepEqual([DEPOSIT, late.ytCost, late.ptCost, SPLIT_DEFAULTS.days], [1000, 20, 980, 90]);
  assert.equal(late.ptCost + late.ytCost, DEPOSIT, 'The two parts of one deposit sell for the deposit.');
  assert.equal(lesson.prediction.question, 'You sell all your YT for 20 USDC and keep your PT. The deposit earns interest for 90 days. Counting the 20 USDC already in your wallet, what is yours on day 90?');
  assert.deepEqual(lesson.prediction.choices.map(([, text]) => text), ['The 1,000 USDC of principal and the 20 USDC from the sale.',
    'The principal, the 20 USDC and the interest as well.', 'The principal only. The 20 USDC has to be paid back.']);
  assert.equal(late.netInterest.toFixed(2), '13.90');
  assert.equal(lesson.finding, 'The principal and the 20 USDC. The buyer paid you from their own wallet, so the whole 1,000 USDC still backs your PT. ' +
    'The interest goes to whoever holds the YT: here the buyer, who can claim 13.90 USDC after the fee.');
  assert.equal(lesson.prediction.notes['with-interest'], 'You cannot have both. The 20 USDC is what the buyer paid for the interest, and you sold all 1,000 YT.');
  assert.equal(lesson.applicationContext, 'Start again with the same deposit. This time you keep all your YT and sell all your PT. A buyer pays you 980 USDC for them.');
  assert.equal(lesson.application.question, 'Counting the 980 USDC already in your wallet, what is yours on day 90?');
  assert.match(lesson.application.feedback['sale-interest'], /Why someone pays 980 USDC today for 1,000 on day 90 is the next lesson\.$/);
  // The figure's last view still says the interest is ready to claim; Go deeper adds what the token is then worth.
  assert.equal(lesson.scene.stages[lesson.scene.outcome].rows[1][0], 'Earned and ready for the buyer to claim');
  assert.ok(lesson.deeper.includes('On day 90 the YT stops earning and is worth nothing as a token. Interest it earned before then can still be claimed.'));
});

test('lesson 2: with no interest only the PT buyer finishes ahead; with more interest than the YT cost, both do', () => {
  const lesson = lessonById('buyers');
  assert.deepEqual([none.ptCost, none.ytCost, none.netInterest], [980, 20, 0]);
  assert.equal(lesson.prediction.question, 'Suppose the deposit earns no interest at all. Can either buyer still finish with more USDC than they paid?');
  assert.equal(lesson.finding, 'Mina. She paid 980 USDC and redeems 1,000. Leo paid 20 USDC for the interest, and there was none.');
  assert.equal(lesson.applicationContext, 'Go back to the start. Mina has paid 980 USDC for the PT and Leo 20 USDC for the YT. This time the deposit earns more interest, after fees, than Leo paid.');
  assert.equal(lesson.application.question, 'Who finishes with more USDC than they paid?');
  assert.deepEqual(lesson.application.choices.map(([, text]) => text), ['Both buyers.', 'Leo only.', 'Mina only.']);
  // Mina's gain is the same whatever the deposit earns; Leo's is the interest less his price.
  for (const deposit of [none, late, early]) assert.equal(DEPOSIT - deposit.ptCost, 20);
  assert.ok(early.netInterest > early.ytCost, 'There is a case in the model where both finish ahead.');
  assert.match(lesson.application.feedback.both, /^Mina still redeems 1,000 USDC for the 980 she paid, whatever the deposit earns\./);
  assert.match(lesson.application.feedback.both, /His gain comes from the deposit’s interest, not out of Mina’s 1,000\./);
  assert.match(lesson.application.feedback.leo, /so she finishes 20 USDC ahead again\./);
  // The size of a good 90 days waits for lesson 3, where the reader sees what produces it.
  for (const copy of [lesson.applicationContext, ...Object.values(lesson.application.feedback)]) assert.doesNotMatch(copy, /30\.86|13\.90/, copy);
  // With no interest one buyer's gain equals the other's loss, so the text claims only where Leo's gain comes from.
  for (const copy of [lesson.accomplishment, ...Object.values(lesson.application.feedback)]) assert.doesNotMatch(copy, /never|always|not the other’s loss/, copy);
});

test('lesson 3: an earlier rise pays more because it lasts longer; the same days in the other order pay the same', () => {
  const lesson = lessonById('timing');
  assert.equal(lesson.prediction.question, 'The buyer pays 20 USDC either way, and the rate ends at 15% either way. In one case it rises on day 10, in the other on day 80. In which case does the buyer collect more interest by day 90?');
  assert.deepEqual(lesson.prediction.choices.map(([, text]) => text), ['The rise on day 10.', 'The rise on day 80.', 'Neither. The total is the same.']);
  assert.deepEqual([early.netInterest.toFixed(2), late.netInterest.toFixed(2)], ['30.86', '13.90']);
  assert.ok(early.netInterest > early.ytCost && late.netInterest < late.ytCost, 'One case ends ahead of the price and the other short of it.');
  assert.equal(lesson.finding, 'The rise on day 10: 30.86 USDC after fees, against 13.90 USDC with the rise on day 80. The first earns 15% for 80 days, the second for 10. ' +
    'The buyer paid 20 USDC either way, so one case ends ahead of the price and the other short of it.');
  assert.equal(lesson.prediction.notes.late, '“The rise on day 80” would be true if the days before the rise paid the higher rate. They pay 5%.');
  // Under the figure: breaking even is not the same as doing as well as a deposit.
  assert.equal(lesson.takeaway, 'Getting the 20 USDC back only covers the purchase. The same 20 USDC in the deposit would have earned interest as well.');
  assert.ok(late.matchGross > late.recoverGross, 'Matching a deposit takes more interest than recovering the price.');
  // The swap: ten days at 15% first, then eighty at 5%, is the day-80 case in the other order.
  const swapped = splitDeposit({ ...SPLIT_DEFAULTS, firstApy: 15, secondApy: 5, switchDay: 10 });
  assert.equal(swapped.netInterest.toFixed(6), late.netInterest.toFixed(6));
  assert.equal(lesson.applicationContext, 'Go back to the rise on day 80: 80 days at 5%, then 10 days at 15%, and 13.90 USDC collected. ' +
    'Now swap the order: 15% for the first 10 days, then 5% for the other 80.');
  assert.deepEqual(lesson.application.choices.map(([, text]) => text), ['Less than 13.90 USDC.', 'The same 13.90 USDC.', 'More than 13.90 USDC.']);
  assert.match(lesson.application.feedback.same, /That holds for a buyer who keeps the YT to day 90 and leaves the interest in\. One who sold on day 45 would have had ten days at 15% in one case and none in the other\.$/);
  // Nothing above the question says what a swapped order pays.
  for (const copy of [lesson.intro, lesson.setup.action, lesson.prediction.question, lesson.finding, lesson.takeaway, ...Object.values(lesson.prediction.notes),
    ...lesson.scene.stages.map(stage => stage.caption), ...lesson.deeper]) assert.doesNotMatch(copy, /either order|swap|reverse|other way round/i, copy);
});

test('lesson 4: a lower PT quote goes with a higher YT quote, the seller keeps what was earned, and the buyer carries the days to come', () => {
  const lesson = lessonById('exit'), low = quote(5), high = quote(15);
  assert.ok(high.ptSale < low.ptSale && high.ytSale > low.ytSale);
  assert.deepEqual([low.ytSale.toFixed(2), high.ytSale.toFixed(2), high.ytInterest.toFixed(2), low.ytInterest.toFixed(2)], ['299.86', '854.17', '286.58', '286.58']);
  assert.equal(lesson.prediction.question, 'The second quote offers less for PT. What does it offer for the matching YT?');
  assert.equal(lesson.finding, 'More: 854.17 USDC at 15%, against 299.86 USDC at 5%. One PT and its YT together still redeem for 1 USDC, so a lower price for PT leaves a higher one for YT. ' +
    'In this example the 286.58 USDC of interest you earned before the sale stays yours at either quote.');
  for (const each of [low, high]) assert.ok(Math.abs(each.ptPrice + each.ytPrice - 1) < 1e-12, 'The pair costs 1 USDC at either quote.');
  // Under the figure: the swaps alone show a loss; with the interest earned, the trade is ahead.
  assert.equal(SPLIT_DEFAULTS.budget, 1000);
  assert.ok(high.ytSale < SPLIT_DEFAULTS.budget);
  assert.equal((high.ytSale + high.ytInterest - SPLIT_DEFAULTS.budget).toFixed(2), '140.75');
  assert.equal(high.ytTotal, high.ytSale + high.ytInterest);
  assert.equal((SPLIT_DEFAULTS.budget - low.ytSale - low.ytInterest).toFixed(2), '413.56');
  assert.equal(lesson.takeaway, 'You paid 1,000 USDC. At the 15% offer you sell for 854.17, so the two swaps alone show a loss. ' +
    'Add the 286.58 USDC of interest you earned while you held the YT and you finish 140.75 USDC ahead. At the 5% offer you would finish 413.56 USDC behind.');
  assert.equal(lesson.applicationContext, 'You sell your YT at the 15% quote. The buyer holds it to day 90, and the deposit earns less interest than they expected.');
  assert.equal(lesson.application.question, 'Whose payout is smaller as a result?');
  assert.equal(high.remainingDays, 45);
  const feedback = lesson.application.feedback;
  assert.match(feedback.buyer, /^The buyer paid 854\.17 USDC for whatever interest the remaining 45 days bring\. The 15% is a yearly return worked out from that day’s price for PT\. It is not a rate the deposit owes anyone\./);
  // The 15% is a return worked out from a price. No sentence calls it a price.
  for (const copy of [lesson.finding, lesson.takeaway, ...Object.values(feedback)]) assert.doesNotMatch(copy, /15% (implied APY )?is (the|a) price/, copy);
  // Keeping accrued interest is a rule of this example, and the text says so each time.
  for (const copy of [lesson.finding, feedback.buyer, feedback.seller]) assert.match(copy, /In this example/, copy);
});
