import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lessonSetup, runLesson } from '../public/models/lesson-experiments.js';
import { matchChallengeHolding } from '../public/models/liquidity-challenge.js';
import { lessonFinding, rangePrediction, priceMovePrediction, untradedMarketQuestion, benchmarkPrediction, feePrediction, tradePrediction, predictionNote } from '../public/lib/lesson-narration.js';
import { lessonApplicationCopy } from '../public/lib/lesson-application-copy.js';
import { parseProgress } from '../public/data/learning-progress.js';
import { rangePositionState } from '../public/lib/liquidity-scene-state.js';
import { managementCase } from '../public/models/range-decisions.js';
import { lendingCase, checkLendingUnderstanding } from '../public/models/lending-lessons.js';
import { loopCase, checkLoopUnderstanding } from '../public/models/loop-lessons.js';
import { calculateLoan } from '../public/models/collateral-loan-v1.js';
import { calculateLoop } from '../public/models/borrowing-loop-v1.js';
import { appliedLesson } from '../public/learning/applied-liquidity.js';
import { periodPointView } from '../public/lib/period-presentation.js';
import { validatePositionPeriod } from '../public/data/position-period.js';
import { depositSceneState } from '../public/lib/foundation-scene-state.js';
import { LESSONS } from '../public/learning/liquidity-essentials.js';
import { fmt, usd } from '../public/lib/format.js';

test('findings track changed price directions and the average price rather than the starting pool price', () => {
  const swap = runLesson('swap-impact', lessonSetup('swap-impact'));
  const finding = lessonFinding('swap-impact', swap);
  // The verdict answers "less, the same, or more" first, in the question's own amounts.
  assert.equal(finding, 'Less. The pool pays 18,132.22 USDC, not 20,000: an average price of $1,813.22 per ETH.');
  // The difference is already in the quote, so it is not called a loss.
  assert.doesNotMatch(finding, /\blos[est]/i);
  for (const variant of [0, 1, 2]) {
    const setup = lessonSetup('swap-impact', variant), { question, choices } = tradePrediction(setup), worth = fmt(setup.amount * setup.initialPrice, 0) + ' USDC';
    assert.equal(question, 'You sell ' + setup.amount + ' ETH. At the starting pool price that is worth ' + worth + '. Will the pool pay you less, the same, or more?');
    assert.deepEqual(choices, [['less', 'Less than ' + worth], ['same', 'Exactly ' + worth], ['more', 'More than ' + worth]]);
    const outcome = runLesson('swap-impact', setup, variant);
    assert.equal(outcome.prediction, 'less'); assert.ok(outcome.out < setup.amount * setup.initialPrice);
  }
  // Lesson 3's verdict answers the question first, then shows the claim before and after.
  for (const [price, text] of [[1000, /^More ETH\. Traders sold ETH to the pool.*from 1\.25 ETH \+ 2,500 USDC to 1\.7678 ETH \+ 1,767\.77 USDC\.$/],
    // With no gap to the market no trade is needed. That is not the same as nobody trading.
    [2000, /^The same ETH\. The pool’s price already matches the market’s, so no trade was needed to bring them together\. Your claim is still 1\.25 ETH \+ 2,500 USDC\.$/],
    [4000, /^Less ETH\. Traders bought ETH from the pool.*from 1\.25 ETH \+ 2,500 USDC to 0\.8839 ETH \+ 3,535\.53 USDC\.$/]]) {
    assert.match(lessonFinding('token-balances', runLesson('token-balances', { futurePrice: price })), text);
  }
  for (const variant of [0, 1, 2]) {
    const setup = lessonSetup('pool-share', variant), frame = depositSceneState(setup, setup.depositEth, variant);
    assert.ok(frame.laterClaim.eth > frame.initialClaim.eth && frame.laterClaim.usdc < frame.initialClaim.usdc);
    assert.ok(Math.abs(frame.laterClaim.eth / frame.traded.eth - frame.fraction) < 1e-12);
  }
});

test('range scenes show token endpoints and the different gaps to each original basket', () => {
  const { narrow, wide } = managementCase('range-width').start;
  const frames = [narrow, wide].map(input => rangePositionState(input, 2090));
  assert.equal(frames[0].status, 'Inside range'); assert.equal(frames[1].status, 'Inside range');
  assert.ok(Math.abs(frames[0].result.breakEvenFees - 50.09763644) < 1e-7);
  assert.ok(Math.abs(frames[1].result.breakEvenFees - 10.33553199) < 1e-7);
  assert.notEqual(frames[0].result.holdValue, frames[1].result.holdValue);
  // A figure that names amounts says them as a reader would.
  assert.deepEqual(frames.map(frame => frame.amounts), ['0.1180 ETH + 4,813.08 USDC', '0.8746 ETH + 3,260.88 USDC']);
  assert.equal(rangePositionState(narrow, 2100).result.pooled.eth, 0);
  assert.equal(rangePositionState(narrow, 2100).amounts, rangePositionState(narrow, 2300).amounts);
  assert.ok(rangePositionState(narrow, 2090).result.pooled.eth > 0);
  assert.equal(rangePositionState(narrow, 1900).result.pooled.usdc, 0);
});

test('lesson 6 names the move against the range, and its verdict says what the claim holds and where the trading stopped', () => {
  const where = { above: /, above your range\. /, below: /, below your range\. /, 'upper-edge': /, the upper end of your range\. /, 'lower-edge': /, the lower end of your range\. /, inside: /inside your range\. / };
  for (const variant of [0, 1, 2]) {
    for (const width of [.05, .1, .5]) {
      const base = lessonSetup('range-boundaries', variant);
      for (const factor of [.5, .95, 1, 1.05, 2]) {
        const outcome = runLesson('range-boundaries', { ...base, width, futurePrice: base.initialPrice * factor }, variant), { setup, result } = outcome;
        const question = rangePrediction(setup, result), finding = lessonFinding('range-boundaries', outcome);
        assert.match(question, factor > 1 ? /^ETH rises from / : factor < 1 ? /^ETH falls from / : /^ETH stays at /);
        assert.match(question, where[result.state]);
        assert.match(question, /What does your claim hold then\?$/);
        if (result.pooled.eth === 0) {
          assert.ok(finding.startsWith('Only USDC. On the way up, traders bought ETH from your claim and paid in USDC. The last ETH went at ' + usd(result.upperPrice) + ', the upper end of your range. '), finding);
          assert.ok(finding.endsWith(fmt(result.pooled.usdc, 2) + ' USDC.'), finding);
        } else if (result.pooled.usdc === 0) {
          assert.ok(finding.startsWith('Only ETH. On the way down, traders sold ETH to your claim and took USDC. The last USDC went at ' + usd(result.lowerPrice) + ', the lower end of your range. '), finding);
          assert.ok(finding.endsWith(fmt(result.pooled.eth, 4) + ' ETH.'), finding);
        } else {
          // In range means swaps can use the claim, not that any are happening.
          assert.ok(finding.startsWith('ETH and USDC. ' + usd(setup.futurePrice) + ' is inside your range, so swaps at this price can still use your claim.'), finding);
          assert.match(finding, factor > 1 ? /less ETH and more USDC than at the start\.$/ : factor < 1 ? /more ETH and less USDC than at the start\.$/ : /its starting tokens\.$/);
        }
        // Past the range the claim does not trade; at its very end it has only just run out.
        // The sentence is about the claim. Other liquidity may still be trading there.
        assert.equal(/it your claim does not trade, so it stays at/.test(finding), ['above', 'below'].includes(result.state), finding);
        assert.doesNotMatch(finding, /nothing trades/);
      }
    }
  }
  // The three variations end above, below and inside the range, so no answer can be guessed from the last one.
  assert.deepEqual([0, 1, 2].map(variant => runLesson('range-boundaries', lessonSetup('range-boundaries', variant), variant).prediction), ['usdc', 'eth', 'both']);
});

test('lesson 6 uses the names of lessons 3 to 5, and its question cannot be read off the figure', () => {
  const lesson = LESSONS.find(item => item.id === 'range-boundaries');
  assert.equal(lesson.intro, 'Here your liquidity works only inside a price range you choose. See what your claim holds when ETH leaves it.');
  const texts = [lesson.intro, lesson.prediction, lesson.explanation, lesson.completion];
  for (const variant of [0, 1, 2]) {
    const outcome = { ...runLesson('range-boundaries', lessonSetup('range-boundaries', variant), variant), variant }, copy = lessonApplicationCopy('range-boundaries', outcome);
    texts.push(rangePrediction(outcome.setup, outcome.result), lessonFinding('range-boundaries', outcome), copy.context, copy.question, copy.hint, copy.feedback,
      ...copy.choices.map(([, text]) => text), ...Object.values(copy.feedbackByChoice));
    assert.equal(copy.choices[0][0], copy.expected);
    // The same idea in every variation: the end fixes the tokens, not the fees
    // earned on the way. The slider shows end states only, so it cannot answer this.
    assert.equal(copy.application.kind, 'path-fees');
    // It asks about the fees, not about what the end can prove. Three answers, three different positions.
    assert.equal(copy.question, 'Which path earned your claim more in fees?');
    assert.deepEqual(copy.choices, [['path', 'The up-and-down path. More volume went through your range.'], ['direct', 'The one move. It got there sooner.'], ['same-end', 'Neither. The same end tokens mean the same fees.']]);
    // The moves earn more, not the weeks: a claim is paid by the trades that move the price inside its range.
    assert.equal(copy.feedback, 'Fees are a cut of the volume traded, and only volume inside your range pays your claim. Moving the price up and down inside it takes far more volume than one move. The tokens at the end are the same either way. They show what your claim holds, not what it earned.');
    // It credits the volume. Not the time, and not the number of trades: one move split into ten swaps pays the same.
    assert.doesNotMatch(JSON.stringify(copy), /Weeks of trading|longer|more time|record|more trades|fewest|more of them/i);
    const { pooled } = outcome.result;
    const ends = variant === 0 ? fmt(pooled.usdc, 2) + ' USDC' : variant === 1 ? fmt(pooled.eth, 4) + ' ETH' : fmt(pooled.eth, 4) + ' ETH + ' + fmt(pooled.usdc, 2) + ' USDC';
    assert.equal(copy.context, 'ETH can reach ' + usd(outcome.setup.futurePrice) + ' in one move, or after weeks of moving up and down inside your range. Either way your claim ends as ' + ends + '.');
    // The verdict above it names the same end amounts.
    assert.ok(lessonFinding('range-boundaries', outcome).includes(variant === 2 ? ends : ends + '.'), copy.context);
  }
  // A saved setup at the starting price still reads plainly.
  const base = lessonSetup('range-boundaries');
  assert.match(lessonApplicationCopy('range-boundaries', { ...runLesson('range-boundaries', { ...base, futurePrice: base.initialPrice }), variant: 0 }).context, /^ETH can stay at \$2,000\.00, or return to it after weeks/);
  const copy = texts.join(' ');
  assert.doesNotMatch(copy, /position|principal|boundary|bound\b|liquidity stays|LP\b/i);
  assert.match(copy, /your claim/i); assert.match(copy, /your range/);
});

test('new lending and leverage follow-ups follow the existing financial models', () => {
  const original = lendingCase('conditions').input;
  const start = calculateLoan({ ...original, days: 0, supplyAPR: 3, borrowAPR: 2 });
  const changed = calculateLoan({ ...original, days: 365, supplyAPR: 3, borrowAPR: 2 });
  assert.ok(changed.end.healthFactor > start.end.healthFactor);
  assert.equal(checkLendingUnderstanding('conditions', 'backing-faster').passed, true);
  assert.equal(checkLendingUnderstanding('conditions', 'lower').passed, false, 'An old answer cannot grade the new situation.');
  const loop = loopCase('stress');
  assert.ok(loop.result.end.healthFactor > 1);
  assert.ok(loop.result.end.netAssets < loop.result.holdingValue);
  assert.equal(checkLoopUnderstanding('stress', 'same').passed, true);
  for (const old of ['backing-not-profit', 'loop-gain', 'falls']) assert.equal(checkLoopUnderstanding('stress', old).passed, false, 'An old answer cannot grade the new situation.');
});

test('the recorded comparison with holding leaves its record as it was, and names the checks it reads', async () => {
  const raw = JSON.parse(await readFile(new URL('../public/examples/uniswap-v3-position-range-return.json', import.meta.url), 'utf8'));
  const period = validatePositionPeriod(raw), before = JSON.stringify(period);
  const lesson = appliedLesson('period-vs-holding', period);
  const seventh = periodPointView(period, 6), eighth = periodPointView(period, 7), last = periodPointView(period, period.points.length - 1);
  assert.equal(lesson.figure.until, 6); assert.equal(lesson.answer.figure.start, 7);
  assert.match(lesson.prediction.question, /^By the seventh check/); assert.match(lesson.applicationContext, /at the eighth check/);
  assert.ok(seventh.feesUSD > 0 && seventh.gapUSD < 0 && eighth.gapUSD > 0 && last.gapUSD > 0);
  assert.ok(Math.abs(seventh.gapUSD + .5119849579) < 1e-8);
  assert.equal(JSON.stringify(period), before);
});

test('lesson 3 names its price move in the question and checks an idea its scene cannot show', () => {
  const questions = [0, 1, 2].map(variant => priceMovePrediction(lessonSetup('token-balances', variant)));
  assert.deepEqual(questions, [
    'ETH rises from $2,000.00 to $4,000.00, and traders bring the pool’s price up with it. Will your claim hold less, the same, or more ETH?',
    'ETH falls from $1,500.00 to $750.00, and traders bring the pool’s price down with it. Will your claim hold less, the same, or more ETH?',
    'ETH rises from $3,000.00 to $4,500.00, and traders bring the pool’s price up with it. Will your claim hold less, the same, or more ETH?',
  ]);
  // The condition now sits in the question, so the intro does not repeat it.
  assert.equal(LESSONS.find(item => item.id === 'token-balances').intro, 'Watch what a price move does to your claim, the tokens behind your share.');
  assert.match(priceMovePrediction({ initialPrice: 2000, futurePrice: 2000 }), /^ETH stays at \$2,000\.00\./);
  for (const variant of [0, 1, 2]) {
    const copy = untradedMarketQuestion(runLesson('token-balances', lessonSetup('token-balances', variant), variant));
    // The slider always shows a pool that traders have already brought to the
    // market price, so a pool nobody has traded with yet is a new situation.
    assert.match(copy.context, /nobody has traded with the pool yet\.$/);
    assert.equal(copy.question, 'Have your claim’s tokens changed?');
    // The right answer claims only what is true here: deposits and fees change a pool too.
    assert.doesNotMatch(copy.choices[0][1], /Only a trade/);
    // The lesson's one explanation must not hand over the answer word for word.
    const lesson = LESSONS.find(item => item.id === 'token-balances');
    for (const [, answer] of copy.choices) assert.ok(!lesson.explanation.includes(answer.split('. ')[1]), answer);
    const words = copy.choices.map(([, answer]) => answer.split(' ').length);
    assert.ok(Math.max(...words) - Math.min(...words) <= 3, 'answers are of similar length: ' + words);
  }
});

test('lesson 4 asks about holding in the lesson’s own numbers and names the cause in its panel', () => {
  const lesson = LESSONS.find(item => item.id === 'loss-vs-profit');
  for (const variant of [0, 1, 2]) for (const factor of [.5, 1, 1.5, 2]) {
    const base = lessonSetup('loss-vs-profit', variant);
    const outcome = runLesson('loss-vs-profit', { futurePrice: base.initialPrice * factor }, variant), { result, setup } = outcome;
    const { question, choices } = benchmarkPrediction(setup);
    // The question's holding value is the model's own.
    assert.ok(question.includes(usd(result.holdValue)), question);
    assert.match(question, factor > 1 ? /^ETH rises from / : factor < 1 ? /^ETH falls from / : /^ETH stays at /);
    // One order for every less-or-more question in the course.
    assert.deepEqual(choices.map(([id]) => id), ['less', 'same', 'more']);
    assert.match(question, /Will your claim be worth less, the same, or more\?$/);
    assert.deepEqual(choices, lesson.predictions);
    assert.equal(outcome.prediction, factor === 1 ? 'same' : 'less');
    const finding = lessonFinding('loss-vs-profit', outcome);
    if (factor === 1) assert.match(finding, /^The same\. At the starting price your claim and holding are the same tokens/);
    else {
      assert.ok(finding.startsWith('Less. Your claim is worth ' + usd(result.lpBeforeFees) + ', which is ' + usd(result.breakEvenFees) + ' less than holding'), finding);
      assert.match(finding, factor > 1 ? /It is still \$[\d,.]+ more than the \$[\d,.]+ you started with\.$/ : / and \$[\d,.]+ less than the \$[\d,.]+ you started with\.$/);
    }
  }
  // The panel gives the cause for both directions, so it holds wherever the slider is.
  assert.match(lesson.explanation, /never beats holding\. As ETH rises, traders buy ETH from the pool\. As it falls, they sell ETH to it\. Holding makes neither trade/);
  assert.match(lesson.explanation, /never beats holding[\s\S]*impermanent loss[\s\S]*a comparison, not a charge/);
  assert.doesNotMatch(lesson.explanation, /tokens under each bar show why/);
  assert.doesNotMatch(lesson.intro, /fall behind|behind holding|trails/);
});

test('lesson 5 asks where the fees leave the claim, in the lesson’s own numbers, and no answer asks for a sum', () => {
  const lesson = LESSONS.find(item => item.id === 'fee-break-even');
  const where = behind => Math.abs(behind) < .005 ? 'Level with holding' : usd(Math.abs(behind)) + (behind > 0 ? ' behind holding' : ' ahead of holding');
  for (const variant of [0, 1, 2]) {
    const outcome = runLesson('fee-break-even', lessonSetup('fee-break-even', variant), variant), { result, setup } = outcome;
    const { question, choices } = feePrediction(setup, result), gap = result.breakEvenFees, after = gap - setup.fees;
    assert.equal(question, 'ETH is at ' + usd(setup.futurePrice) + '. Before any fees, your claim is ' + usd(gap) + ' behind holding. Then it earns ' + usd(setup.fees) + ' in trading fees. Where does that leave it?');
    // Still behind by the whole gap, behind by less, or ahead: listed from furthest behind to furthest ahead.
    assert.deepEqual(choices, [['unchanged', 'Still ' + usd(gap) + ' behind holding'], ['closer', 'Behind holding, by less'], ['ahead', 'Ahead of holding']]);
    assert.deepEqual(choices.map(([value]) => value), lesson.predictions.map(([value]) => value), 'Saved answers are checked against the lesson’s own values.');
    // The only amounts in the answers are ones the question gave: nothing to subtract.
    for (const [, label] of choices) for (const amount of label.match(/\$[\d,.]+\d/g) || []) assert.ok(question.includes(amount), label);
    assert.equal(outcome.prediction, after > 0 ? 'closer' : 'ahead');
    // The verdict gives the cents the answers left out.
    const finding = lessonFinding('fee-break-even', outcome);
    assert.ok(finding.startsWith(where(after) + '. Traders pay fees into the pool, so your share of them is part of your claim. ' + usd(setup.fees)
      + (after > 0 ? ' covers part of the ' + usd(gap) + ' gap.' : ' covers the ' + usd(gap) + ' gap and leaves ' + usd(-after) + ' over.')), finding);
    assert.match(finding, /Holding is tokens in a wallet: it earns no fees\.$/);
    // Each note names a condition under which that answer would be the right one.
    assert.equal(predictionNote('fee-break-even', outcome, 'unchanged'), '“Still ' + usd(gap) + ' behind” would be true if holding earned the same fees.');
    assert.equal(predictionNote('fee-break-even', outcome, after > 0 ? 'ahead' : 'closer'),
      after > 0 ? '“Ahead of holding” would be true with more than ' + usd(gap) + ' in fees.' : '“Behind holding, by less” would be true with less than ' + usd(gap) + ' in fees.');
    assert.equal(predictionNote('fee-break-even', outcome, outcome.prediction), '');
  }
  // The right answer is not the same one in every variation: fees fall short in some and pass the gap in another.
  const right = [0, 1, 2].map(variant => runLesson('fee-break-even', lessonSetup('fee-break-even', variant), variant).prediction);
  assert.ok(right.includes('closer') && right.includes('ahead'), String(right));
  // Fees that exactly close the gap read as level.
  const base = lessonSetup('fee-break-even'), gap = runLesson('fee-break-even', base).result.breakEvenFees;
  const exact = runLesson('fee-break-even', { ...base, fees: gap });
  assert.deepEqual(feePrediction(exact.setup, exact.result).choices[1], ['closer', 'Level with holding']);
  assert.equal(exact.prediction, 'closer');
  assert.match(lessonFinding('fee-break-even', exact), /^Level with holding\.[\s\S]*covers the \$428\.93 gap exactly\./);
  // A saved setup at the starting price has no gap: any fees are a lead, and the answers stay three different ones.
  const flat = runLesson('fee-break-even', { ...base, futurePrice: base.initialPrice });
  const level = feePrediction(flat.setup, flat.result);
  assert.match(level.question, /Before any fees, your claim is level with holding\. Then it earns \$100\.00 in trading fees\. Where does that leave it\?$/);
  assert.deepEqual(level.choices, [['closer', 'Behind holding'], ['unchanged', 'Still level with holding'], ['ahead', 'Ahead of holding']]);
  assert.equal(flat.prediction, 'ahead');
  assert.match(lessonFinding('fee-break-even', flat), /^\$100\.00 ahead of holding\.[\s\S]*There was no gap to cover, so all \$100\.00 is a lead\./);
  assert.equal(predictionNote('fee-break-even', flat, 'closer'), '“Behind holding” would be true if your claim paid the fees. Traders pay them.');
  // The question is about the claim, not about the drawing of it.
  assert.doesNotMatch(level.question + lesson.prediction, /\bbars?\b/);
  // An older setup saved without fees takes the variation's own amount, so the question has something to ask.
  const restored = parseProgress({ version: 1, completed: [], drafts: { 'fee-break-even': { variant: 1, inputs: { ...lessonSetup('fee-break-even', 1), fees: 0 }, ran: true } } });
  assert.equal(restored.drafts['fee-break-even'].inputs.fees, lessonSetup('fee-break-even', 1).fees);
});

test('lesson 7 is a challenge in the lesson’s names: its first step has one true answer and the verdict says why a fall is needed', async () => {
  const lesson = LESSONS.find(item => item.id === 'final-challenge');
  // "Which would you try first" had no wrong answer, so it could not be marked.
  assert.equal(lesson.prediction, 'Which price move can leave holding worth less than your start?');
  // The right answer is the same in every variation, so it is not listed first.
  assert.deepEqual(lesson.predictions, [['higher-price', 'A rise in ETH'], ['lower-price', 'A fall in ETH'], ['either', 'Either one']]);
  assert.match(lesson.intro, /^Use what you know\. Pick a price and a fee income so that your claim matches holding, and both are worth less than you started with\.$/);
  assert.match(lesson.explanation, /^Matching holding and making money are two different results\./);
  for (const variant of [0, 1, 2]) {
    const outcome = runLesson('final-challenge', lessonSetup('final-challenge', variant), variant);
    assert.equal(outcome.prediction, 'lower-price');
    // Holding is below the start only after a fall, so "a rise" and "either one" are false.
    const { setup } = outcome, holding = price => runLesson('final-challenge', { ...setup, futurePrice: price, fees: 0 }, variant).result.holdValue;
    assert.ok(holding(setup.initialPrice * .5) < setup.investment && holding(setup.initialPrice * 2) > setup.investment);
    assert.equal(lessonFinding('final-challenge', outcome), 'A fall in ETH. Only a lower price takes holding below your ' + usd(outcome.setup.investment)
      + ' start. Fees can then bring your claim level with holding, and both are still worth less than you started with.');
  }
  // One set of names from lessons 3 to 5: your claim, holding, your start.
  const question = lessonApplicationCopy('final-challenge', { ...runLesson('final-challenge', lessonSetup('final-challenge')), variant: 0 });
  // Collecting fees is never introduced in these lessons.
  assert.deepEqual(question.choices.map(([id]) => id), ['ahead', 'level', 'behind']);
  // The page says why matching holding is no gain. What happens when the price returns is left to the reader.
  const scene = await readFile(new URL('../public/lib/liquidity-application-scene.js', import.meta.url), 'utf8');
  for (const said of [lesson.intro, lesson.explanation, lessonFinding('final-challenge', runLesson('final-challenge', lessonSetup('final-challenge'))), scene]) assert.doesNotMatch(said, /climbs back|back at its start|comes from the price|Fees closed the gap/i);
  assert.doesNotMatch(JSON.stringify(question), /collect/i);
  const copy = JSON.stringify([lesson.intro, lesson.prediction, lesson.predictions, lesson.explanation, question])
    + await readFile(new URL('../public/lib/liquidity-application-scene.js', import.meta.url), 'utf8')
    + await readFile(new URL('../public/lib/comparison-lesson-scene.js', import.meta.url), 'utf8')
    + await readFile(new URL('../public/lib/comparison-bars.js', import.meta.url), 'utf8');
  assert.doesNotMatch(copy, /starting capital|starting budget|LP \+ fees|LP \+ assumed|pool position|principal shortfall|hypothetical/i);
  assert.match(copy, /Your claim/);
});

test('lesson 6 asks which path earned more at a price that has not moved, and lesson 7 ends on its own subject', () => {
  const base = lessonSetup('range-boundaries');
  const still = lessonApplicationCopy('range-boundaries', { ...runLesson('range-boundaries', { ...base, futurePrice: base.initialPrice }), variant: 0 });
  assert.match(still.context, /^ETH can stay at \$2,000\.00, or return to it after weeks of moving up and down inside your range\./);
  assert.equal(still.question, 'Which path earned your claim more in fees?');
  // There is no "one move" to a price that stays, so the second answer is the belief that being in range pays.
  assert.deepEqual(still.choices.map(([, label]) => label), ['The up-and-down path. More volume went through your range.', 'The steady price. Staying in range is what pays.', 'Neither. The same end tokens mean the same fees.']);
  assert.match(still.feedbackByChoice.direct, /^A price that stays still has no trading moving it, and only trading pays fees\./);
  assert.match(still.feedback, /takes volume, and a price that stays still takes none\. The tokens at the end are the same either way\./);
  const lesson = LESSONS.find(item => item.id === 'range-boundaries');
  // The page never showed a takeaway line in these lessons, so none is written.
  for (const item of LESSONS) assert.equal(item.takeaway, undefined, item.id);
  const built = runLesson('final-challenge', lessonSetup('final-challenge'));
  const challenge = lessonApplicationCopy('final-challenge', built, matchChallengeHolding(built.setup, built.setup.initialPrice * .75));
  assert.match(challenge.feedback, /^The gap to holding comes from the price, so it closes when ETH is back at its start\./);
});
