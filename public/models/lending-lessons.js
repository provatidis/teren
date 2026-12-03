import { LOAN_DEFAULTS, calculateLoan } from './collateral-loan-v1.js';

const cases = {
  supply: { borrow: 0, days: 365, collateralEnabled: false },
  borrow: {},
  conditions: { days: 365, supplyAPR: 0, borrowAPR: 10 },
  respond: { future: 1500, budget: 1000 },
};
// Each lesson asks one prediction before its figure and one question after it.
const answers = {
  supply: { prediction: 'more', application: 'keep' },
  borrow: { prediction: 'same', application: 'liquidatable' },
  conditions: { prediction: 'lower', application: 'backing-faster' },
  respond: { prediction: 'repay', application: 'added-eth' },
};
// The further fall each question after the figure asks about, as a share of the price.
export const SUPPLY_PRICE_FALL = .5, MAXIMUM_PRICE_FALL = .1, RESPONSE_PRICE_FALL = .1;

export function lendingCase(id) {
  if (!Object.hasOwn(cases, id)) throw new RangeError('Choose a lending lesson.');
  const input = { ...LOAN_DEFAULTS, ...cases[id] };
  const example = { input, result: calculateLoan(input), prediction: answers[id].prediction };
  if (id === 'supply') example.application = collateralWithoutDebtCase(input);
  if (id === 'borrow') example.application = maximumBorrowingCase(input);
  if (id === 'respond') example.application = furtherFallCase(example.result);
  return example;
}

// After the year: collateral on, nothing borrowed, then the price falls by half.
// With no debt there is no health factor and nothing to liquidate.
export function collateralWithoutDebtCase(input) {
  const applicationInput = { ...input, collateralEnabled: true, future: input.start * (1 - SUPPLY_PRICE_FALL) };
  const result = calculateLoan(applicationInput);
  return { input: applicationInput, result, valueBefore: result.end.collateralTokens * input.start };
}

// Keep the application separate from Observe's unchanged $5,000 loan: the most the
// market allows, then a fall that leaves the ETH worth more than the debt.
export function maximumBorrowingCase(input) {
  const starting = calculateLoan(input);
  const applicationInput = {
    ...input, borrow: starting.startingLimit, future: input.start * (1 - MAXIMUM_PRICE_FALL), days: 0,
  };
  const result = calculateLoan(applicationInput);
  const priceFallPercent = (1 - result.end.boundaryPrice / input.start) * 100;
  const countedBacking = result.end.collateralValue * input.threshold / 100;
  return { input: applicationInput, result, priceFallPercent, countedBacking };
}

// Both responses are already made at the lesson's price. A further fall then
// takes the same share of two different amounts of ETH.
export function furtherFallCase(result) {
  const loss = response => response.collateralValue * RESPONSE_PRICE_FALL;
  return { repay: result.responses.repay, add: result.responses.add, repayLoss: loss(result.responses.repay), addLoss: loss(result.responses.add) };
}

// The reason argument is kept for the chapters that still ask a "why" question.
export function checkLendingUnderstanding(id, _reason, application) {
  if (!Object.hasOwn(answers, id)) throw new RangeError('Choose a lending lesson.');
  const transfer = application === answers[id].application;
  return { reasoning: true, application: transfer, passed: transfer };
}
