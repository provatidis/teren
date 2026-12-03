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
  assert.deepEqual(parsed.drafts.supply, {
    ...legacy.drafts.supply, prediction: '', application: '', questionRevisions: { prediction: 1, application: 2 },
  });
  assert.deepEqual(parsed.drafts.respond, {
    prediction: 'repay', reason: '', application: '', revealed: true, seed: 7,
    questionRevisions: { reason: 1, application: 2 },
  });
  assert.equal(checkLendingUnderstanding('respond', parsed.drafts.respond.reason, 'none').passed, false);
  const storage = memory();
  parsed.drafts.respond.application = 'added-eth';
  assert.equal(saveLendingProgress(parsed, () => storage), true);
  assert.deepEqual(readLendingProgress(() => storage).progress, parsed);
  assert.equal(checkLendingUnderstanding('respond', '', 'added-eth').passed, true);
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
  // Lesson 3 keeps its question after the figure, so its answer stays.
  assert.deepEqual(parsed.drafts.conditions, saved.drafts.conditions);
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
      assert.equal(checkLendingUnderstanding(id, '', answer).passed, false);
    }
  }
  assert.equal(checkLendingUnderstanding('supply', '', '').passed, false);
  parsed.drafts.supply.prediction = 'more'; parsed.drafts.supply.application = 'keep';
  parsed.drafts.borrow.application = 'liquidatable'; parsed.drafts.respond.application = 'added-eth';
  const storage = memory();
  assert.equal(saveLendingProgress(parsed, () => storage), true);
  assert.deepEqual(readLendingProgress(() => storage).progress, parsed);
  assert.deepEqual(parseLendingProgress(parsed), parsed);
});

test('a loan can exceed its borrowing limit before it becomes eligible for liquidation', () => {
  const loan = calculateLoan({ ...LOAN_DEFAULTS, future: 1300, days: 0 });
  assert.ok(loan.end.debt / loan.end.collateralValue > LOAN_DEFAULTS.maxLTV / 100);
  assert.ok(loan.end.healthFactor > 1);
  assert.equal(loan.end.debt, LOAN_DEFAULTS.borrow);
  assert.match(LENDING_LESSONS.find(lesson => lesson.id === 'borrow').explanation, /past the borrowing limit without yet making the loan eligible for liquidation/);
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
  assert.equal(checkLendingUnderstanding('borrow', '', 'liquidatable').passed, true);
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
  for (const copy of [lesson.intro, lesson.takeaway, lesson.explanation]) assert.doesNotMatch(copy, /liquidat/i);
  assert.equal(checkLendingUnderstanding('supply', '', 'keep').passed, true);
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
  for (const copy of [lesson.intro, lesson.takeaway, lesson.explanation]) assert.doesNotMatch(copy, /expos/i);
  // The lab works a response out at the price set, so its link stays at the lesson's price and follows the answer.
  const evidence = lesson.answerEvidence(example);
  assert.equal(evidence.explore.text, 'At $1,500, compare how much ETH each choice leaves exposed ↗');
  assert.deepEqual(readLoanHash(new URL(evidence.explore.href, 'https://teren.sh/lending.html').hash).input, example.input);
  assert.match(evidence.note, /does not run this second fall/);
  assert.match(lesson.pitfall, /After a partial liquidation, a price recovery raises the value of the ETH you still hold\. It does not return the ETH already taken\./);
  assert.equal(checkLendingUnderstanding('respond', '', 'added-eth').passed, true);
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

test('the paused build application derives wallet and collateral evidence from the actual purchase step', () => {
  const lesson = LOOP_LESSONS.find(item => item.id === 'build');
  const example = loopCase('build'), before = structuredClone(example);
  assert.deepEqual(lesson.applicationEvidence(example).rows, [
    ['Supplied as collateral', '5 ETH'], ['In the wallet', '2.5 ETH'], ['Debt still owed', '5,000 USDC'],
  ]);
  assert.deepEqual(example, before);
  const bought = example.result.steps.find(step => step.action === 'swap').position;
  assert.equal(bought.collateralTokens, example.input.collateral);
  assert.equal(bought.walletETH, 2.5);
  assert.equal(bought.cash, 0);
});

test('each lending application responds to the selected misconception with its own explanation', () => {
  for (const lesson of [...LENDING_LESSONS, ...LOOP_LESSONS]) {
    assert.ok(lesson.applicationLabel);
    assert.doesNotMatch(lesson.applicationLabel, /APPLY|CHANGE THE SITUATION/);
    for (const [id] of lesson.applications) assert.ok(lesson.applicationFeedbackByChoice[id]);
    assert.equal(new Set(Object.values(lesson.applicationFeedbackByChoice)).size, lesson.applications.length);
  }
});

test('legacy loop drafts drop retired questions and preserve other answers and every completion', () => {
  const legacy = {
    version: 1, currentLesson: 'unwind', completed: ['build', 'stress', 'unwind'],
    drafts: {
      build: { prediction: 'same', reason: 'debt', application: 'supplied', revealed: true, seed: 2 },
      stress: { prediction: 'loop', reason: 'exposure', application: 'loop-gain', revealed: true, seed: 3 },
      unwind: { prediction: 'stages', reason: 'backing', application: 'blocked', revealed: true, seed: 4 },
    },
  };
  const storage = memory();
  storage.setItem(LOOP_LEARNING_KEY, JSON.stringify(legacy));
  const parsed = readLoopProgress(() => storage).progress;
  assert.deepEqual(parsed.completed, legacy.completed);
  assert.equal(parsed.currentLesson, 'unwind');
  assert.deepEqual(parsed.drafts.build, { ...legacy.drafts.build, reason: '', questionRevisions: { reason: 1 } });
  for (const [id, answer] of [['stress', 'backing-not-profit'], ['unwind', 'debt-remains']]) {
    const draft = parsed.drafts[id];
    assert.equal(draft.reason, legacy.drafts[id].reason);
    assert.equal(draft.prediction, id === 'unwind' ? '' : legacy.drafts[id].prediction);
    assert.equal(draft.revealed, true);
    assert.equal(draft.seed, legacy.drafts[id].seed);
    assert.equal(draft.application, '');
    assert.deepEqual(draft.questionRevisions, id === 'unwind' ? { prediction: 1, application: 2 } : { application: 2 });
    assert.equal(checkLoopUnderstanding(id, draft.reason, draft.application).passed, false);
    draft.application = answer;
    assert.equal(checkLoopUnderstanding(id, draft.reason, draft.application).passed, true);
  }
  assert.equal(saveLoopProgress(parsed, () => storage), true);
  assert.deepEqual(readLoopProgress(() => storage).progress, parsed);
});

test('the stress transfer has enough collateral and a larger loss than holding at the same time', () => {
  const { result } = loopCase('stress');
  assert.ok(result.end.healthFactor > 1);
  assert.ok(result.end.netAssets < result.holdingValue);
  assert.ok(result.end.netAssets < result.ownCapital);
  assert.equal(result.end.debt, result.start.debt);
  assert.equal(checkLoopUnderstanding('stress', 'exposure', 'backing-not-profit').passed, true);
  assert.equal(checkLoopUnderstanding('stress', 'exposure', 'loop-gain').passed, false);
  assert.equal(checkLoopUnderstanding('unwind', 'backing', 'blocked').passed, false);
  assert.equal(checkLendingUnderstanding('respond', 'debt', 'none').passed, false);
});


test('revised loop questions retain the answered sale-cost application, revealed frame and completion', () => {
  const saved = {
    version: 1, currentLesson: 'unwind', completed: ['build', 'stress', 'unwind'],
    drafts: {
      build: { prediction: 'same', reason: 'debt', application: 'supplied', revealed: true, seed: 2 },
      stress: { prediction: 'loop', reason: 'exposure', application: 'backing-not-profit', revealed: true, seed: 3, questionRevisions: { application: 2 } },
      unwind: { prediction: 'stages', reason: 'backing', application: 'debt-remains', revealed: true, seed: 4, questionRevisions: { application: 2 } },
    },
  };
  const storage = memory();
  storage.setItem(LOOP_LEARNING_KEY, JSON.stringify(saved));
  const parsed = readLoopProgress(() => storage).progress;
  assert.deepEqual(parsed.completed, saved.completed);
  assert.deepEqual(parsed.drafts.build, { ...saved.drafts.build, reason: '', questionRevisions: { reason: 1 } });
  assert.deepEqual(parsed.drafts.stress, saved.drafts.stress);
  assert.deepEqual(parsed.drafts.unwind, { ...saved.drafts.unwind, prediction: '', questionRevisions: { prediction: 1, application: 2 } });
  assert.equal(checkLoopUnderstanding('unwind', 'backing', 'repay-wallet').passed, false);
  parsed.drafts.build.reason = 'buy-eth';
  parsed.drafts.unwind.prediction = 'repay';
  assert.equal(saveLoopProgress(parsed, () => storage), true);
  assert.deepEqual(readLoopProgress(() => storage).progress, parsed);
});
