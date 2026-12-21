import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonSetup } from '../public/models/lesson-experiments.js';
import { checkLessonUnderstanding, essentialQuestionRevisions } from '../public/models/lesson-application.js';
import { checkLiquidityChallenge, challengeSetup, matchChallengeHolding } from '../public/models/liquidity-challenge.js';
import { parseProgress } from '../public/data/learning-progress.js';
import { runLesson } from '../public/models/lesson-experiments.js';
import { lessonApplicationCopy } from '../public/lib/lesson-application-copy.js';
import { calculateScenario } from '../public/models/cp50-v1.js';
import { challengeGoals, challengeFeedback } from '../public/lib/challenge-guidance.js';
import { usd } from '../public/lib/format.js';

test('the challenge accepts many loss-making matched cases and requires both comparisons', () => {
  for (let variant = 0; variant < 3; variant++) {
    const input = lessonSetup('final-challenge', variant), before = structuredClone(input);
    for (const fraction of [.5, .63, .75, .9, .99]) {
      const setup = matchChallengeHolding(input, input.initialPrice * fraction);
      const state = checkLiquidityChallenge(input, setup);
      assert.equal(state.passed, true);
      // Independent closed-form holding value; no model-derived expected answer.
      assert.ok(Math.abs(state.result.lpValue - input.investment * (1 + fraction) / 2) < 1e-8);
      assert.equal(checkLessonUnderstanding('final-challenge', input, variant, 'ahead', setup).passed, true);
      assert.equal(checkLessonUnderstanding('final-challenge', input, variant, 'level', setup).passed, false);
    }
    for (const fraction of [1, 1.5, 2]) {
      assert.equal(checkLiquidityChallenge(input, matchChallengeHolding(input, input.initialPrice * fraction)).passed, false);
    }
    assert.equal(checkLiquidityChallenge(input, {price: input.initialPrice * .75, fees: 0}).passed, false);
    const near = matchChallengeHolding(input, input.initialPrice * (1 - 1e-10));
    assert.equal(checkLiquidityChallenge(input, near).passed, false, 'Rounded starting values are not a meaningful dollar-loss example.');
    assert.equal(checkLessonUnderstanding('final-challenge', input, variant, 'ahead').passed, false);
    assert.deepEqual(input, before);
  }
});

test('invalid task inputs cannot count as a constructed example', () => {
  const input = lessonSetup('final-challenge');
  for (const bad of [null, {}, {price:1000,fees:-1}, {price:1000,fees:2501}, {price:999,fees:10}, {price:4001,fees:10}, {price:NaN,fees:0}, {price:1000,fees:Infinity}, {price:'1000',fees:10}]) {
    assert.equal(challengeSetup(input,bad),null);
    assert.equal(checkLiquidityChallenge(input,bad).passed,false);
  }
});

test('question revisions preserve completion and clear only materially changed answers', () => {
  for (const id of ['swap-impact','pool-share','token-balances','loss-vs-profit','fee-break-even','range-boundaries','final-challenge']) {
    for (let variant=0;variant<3;variant++) {
      const inputs=lessonSetup(id,variant), old={version:1,completed:[id],lastLesson:id,drafts:{[id]:{variant,inputs,prediction:'less',reason:'old-reason',application:'old-answer',answer:'123',ran:true}}};
      const clean=parseProgress(old), draft=clean.drafts[id], revision=essentialQuestionRevisions(id,variant);
      assert.deepEqual(clean.completed,[id]); assert.deepEqual(draft.inputs,inputs);
      assert.equal(draft.prediction,revision.prediction===1?'less':''); assert.equal(draft.answer,'123'); assert.equal(draft.ran,true);
      assert.equal('reason' in draft,false);
      assert.equal(draft.application,revision.application===1?'old-answer':'');
      assert.deepEqual(parseProgress(clean),clean);
    }
  }
});

test('checked task state survives reload independently from the worked question', () => {
  const id='final-challenge', inputs=lessonSetup(id), task=matchChallengeHolding(inputs,1500);
  const value={version:1,completed:[id],lastLesson:id,drafts:{[id]:{variant:0,inputs,application:'ahead',applicationRevision:essentialQuestionRevisions(id,0).application,task,taskChecked:true,ran:true}}};
  const clean=parseProgress(value);
  assert.deepEqual(clean.drafts[id].task,task); assert.equal(clean.drafts[id].taskChecked,true);
  assert.equal(clean.drafts[id].inputs.futurePrice,4000); assert.equal(clean.drafts[id].inputs.fees,100);
  assert.deepEqual(parseProgress(clean),clean);
  value.drafts[id].task.price=0;
  const corrupt=parseProgress(value);
  assert.equal(corrupt.drafts[id].task,null); assert.equal(corrupt.drafts[id].taskChecked,false);
  assert.deepEqual(corrupt.completed,[id]);
});

test('corrective feedback names what each wrong answer overlooks', () => {
  const copy = id => lessonApplicationCopy(id, runLesson(id, lessonSetup(id)));
  assert.match(copy('pool-share').feedbackByChoice['follow-pool'], /back their own claim, not yours/);
  // Each wrong answer lets the fees needed and the fees earned stand in for one another.
  assert.match(copy('fee-break-even').feedbackByChoice.rate, /^The 0\.3% is taken from every dollar traded\. Ten times the volume pays ten times the fees/);
  assert.match(copy('fee-break-even').feedbackByChoice.gap, /^The gap comes from where ETH’s price ended[\s\S]*Trading adds fees\. It does not widen the gap\.$/);
  assert.match(copy('fee-break-even').feedback, /^The price move sets the fees your claim needs: \$428\.93 in both pools\. Trading volume sets the fees it earns[\s\S]*yours to choose\. The price move cannot tell you what a pool will pay\.$/);
  assert.match(copy('range-boundaries').feedbackByChoice['same-end'], /a cut of the volume traded on the way, and the up-and-down path had more of it\.$/);
  assert.match(copy('range-boundaries').feedbackByChoice.direct, /^Getting there sooner pays nothing\./);
});

test('the challenge’s question and replies are the agreed text, with the reader’s own amounts while both goals are met', () => {
  const plain = lessonApplicationCopy('final-challenge', runLesson('final-challenge', lessonSetup('final-challenge')));
  assert.equal(plain.question, 'ETH climbs back to its starting price. Your fees stay as they are. Where does your claim finish against holding?');
  assert.deepEqual(plain.choices, [['ahead', 'Ahead, by the fees.'], ['level', 'Level with it.'], ['behind', 'Behind it. The gap to holding stays.']]);
  assert.equal(plain.hint, 'Without any fees, how far behind holding is your claim when ETH is at its starting price?');
  assert.equal(plain.context, '');
  const replies = copy => [copy.feedback, copy.feedbackByChoice.level, copy.feedbackByChoice.behind];
  const general = ['The gap to holding comes from the price, so it closes when ETH is back at its start. Fees that matched holding at a lower price then put your claim ahead.',
    'They are level only while the fees equal the gap. The gap closes when ETH is back at its start, and fees that matched holding at a lower price then put your claim ahead.',
    'The gap doesn’t stay. It comes from the price, and it closes when ETH is back at its start. Fees that matched holding at a lower price then put your claim ahead.'];
  assert.deepEqual(replies(plain), general, 'With no example yet, no reply makes a claim about one.');
  for (let variant = 0; variant < 3; variant++) {
    const outcome = runLesson('final-challenge', lessonSetup('final-challenge', variant), variant), s = outcome.setup;
    const at = task => replies(lessonApplicationCopy('final-challenge', outcome, task));
    const [fees, claim, start] = [['$44.87', '$5,044.87', '$5,000.00'], ['$26.92', '$3,026.92', '$3,000.00'], ['$53.85', '$6,053.85', '$6,000.00']][variant];
    assert.deepEqual(at(matchChallengeHolding(s, s.initialPrice * .75)), [
      'The gap to holding comes from the price, so it closes when ETH is back at its start. The fees stay: your claim is worth ' + claim + ' and holding ' + start + '.',
      'They are level now because ' + fees + ' in fees covers a ' + fees + ' gap. The gap closes when ETH is back at its start, and the fees stay. Your claim is worth ' + claim + ' and holding ' + start + '.',
      'The gap doesn’t stay. It comes from the price, and it closes when ETH is back at its start. Your fees are still there, so your claim is worth ' + claim + ' and holding ' + start + '.',
    ]);
    // Every amount is what the model gives, at every price that can meet both goals.
    for (let percent = 50; percent < 100; percent++) {
      const task = matchChallengeHolding(s, s.initialPrice * percent / 100), model = (price, paid) => calculateScenario({ ...s, futurePrice: price, fees: paid });
      const back = model(s.initialPrice, task.fees), gap = model(task.price, 0).breakEvenFees;
      assert.ok(back.lpValue > back.holdValue);
      const [right, level] = at(task);
      assert.ok(right.endsWith('your claim is worth ' + usd(back.lpValue) + ' and holding ' + usd(back.holdValue) + '.'), right);
      assert.ok(level.startsWith('They are level now because ' + usd(task.fees) + ' in fees covers a ' + usd(gap) + ' gap.'), level);
    }
    // Moved on, not matching, above the start, or a value the task cannot hold: the general replies.
    for (const task of [undefined, null, {}, { price: s.initialPrice, fees: 0 }, { price: s.initialPrice * .75, fees: 0 }, matchChallengeHolding(s, s.initialPrice * 1.5), { price: s.initialPrice * 3, fees: 0 }]) assert.deepEqual(at(task), general);
  }
});

test('the challenge names the condition that failed and the control that changes it', () => {
  // The state an outside review met: holding $25 below the start, $500 in fees keep the claim above it.
  const first = lessonSetup('final-challenge', 0);
  assert.deepEqual(challengeGoals(first, { price: 1980, fees: 500 }), { matches: { met: false, amount: '+$499.94' }, below: { met: false, amount: '+$474.94' } });
  assert.deepEqual(challengeFeedback(first, { price: 1980, fees: 500 }), { state: 'different',
    copy: 'Holding is already $25.00 below your start. Your fees put your claim $474.94 above it. Lower the fees until your claim meets holding.' });
  for (let variant = 0; variant < 3; variant++) {
    const input = lessonSetup('final-challenge', variant), start = input.investment, max = input.investment / 10;
    const at = (price, fees) => calculateScenario({ ...input, futurePrice: price, fees });
    for (const factor of [.5, .63, .75, .9, .99, 1, 1.01, 1.5, 2]) for (const share of [0, .25, .5, .75, 1]) {
      const value = { price: input.initialPrice * factor, fees: max * share }, r = at(value.price, value.fees);
      const check = checkLiquidityChallenge(input, value), goals = challengeGoals(input, value), { state, copy } = challengeFeedback(input, value);
      // A goal's mark and its amount never disagree: "below" is met only when the amount shown is below zero.
      assert.equal(goals.below.met, check.belowStart);
      // The amount is the higher of holding and the claim, against the start.
      assert.equal(goals.below.amount.startsWith('−'), Math.max(r.holdValue, r.lpValue) - start <= -.005);
      if (goals.below.met) assert.match(goals.below.amount, /^−\$/);
      if (!goals.below.met) assert.ok(Math.max(r.holdValue, r.lpValue) >= start - .01);
      assert.equal(state, check.passed ? 'match' : 'different');
      if (check.passed) continue;
      // Each state points at the control that changes it, and only at that one.
      if (r.holdValue >= start - .01) assert.match(copy, /Choose a lower ETH price\.$/);
      else if (r.lpValue >= start - .01) { assert.match(copy, /^Holding is already \$[\d,.]+ below your start\. Your fees put your claim .* Lower the fees until your claim meets holding\.$/); assert.doesNotMatch(copy, /price/); }
      else assert.equal(copy, 'Both are below your start. ' + (r.difference < 0 ? 'Raise' : 'Lower') + ' the fees until your claim meets holding.');
      // Following the advice can solve it: the fee that matches holding is inside the slider's reach.
      if (r.holdValue < start - .01) { const match = matchChallengeHolding(input, value.price); assert.ok(match.fees <= max); assert.equal(checkLiquidityChallenge(input, match).passed, true); }
    }
  }
});
