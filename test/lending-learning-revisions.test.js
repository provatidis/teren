import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLendingProgress, readLendingProgress, saveLendingProgress } from '../public/data/lending-state.js';
import { LOOP_LEARNING_KEY, readLoopProgress, saveLoopProgress } from '../public/data/loop-state.js';
import { lendingCase, maximumBorrowingCase, checkLendingUnderstanding, SUPPLY_PRICE_FALL, MAXIMUM_PRICE_FALL, RESPONSE_PRICE_FALL } from '../public/models/lending-lessons.js';
import { checkLoopUnderstanding, loopCase } from '../public/models/loop-lessons.js';
import { LENDING_LESSONS } from '../public/learning/lending-essentials.js';
import { LOOP_LESSONS } from '../public/learning/borrowing-loops.js';
import { LOAN_DEFAULTS, calculateLoan } from '../public/models/collateral-loan-v1.js';
import { liquidateBalances } from '../public/models/single-liquidation-v1.js';
import { readLoanHash } from '../public/lib/lending-links.js';

const memory = () => {
  const entries = new Map();
  return { getItem: key => entries.get(key) ?? null, setItem: (key, value) => entries.set(key, value) };
};

test('revised loan questions clear obsolete answers and retain compatible answers and completion', () => {
  const legacy = {
    version: 1, currentLesson: 'respond', completed: ['supply', 'respond'],
    drafts: {
      respond: { prediction: 'repay', reason: 'debt', application: 'none', revealed: true, seed: 7 },
      supply: { prediction: 'earn', reason: 'separate', application: 'enable', revealed: true, seed: 3 },
    },
  };
  const before = structuredClone(legacy);
  const parsed = parseLendingProgress(legacy);
  assert.deepEqual(legacy, before);
  assert.deepEqual(parsed.completed, legacy.completed);
  assert.equal(parsed.currentLesson, 'respond');
  // The supply lesson asks a new first question: its old prediction goes too.
  // No lesson asks why any more, so a saved reason is not kept.
  assert.deepEqual(parsed.drafts.supply, {
    prediction: '', application: '', revealed: true, seed: 3, questionRevisions: { prediction: 1, application: 2 },
  });
  assert.deepEqual(parsed.drafts.respond, {
    prediction: 'repay', application: '', revealed: true, seed: 7,
    questionRevisions: { application: 2 },
  });
  assert.equal(checkLendingUnderstanding('respond', 'none').passed, false);
  const storage = memory();
  parsed.drafts.respond.application = 'added-eth';
  assert.equal(saveLendingProgress(parsed, 'supply', () => storage), true);
  assert.deepEqual(readLendingProgress(() => storage).progress, parsed);
  assert.equal(checkLendingUnderstanding('respond', 'added-eth').passed, true);
  parsed.drafts.respond.questionRevisions.application = 3;
  assert.equal(parseLendingProgress(parsed).drafts.respond.application, '', 'An unknown revision cannot grade a current question.');
});

test('the one-question lessons retire answers to the questions they replaced and keep every finished lesson', () => {
  // Saved by 1.72.6: each answer below was right for the question it answered then.
  const saved = {
    version: 1, currentLesson: 'borrow', completed: ['supply', 'borrow', 'conditions', 'respond'],
    drafts: {
      supply: { prediction: 'earn', reason: 'separate', application: 'withdraw', revealed: true, seed: 19, questionRevisions: { application: 1 } },
      borrow: { prediction: 'same', reason: 'liability', application: 'opening-limit', revealed: true, seed: 4, questionRevisions: { application: 2 } },
      conditions: { prediction: 'lower', reason: 'interest', application: 'backing-faster', revealed: true, seed: 12 },
      respond: { prediction: 'repay', reason: 'tradeoff', application: 'remaining-backing', revealed: true, seed: 9, questionRevisions: { reason: 1, application: 1 } },
    },
  };
  const before = structuredClone(saved), parsed = parseLendingProgress(saved);
  assert.deepEqual(saved, before);
  assert.equal(parsed.currentLesson, 'borrow');
  assert.deepEqual(parsed.completed, saved.completed, 'Completion belongs to the learner.');
  assert.deepEqual([parsed.drafts.supply.prediction, parsed.drafts.supply.application], ['', '']);
  // The same first questions, reworded: their saved predictions still stand.
  assert.deepEqual([parsed.drafts.borrow.prediction, parsed.drafts.borrow.application], ['same', '']);
  assert.deepEqual([parsed.drafts.respond.prediction, parsed.drafts.respond.application], ['repay', '']);
  // Lesson 3 keeps its question after the figure, so its answer stays. Its saved reason does not: no lesson asks why.
  assert.deepEqual(parsed.drafts.conditions, { prediction: 'lower', application: 'backing-faster', revealed: true, seed: 12 });
  for (const id of ['supply', 'borrow', 'conditions', 'respond']) {
    const draft = parsed.drafts[id];
    assert.equal(draft.revealed, true);
    assert.equal(draft.seed, saved.drafts[id].seed);
  }
  // No retired answer is an answer to a current question.
  for (const [id, retired] of [['supply', ['withdraw', 'disable', 'repay-capacity', 'enable']], ['borrow', ['opening-limit', 'price-buffer', 'full-value', 'boundary', 'borrowing-blocked']],
    ['respond', ['remaining-backing', 'restored-collateral', 'unchanged-balances', 'none']]]) {
    const lesson = LENDING_LESSONS.find(item => item.id === id);
    for (const answer of retired) {
      assert.equal(lesson.applications.some(([value]) => value === answer), false);
      assert.equal(checkLendingUnderstanding(id, answer).passed, false);
    }
  }
  assert.equal(checkLendingUnderstanding('supply', '').passed, false);
  parsed.drafts.supply.prediction = 'more'; parsed.drafts.supply.application = 'keep';
  parsed.drafts.borrow.application = 'liquidatable'; parsed.drafts.respond.application = 'added-eth';
  const storage = memory();
  assert.equal(saveLendingProgress(parsed, 'supply', () => storage), true);
  assert.deepEqual(readLendingProgress(() => storage).progress, parsed);
  assert.deepEqual(parseLendingProgress(parsed), parsed);
});

test('a loan can exceed its borrowing limit before it becomes eligible for liquidation', () => {
  const loan = calculateLoan({ ...LOAN_DEFAULTS, future: 1300, days: 0 });
  assert.ok(loan.end.debt / loan.end.collateralValue > LOAN_DEFAULTS.maxLTV / 100);
  assert.ok(loan.end.healthFactor > 1);
  assert.equal(loan.end.debt, LOAN_DEFAULTS.borrow);
  // The general case is optional reading. On the card it sat above a question whose own loan can be liquidated.
  const borrow = LENDING_LESSONS.find(lesson => lesson.id === 'borrow');
  assert.match(borrow.deeper[0], /not current Aave market parameters\. A price fall can take the debt past the borrowing limit without yet making the loan eligible for liquidation\.$/);
  assert.equal(borrow.explanation, 'The liquidation rule counts 80% of your ETH’s value against what you owe. In a liquidation, someone else repays some or all of your debt and takes ETH of yours worth that much, plus a bonus. That ETH does not come back if the price recovers.');
});

test('the maximum-borrowing question takes its figures from the model and leaves the observed loan unchanged', () => {
  const example = lendingCase('borrow'), before = structuredClone(example);
  const { input, result, priceFallPercent, countedBacking } = example.application;
  assert.equal(example.input.borrow, 5000);
  assert.equal(example.result.start.healthFactor, 1.6);
  assert.equal(input.borrow, 7500);
  assert.equal(input.future, 2000 * (1 - MAXIMUM_PRICE_FALL));
  assert.equal(input.days, 0);
  // Worth more than the debt, and still below the liquidation rule's count.
  assert.equal(result.end.collateralValue, 9000);
  assert.equal(result.end.debt, 7500);
  assert.equal(countedBacking, 7200);
  assert.ok(result.end.collateralValue > result.end.debt && countedBacking < result.end.debt);
  assert.equal(result.end.status, 'eligible');
  assert.equal(result.end.boundaryPrice, 1875);
  assert.equal(priceFallPercent, 6.25);
  const atBoundary = calculateLoan({ ...input, future: result.end.boundaryPrice });
  assert.equal(atBoundary.end.healthFactor, 1);
  assert.equal(atBoundary.end.status, 'boundary');
  const lesson = LENDING_LESSONS.find(item => item.id === 'borrow');
  // The panel holds the answer: it is the answer's evidence, not the question's.
  assert.equal(lesson.applicationEvidence, undefined);
  const { explore, ...evidence } = lesson.answerEvidence(example);
  assert.deepEqual(evidence, {
    title: 'How much room did the maximum leave?',
    rows: [['You owe', '7,500 USDC'], ['ETH value after the fall', '$9,000'], ['Counted as backing (80%)', '$7,200'],
      ['Fall that reaches the boundary', '6.25%']],
    // The picture carries the question's own price beside the boundary it has passed.
    priceMargin: { startPrice: 2000, boundaryPrice: 1875, laterPrice: 1800, laterLabel: 'Price after the fall', label: 'ETH price and liquidation boundary' },
    note: 'No interest accrues here. USDC stays at $1, and the collateral rules stay unchanged.',
  });
  assert.equal(explore.text, 'Try a lower loan amount in the lab ↗');
  const link = new URL(explore.href, 'https://teren.sh/lending.html');
  assert.equal(link.pathname, '/lending.html');
  assert.equal(link.searchParams.get('from'), 'lesson');
  assert.deepEqual(readLoanHash(link.hash).input, input);
  // Every figure the question and its feedback state comes from this case.
  assert.match(lesson.applicationContext, /7,500 USDC against your 5 ETH\. ETH then falls 10%\. Your ETH is worth \$9,000 and you owe \$7,500\./);
  for (const copy of [lesson.applicationFeedbackByChoice.liquidatable, lesson.applicationFeedbackByChoice.solvent]) assert.match(copy, /80% of the ETH’s value: \$7,200 of the \$9,000/);
  for (const copy of [lesson.applicationFeedbackByChoice.liquidatable, lesson.applicationFeedbackByChoice.cushion]) assert.match(copy, /a fall of 6\.25%, to \$1,875/);
  assert.match(lesson.applicationFeedbackByChoice.cushion, /At \$1,800 the loan can be liquidated/);
  for (const copy of [lesson.applicationContext, ...Object.values(lesson.applicationFeedbackByChoice), ...lesson.applications.map(([, text]) => text)]) {
    assert.doesNotMatch(copy, /liquidation starts|is liquidated|will be liquidated/i, 'Below the boundary a loan can be liquidated; nothing says it is.');
  }
  assert.equal(checkLendingUnderstanding('borrow', 'liquidatable').passed, true);
  assert.deepEqual(example, before);
});

test('maximum-borrowing headroom follows different collateral rules and prices', () => {
  const original = { ...LOAN_DEFAULTS, collateral: 4, start: 2500, future: 1800, maxLTV: 60, threshold: 75, days: 365 };
  const before = structuredClone(original), application = maximumBorrowingCase(original);
  assert.equal(application.input.borrow, 6000);
  assert.equal(application.input.future, 2250);
  assert.equal(application.input.days, 0);
  assert.equal(application.result.end.boundaryPrice, 2000);
  assert.ok(Math.abs(application.priceFallPercent - 20) < 1e-12);
  // A 20% cushion outlasts the question's 10% fall under these rules.
  assert.equal(application.result.end.status, 'above');
  assert.equal(application.countedBacking, 4 * 2250 * .75);
  assert.deepEqual(original, before);
});

test('collateral with no debt keeps every token through a fall and loses only dollar value', () => {
  const example = lendingCase('supply'), before = structuredClone(example);
  const { input, result, valueBefore } = example.application;
  assert.equal(example.input.collateralEnabled, false, 'The observed year keeps collateral off.');
  assert.equal(example.result.end.collateralTokens, 5.1);
  assert.equal(input.collateralEnabled, true);
  assert.equal(input.borrow, 0);
  assert.equal(input.future, 2000 * (1 - SUPPLY_PRICE_FALL));
  assert.equal(result.end.collateralTokens, 5.1);
  assert.equal(result.end.debt, 0);
  assert.equal(result.end.status, 'no-debt');
  assert.equal(result.end.healthFactor, null);
  assert.equal(valueBefore, 10200);
  assert.equal(result.end.collateralValue, 5100);
  const lesson = LENDING_LESSONS.find(item => item.id === 'supply');
  assert.match(lesson.finding, /5\.1 ETH after a year at 2%/);
  assert.match(lesson.applicationContext, /you have 5\.1 ETH supplied\. You turn collateral on and borrow nothing\. ETH’s price then falls by half/);
  assert.match(lesson.applicationFeedbackByChoice.keep, /all 5\.1 ETH stays yours.*\$5,100 after the fall/);
  assert.match(lesson.applicationFeedbackByChoice.protected, /\$5,100, down from \$10,200/);
  // The lines read before the question leave its answer to the reader.
  for (const copy of [lesson.intro, lesson.takeaway, lesson.explanation].filter(Boolean)) assert.doesNotMatch(copy, /liquidat/i);
  assert.equal(checkLendingUnderstanding('supply', 'keep').passed, true);
  assert.deepEqual(example, before);
});

test('a further fall takes more dollars from the loan that added ETH than from the repaid one', () => {
  const example = lendingCase('respond'), before = structuredClone(example);
  const { repay, add, repayLoss, addLoss } = example.application;
  assert.equal(example.input.future, 1500);
  assert.equal(example.result.end.healthFactor, 1.2);
  assert.deepEqual([repay.collateralTokens, repay.debt, repay.healthFactor], [5, 4000, 1.5]);
  assert.ok(Math.abs(add.collateralTokens - (5 + 1000 / 1500)) < 1e-12);
  assert.deepEqual([add.debt, Number(add.healthFactor.toFixed(2))], [5000, 1.36]);
  assert.ok(Math.abs(repayLoss - 750) < 1e-9 && Math.abs(addLoss - 850) < 1e-9);
  // The same share of the price, counted on each loan's own ETH.
  assert.ok(Math.abs(repayLoss - repay.collateralTokens * 1500 * RESPONSE_PRICE_FALL) < 1e-9);
  assert.ok(Math.abs(addLoss - add.collateralTokens * 1500 * RESPONSE_PRICE_FALL) < 1e-9);
  const lesson = LENDING_LESSONS.find(item => item.id === 'respond');
  assert.match(lesson.question, /fallen to \$1,500 and your health factor is 1\.20\. You have \$1,000 to put in/);
  assert.match(lesson.finding, /from 1\.20 to 1\.50; adding \$1,000 of ETH takes it to 1\.36/);
  assert.match(lesson.predictionNotes.add, /Only \$800 of the new ETH counts/);
  assert.equal(1000 * example.input.threshold / 100, 800);
  assert.match(lesson.applicationContext, /Repaying leaves 5 ETH backing 4,000 USDC of debt\. Adding ETH leaves 5\.67 ETH backing 5,000 USDC\. ETH now falls another 10%/);
  for (const copy of Object.values(lesson.applicationFeedbackByChoice)) assert.match(copy, /\$850/), assert.match(copy, /\$750/);
  // The explanation read before the question leaves exposure to the reader.
  for (const copy of [lesson.intro, lesson.takeaway, lesson.explanation].filter(Boolean)) assert.doesNotMatch(copy, /expos/i);
  // The link opens the lesson's own choice, at the lesson's price, and follows the answer.
  const evidence = lesson.answerEvidence(example);
  assert.equal(evidence.explore.text, 'Make each choice at $1,500, then let ETH fall again ↗');
  assert.deepEqual(readLoanHash(new URL(evidence.explore.href, 'https://teren.sh/lending.html').hash).input, example.input);
  assert.match(evidence.note, /then lets ETH move again/);
  // One caution on the card. The recovery after a partial liquidation is optional reading, with the paragraph on liquidation.
  assert.equal(lesson.pitfall, 'If the loan can already be liquidated, someone may repay some of your debt and take ETH from you, plus a bonus, before your response goes through.');
  assert.match(lesson.deeper[2], /reduces net assets\. After a partial liquidation, a price recovery raises the value of the ETH you still hold\. It does not return the ETH already taken\. Experiment shows/);
  assert.equal(checkLendingUnderstanding('respond', 'added-eth').passed, true);
  assert.deepEqual(example, before);
});

test('a recovery after a completed hypothetical liquidation does not restore the original token balances', () => {
  const falling = calculateLoan({ ...LOAN_DEFAULTS, future: 1200, days: 0 });
  assert.equal(falling.end.status, 'eligible');
  const liquidation = liquidateBalances(falling.end, 1200, LOAN_DEFAULTS.threshold, LOAN_DEFAULTS.borrow);
  assert.equal(liquidation.status, 'executed');
  assert.ok(liquidation.remainingTokens < LOAN_DEFAULTS.collateral);
  assert.ok(liquidation.remainingDebt < LOAN_DEFAULTS.borrow);
  const atRecovery = liquidation.remainingTokens * 2000 * LOAN_DEFAULTS.threshold / 100 / liquidation.remainingDebt;
  assert.ok(atRecovery > 1);
  assert.ok(atRecovery > liquidation.remainingHealth);
});

test('each lending application responds to the selected misconception with its own explanation', () => {
  for (const lesson of [...LENDING_LESSONS, ...LOOP_LESSONS]) {
    assert.ok(lesson.applicationLabel);
    assert.doesNotMatch(lesson.applicationLabel, /APPLY|CHANGE THE SITUATION/);
    for (const [id] of lesson.applications) assert.ok(lesson.applicationFeedbackByChoice[id]);
    assert.equal(new Set(Object.values(lesson.applicationFeedbackByChoice)).size, lesson.applications.length);
  }
});

test('the one-question loop lessons retire answers to the questions they replaced and keep every finished lesson', () => {
  // Saved by 1.72.8: each answer below was right for the question it answered then.
  const saved = {
    version: 1, currentLesson: 'unwind', completed: ['build', 'stress', 'unwind'],
    drafts: {
      build: { prediction: 'same', reason: 'buy-eth', application: 'supplied', revealed: true, seed: 2, questionRevisions: { reason: 1 } },
      stress: { prediction: 'loop', reason: 'exposure', application: 'backing-not-profit', revealed: true, seed: 3, questionRevisions: { application: 2 } },
      unwind: { prediction: 'repay', reason: 'backing', application: 'debt-remains', revealed: true, seed: 4, questionRevisions: { prediction: 1, application: 2 } },
    },
  };
  const before = structuredClone(saved), storage = memory();
  storage.setItem(LOOP_LEARNING_KEY, JSON.stringify(saved));
  const parsed = readLoopProgress(() => storage).progress;
  assert.deepEqual(saved, before);
  assert.deepEqual(parsed.completed, saved.completed, 'Completion belongs to the learner.');
  assert.equal(parsed.currentLesson, 'unwind');
  // Lesson 1 asks the same first question, reworded: its prediction stays. Its
  // second question is the old "why" question, now saved under another name.
  // A saved reason is not kept: no lesson asks why.
  const kept = id => ({ prediction: saved.drafts[id].prediction, revealed: true, seed: saved.drafts[id].seed });
  assert.deepEqual(parsed.drafts.build, { ...kept('build'), application: '', questionRevisions: { application: 1 } });
  // Lessons 2 and 3 ask new first questions and new second questions.
  assert.deepEqual(parsed.drafts.stress, { ...kept('stress'), prediction: '', application: '', questionRevisions: { prediction: 1, application: 3 } });
  assert.deepEqual(parsed.drafts.unwind, { ...kept('unwind'), prediction: '', application: '', questionRevisions: { prediction: 2, application: 3 } });
  for (const id of ['build', 'stress', 'unwind']) {
    assert.equal(parsed.drafts[id].revealed, true);
    assert.equal('reason' in parsed.drafts[id], false);
    assert.equal(checkLoopUnderstanding(id, parsed.drafts[id].application).passed, false);
  }
  // No retired answer is an answer to a current question.
  for (const [id, retired] of [['build', ['supplied', 'wallet', 'both']], ['stress', ['backing-not-profit', 'protected-value', 'no-liquidation-loss', 'loop-gain', 'exposure']],
    ['unwind', ['debt-remains', 'same-repayment', 'retained-eth', 'blocked', 'backing']]]) {
    const lesson = LOOP_LESSONS.find(item => item.id === id);
    for (const answer of retired) {
      assert.equal(lesson.applications.some(([value]) => value === answer), false);
      assert.equal(checkLoopUnderstanding(id, answer).passed, false);
    }
  }
  // "repay" answered when the debt first falls. The new first question is another one, under another name.
  assert.equal(LOOP_LESSONS.find(item => item.id === 'unwind').predictions.some(([value]) => value === 'repay'), false);
  parsed.drafts.build.application = 'buy-eth'; parsed.drafts.stress.prediction = 'half'; parsed.drafts.stress.application = 'same';
  parsed.drafts.unwind.prediction = 'repaying'; parsed.drafts.unwind.application = 'smaller';
  for (const id of ['build', 'stress', 'unwind']) assert.equal(checkLoopUnderstanding(id, parsed.drafts[id].application).passed, true);
  assert.equal(saveLoopProgress(parsed, 'build', () => storage), true);
  assert.deepEqual(readLoopProgress(() => storage).progress, parsed);
  parsed.drafts.unwind.questionRevisions.application = 4;
  storage.setItem(LOOP_LEARNING_KEY, JSON.stringify(parsed));
  assert.equal(readLoopProgress(() => storage).progress.drafts.unwind.application, '', 'An unknown revision cannot grade a current question.');
});
