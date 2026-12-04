import { LOOP_DEFAULTS, calculateLoop } from './borrowing-loop-v1.js';

const cases = {
  build: { swapCost: 0, supplyAPR: 0, borrowAPR: 0 },
  stress: { rounds: 3, swapCost: 0, supplyAPR: 0, borrowAPR: 0, future: 1500 },
  unwind: { rounds: 3 },
};
// Each lesson asks one prediction before its figure and one question after it.
const answers = {
  build: { prediction: 'same', application: 'buy-eth' },
  stress: { prediction: 'half', application: 'same' },
  unwind: { prediction: 'repaying', application: 'smaller' },
};
export const LOWER_UNWIND_PRICE = 1500;

export function loopCase(id) {
  if (!Object.hasOwn(cases, id)) throw new RangeError('Choose a borrowing-loop lesson.');
  const input = { ...LOOP_DEFAULTS, ...cases[id] };
  const example = { input, result: calculateLoop(input), prediction: answers[id].prediction };
  if (id === 'build') example.application = exposureByStep(example.result);
  if (id === 'stress') example.application = outrightHolderCase(example.result);
  if (id === 'unwind') example.application = lowerPriceUnwindCase(input);
  return example;
}

// The lessons once asked why the result happened as well. That question is gone,
// so a saved reason cannot hold a lesson back.
export function checkLoopUnderstanding(id, _reason, application) {
  if (!Object.hasOwn(answers, id)) throw new RangeError('Choose a borrowing-loop lesson.');
  const transfer = application === answers[id].application;
  return { reasoning: true, application: transfer, passed: transfer };
}

// One round, step by step: the ETH owned after each step, wherever it sits.
// A price fall costs more than it did at the start once this number is higher.
export function exposureByStep(result) {
  const owned = position => position.collateralTokens + position.walletETH;
  const start = owned(result.initial);
  return {
    start,
    steps: result.steps.filter(step => step.round === 1).map(step => ({
      action: step.action, owned: owned(step.position), backing: step.position.collateralTokens,
      debt: step.position.debt, costsMore: owned(step.position) > start,
    })),
  };
}

// Someone who owns the loop's ETH outright, with no debt, through the same fall.
// Both lose the same dollars; the loop loses them from a smaller sum of its own.
export function outrightHolderCase(result) {
  const { start, future } = result.input, tokens = result.end.collateralTokens;
  const ownMoney = tokens * start, loss = tokens * (start - future);
  const loopLoss = result.ownCapital - result.end.netAssets;
  return { tokens, ownMoney, loss, loopLoss, share: loss / ownMoney, loopShare: loopLoss / result.ownCapital,
    oneRound: calculateLoop({ ...result.input, rounds: 1 }) };
}

// The same loop unwound at a lower price, beside the lesson's own unwind.
export function lowerPriceUnwindCase(input, price = LOWER_UNWIND_PRICE) {
  const read = result => {
    if (result.unwind.status !== 'complete') throw new RangeError('The lower-price case needs an unwind that completes.');
    const [first] = result.unwind.actions;
    return { firstWithdrawal: first.amount, passes: result.unwind.steps.length, remainingTokens: result.unwind.remaining.collateralTokens };
  };
  const reference = calculateLoop(input), lower = { ...input, future: price }, result = calculateLoop(lower);
  const sale = reference.unwind.actions.find(step => step.action === 'sell');
  const repaid = reference.unwind.actions.find(step => step.action === 'repay');
  return {
    input: lower, result, ...read(result), reference: read(reference),
    // What the first question states about the lesson's own unwind.
    neededTokens: reference.end.debt / (input.future * (1 - input.swapCost / 100)),
    firstProceeds: sale.proceeds, debtAfterFirstRepayment: repaid.position.debt,
    roundTripCost: (reference.initial.collateralTokens - reference.unwind.remaining.collateralTokens) * input.future,
  };
}
