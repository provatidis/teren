import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { VARIANTS, lessonSetup, runLesson } from '../public/models/lesson-experiments.js';
import { LESSONS } from '../public/learning/liquidity-essentials.js';
import { LENDING_LESSONS } from '../public/learning/lending-essentials.js';
import { MANAGEMENT_LESSONS } from '../public/learning/choosing-ranges.js';
import { LST_DISCOUNT_LESSON } from '../public/learning/lst-discount-lesson.js';
import { lessonApplicationCopy } from '../public/lib/lesson-application-copy.js';
import { lessonWalkthrough } from '../public/lib/lesson-walkthrough.js';
import { predictionFeedback } from '../public/lib/learning-choices.js';
import { managementCase } from '../public/models/range-decisions.js';
import { calculateRange, matchHoldingFees, DEFAULT_RANGE, LIMITS } from '../public/models/cl-range-v2.js';
import { calculateLoop, LOOP_DEFAULTS } from '../public/models/borrowing-loop-v1.js';
import { loopFlowStages } from '../public/lib/loop-flow-stages.js';
import { feeTarget, feeTargetCopy, recordedFeeContext, recordedOutcome } from '../public/lib/fee-context-state.js';
import { validateRecordedCase, recordedPeriod } from '../public/data/position-history.js';
import { validateMatchedComparison } from '../public/data/matched-comparison.js';
import { collectionDayView } from '../public/lib/matched-comparison.js';
import { REPLAY_CASES } from '../public/data/replay-cases.js';
import { counted, usd } from '../public/lib/format.js';

const source = path => readFile(new URL('../public/' + path, import.meta.url), 'utf8');

test('a rise that made more than the claim gained is not said to have done “most” of the gain', () => {
  let rises = 0;
  for (let variant = 0; variant < VARIANTS; variant++) {
    const outcome = { ...runLesson('loss-vs-profit', lessonSetup('loss-vs-profit', variant), variant), variant };
    const { application, feedbackByChoice } = lessonApplicationCopy('loss-vs-profit', outcome), r = application.result, start = application.setup.investment;
    if (r.lpBeforeFees <= start) { assert.match(feedbackByChoice.price, /^ETH’s fall did most of it/); continue; }
    rises++;
    assert.ok(r.holdValue - start > r.lpBeforeFees - start);
    assert.equal(feedbackByChoice.price, 'ETH’s rise alone would have made you ' + usd(r.holdValue - start)
      + '. Traders bought ETH from the pool as the price rose, leaving your claim ' + usd(r.breakEvenFees) + ' short of holding.');
  }
  assert.ok(rises > 0);
});

test('the wider claim’s note names a price where only the wider range is active', () => {
  const { narrow, wide } = managementCase('range-width').start;
  const note = MANAGEMENT_LESSONS.find(item => item.id === 'range-width').prediction.notes.wide;
  assert.equal(note, '“The wider claim earns more” would be true for a swap at $2,200. That price is outside the narrow range and inside the wider one.');
  const price = Number(/\$([\d,]+)/.exec(note)[1].replace(',', ''));
  const at = claim => calculateRange({ ...DEFAULT_RANGE, lowerPrice: claim.lowerPrice, upperPrice: claim.upperPrice, futurePrice: price }).state;
  assert.deepEqual([at(narrow), at(wide)], ['above', 'inside']);
});

test('fees set to match holding cover the target, whatever rounding the APR leaves', () => {
  let leftovers = 0;
  for (const feeDays of [1, 7, 30, 90]) for (let futurePrice = 1000; futurePrice <= 3500; futurePrice += 50) {
    const input = { ...DEFAULT_RANGE, feeMode: 'apr', feeDays, futurePrice };
    // The lab turns the button off above its APR limit.
    if (calculateRange(input).breakEvenAPR > LIMITS.feeAPR.max) continue;
    const result = calculateRange(matchHoldingFees(input));
    if (result.breakEvenFees > result.feeIncome) leftovers++;
    assert.ok(Math.abs(result.difference) < .005);
    assert.equal(feeTarget(result).remaining, 0, feeDays + ' days at ' + futurePrice);
  }
  assert.ok(leftovers > 0, 'Some of these leave a rounding residue.');
  const base = { investment: 5000, breakEvenFees: 100 };
  // The labs call a gap under half a cent a match, so this says the same.
  assert.equal(feeTarget({ ...base, fees: 99.9951 }).remaining, 0);
  assert.equal(usd(feeTarget({ ...base, fees: 99.9949 }).remaining), '$0.01');
});

test('a gap under half a cent is called small, never zero, and an unmoved price says once that no fees are needed', () => {
  const at = (futurePrice, fees = 0) => { const r = calculateRange({ ...DEFAULT_RANGE, futurePrice, fees }); return feeTargetCopy(feeTarget(r), r.costs); };
  const small = at(2001);
  assert.deepEqual(small, { headline: 'Less than $0.01 needed', target: 'Less than $0.01 in fees would match holding. The two are already within half a cent.', daily: '',
    assumption: 'Assumed fees: $0.00.', moreTime: false, own: 'Each recorded position had its own gap to cover. The one above belongs to this example.' });
  // With fees the two are not within half a cent: this claim is $50 ahead.
  const paid = at(2001, 50);
  assert.equal(paid.target, 'Less than $0.01 in fees would match holding.');
  assert.equal(paid.assumption, 'Assumed fees: $50.00. They cover the gap.');
  assert.deepEqual([paid.headline, paid.daily, paid.moreTime], [small.headline, '', false]);
  // An unmoved price has no gap at all, and time cannot lower a hurdle that is not there.
  const none = at(2000);
  assert.deepEqual([none.headline, none.daily, none.assumption, none.moreTime], ['0.00% of starting capital needed', '', 'Assumed fees: $0.00.', false]);
  assert.match(none.target, /^At these endpoint prices, the model needs no fees to match holding/);
  // From half a cent up, the panel reads as before.
  const usual = at(2100, 10);
  assert.match(usual.headline, /^0\.62% of starting capital needed$/);
  assert.equal(usual.moreTime, true);
  assert.match(usual.daily, /^Over 30 days, that requires an average of \$1\.04 per day\.$/);
  assert.equal(usual.assumption, 'Assumed fees: $10.00. Gap still to cover: $21.16.');
  assert.match(usual.own, /The 0\.62% above belongs to this example\.$/);
  // No price prints a target of $0.00 beside a real gap.
  for (let price = 1900; price <= 2100; price += .5) assert.ok(!at(price).target.startsWith('$0.00'), String(price));
});

test('each recorded position says how it ended against holding its own tokens', async () => {
  const outcomes = [];
  for (const record of REPLAY_CASES) {
    const context = recordedFeeContext(recordedPeriod(validateRecordedCase(JSON.parse(await source('examples/' + record.file)))));
    outcomes.push(recordedOutcome(context));
  }
  assert.deepEqual(outcomes, ['After fees, $2.27 ahead of holding, before costs.', 'After fees, $0.17 ahead of holding, before costs.',
    'No fees, and level with holding. It held only ETH all week.']);
  assert.equal(recordedOutcome({ fees: 3, gap: -10.65 }), 'After fees, $10.65 behind holding, before costs.');
  assert.equal(recordedOutcome({ fees: 3, gap: .001 }), 'After fees, level with holding, before costs.');
});

test('the week the fee panel links to supports what the panel says about it', async () => {
  const { records } = validateMatchedComparison(JSON.parse(await source('examples/uniswap-v3-matched-week.json')));
  const ends = records.map(({ record }) => collectionDayView(record, 7));
  for (const end of ends) {
    assert.ok(end.gapUSD - end.feesUSD < -.005, 'Without its fees each position is behind holding.');
    assert.ok(end.lpChangeUSD < -.005, 'Each lost value in dollars.');
  }
  assert.deepEqual(ends.map(end => end.gapUSD > 0), [false, true]);
  assert.ok((await source('lib/fee-context.js')).includes("'Over the same week, fees covered the gap for one position and fell short for the other. Both lost value in dollars.'"));
});

test('one is singular in days and rounds', () => {
  assert.deepEqual([counted('0', 'day'), counted('1', 'day'), counted('2', 'round'), counted('0.5', 'day')], ['0 days', '1 day', '2 rounds', '0.5 days']);
  const intro = rounds => loopFlowStages(calculateLoop({ ...LOOP_DEFAULTS, rounds }), 'unwind', { allowIncomplete: true }).intro;
  assert.match(intro(1), /^Start after 1 round\. /);
  assert.match(intro(3), /^Start after 3 rounds\. /);
});

test('a prediction that differs says what happened, and never quotes the choice back', () => {
  const lesson = LST_DISCOUNT_LESSON;
  for (const choice of ['both', 'health-only']) {
    assert.equal(predictionFeedback(lesson.predictions, choice, 'sale-only', lesson.finding), 'The result differs from your prediction. ' + lesson.finding);
  }
});

test('the second lender’s replies say “price”, and name the level where a loan can be liquidated', () => {
  const { applicationFeedback, applicationFeedbackByChoice: reply } = LST_DISCOUNT_LESSON;
  const shared = 'The second lender uses the market price. The discount takes your health factor from 1.10 to 0.99. Below 1, the loan can be liquidated.';
  assert.equal(applicationFeedback, shared);
  assert.equal(reply.boundary, shared + ' Buyers still offer the same 4.5 WETH for the four wstETH.');
  assert.equal(reply.offer, 'Buyers offer 1.125 WETH per wstETH whichever lender holds it: 4.5 WETH for the four. What differs is the lender’s price. ' + shared);
  assert.equal(reply.nothing, 'The wstETH and the debt are the same. The lender’s price is not. ' + shared);
});

test('the challenge has no worked example of another case', async () => {
  assert.deepEqual(lessonWalkthrough('final-challenge', runLesson('final-challenge', lessonSetup('final-challenge'))), []);
  const page = await source('learn.html');
  assert.doesNotMatch(page, /See a worked example|explain the question/);
  assert.match(page, /These steps work through the first question\. Displayed numbers are rounded\./);
});

test('a lesson is called by its list name on its own page', async () => {
  assert.match(await source('ui/learning.js'), /\$\('learn-concept'\)\.textContent = lesson\.short;/);
  for (const lesson of LESSONS) assert.equal(lesson.concept, undefined, lesson.id);
});

test('lending copy leaves out how the site is wired and says each assumption once', async () => {
  const scenes = (await Promise.all(['lib/lending-flow-stages.js', 'lib/loan-condition-scene.js', 'lib/loan-response-scene.js', 'lib/loop-stress-scene.js', 'ui/lending-learning.js', 'learning/lending-essentials.js'].map(source))).join('\n');
  assert.doesNotMatch(scenes, /question and lab link|Exploring (another|elapsed)|teaching assumption/);
  const setups = await source('lib/lesson-setup.js');
  assert.equal(setups.match(/teaching assumption/g).length, 2, 'Lessons 1 and 3 say it where the rate first appears.');
  const interest = LENDING_LESSONS.find(item => item.id === 'conditions');
  assert.equal(interest.accomplishment, 'You saw how debt can grow while the health factor improves.');
  for (const reply of Object.values(interest.applicationFeedbackByChoice)) assert.doesNotMatch(reply, /(?<!the |The )health factor/, reply);
});

// Your claim is the tokens, your position is the result, your range is two prices, and LP is somebody else or a token.
test('no result is called LP or IL where a reader meets it', async () => {
  const modules = ['ui/full-range.js', 'ui/range.js', 'ui/saved-experiments.js', 'ui/position-period.js', 'ui/matched-comparison.js', 'lib/lp-economics.js', 'lib/lab-feedback.js',
    'lib/fee-context.js', 'lib/fee-context-state.js', 'lib/range-presentation.js', 'lib/result-card.js', 'lib/range-card.js', 'lib/saved-experiments.js'];
  for (const path of modules) {
    const copy = (await source(path)).replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(copy, /\b(LPs?|IL)\b/, path);
  }
  const page = await source('liquidity.html');
  const section = (id, end) => page.slice(page.indexOf('<section id="' + id + '"'), page.indexOf(end, page.indexOf('<section id="' + id + '"')));
  for (const [id, end] of [['lp-lab', '<summary>How this model works'], ['range-lab', '<summary>How this range model works']]) {
    const lab = section(id, end);
    assert.ok(lab.length > 5000, id);
    assert.doesNotMatch(lab, /\b(LPs?|IL)\b/, id);
  }
});

test('the labs keep the names lesson 4 gives the two sides, and say what a position adds', async () => {
  const page = await source('liquidity.html'), figure = await source('lib/benchmark-figure.js');
  assert.match(figure, /'Holding', ' in your wallet'\], \['claim', 'Your claim', ' in the pool'/);
  assert.match(page, /<h3>Holding in your wallet<\/h3>/);
  assert.match(page, /<h3>Your claim in the pool<\/h3>/);
  assert.ok(page.includes('Your claim is the ETH and USDC you could withdraw. Your position is that claim plus fees, minus costs. Compare it with holding the same starting tokens.'));
  // Each lab says it for itself, right above the lines that add claim, fees and costs up.
  for (const lab of ['scenario', 'cl']) assert.match(page, new RegExp(`<p id="${lab}-meaning" class="body-copy">Your claim is the ETH and USDC you could withdraw\\. Your position is that claim plus fees, minus costs\\.[^<]*</p>\\s*<div id="${lab}-economics"`));
  // Lesson 5 counts fees inside the claim, as a v2 pool does. The labs keep them apart, so both say so beside the fee
  // inputs. In a range pool they are apart; in the full-range lab they would not be, so it says that too.
  const feeHelp = id => new RegExp(`<p id="${id}"[^>]*>([^<]*)<`).exec(page)[1];
  assert.equal(feeHelp('scenario-fee-help'), 'Total fees you assume, after any protocol share. The lab counts them as cash beside your claim. In a real v2 pool they would be part of it.');
  assert.equal(feeHelp('cl-fee-help'), 'Total fees you assume for each position, after any protocol share. The lab counts them as cash, apart from your claim.');
  assert.ok((await source('lib/lp-economics.js')).includes("['Your claim before fees', '+ Assumed fees', '− Costs', 'Your position after fees & costs', 'Holding']"));
});

test('Follow the fees says who the other LPs are', async () => {
  const help = /<p id="fee-flow-competition-help"[^>]*>([^<]*)</.exec(await source('liquidity.html'))[1];
  assert.equal(help, 'Other LPs (liquidity providers) share this pool with you. Their capital is valued at the shared starting ETH price. Each range is a separate alternative against those same LPs.');
});
