import { fmt, formatTokenQuantity } from './format.js';
import { healthLabel } from './lending-presentation.js';

const weth = value => formatTokenQuantity(value, 4) + ' WETH';
const wsteth = value => formatTokenQuantity(value, 4) + ' wstETH';
const signed = (value, unit = weth) => (value > 0 ? '+' : value < 0 ? '−' : '') + unit(Math.abs(value));

export function lstExitCopy(result) {
  const e = result.exit;
  return {
    complete: (result.end.debt > 0 ? 'The assumed exit clears both debts and ' : 'The assumed exit releases the collateral and ')
      + (e.mode === 'wsteth' ? 'leaves the unsold wstETH in your wallet.' : 'converts the remaining value to WETH.'),
    boundary: 'Exit preview stopped: the current position is at the boundary, below it, or would already have reached it under the assumed rates. Actual liquidation would change these balances.',
    unavailable: 'Exit unavailable under your assumptions. Collateral stays supplied and all debt remains owed.',
    shortfall: 'The sale cannot cover repayment and the assumed costs. ' + weth(e.shortfall) + ' of additional funding would be needed; the preview does not add it.',
  }[e.status];
}

export function lstExitFacts(result) {
  const r = result, e = r.exit;
  if (e.status !== 'complete') return [
    ['Collateral still supplied', wsteth(r.end.collateral)], ['WETH debt still owed', weth(r.end.debt)],
    ['Market assets minus debt · before liquidation', weth(r.end.net)],
  ];
  const destination = e.mode === 'wsteth' ? [
    ['wstETH kept in the wallet', wsteth(e.retained)], ['wstETH sold for repayment and costs', wsteth(e.sold)],
    ['Holding original wstETH · no exit transaction', wsteth(r.input.collateral)],
    ['Retained tokens minus original tokens', signed(e.retained - r.input.collateral, wsteth)],
  ] : [
    ['WETH after the complete exit', weth(e.cash)],
    ['Holding, sold with the same swap and flat costs', r.holdingAfterExit < 0 ? 'Costs exceed proceeds' : weth(r.holdingAfterExit)],
    ['Loop minus holding after these exits', r.holdingAfterExit < 0 ? 'Comparison unavailable' : signed(e.cash - r.holdingAfterExit)],
  ];
  return [...destination, ['WETH debt remaining', weth(0)], ['Exit swap loss', weth(e.swapLoss)],
    ['Flash loan fee', weth(e.flashCost)], ['Flat exit cost', weth(e.gas)]];
}
export function lstExperimentFacts(result, compared = false) {
  const r = result;
  const rows = [
    [compared ? 'Your setup · assets minus debt before liquidation' : 'Assets minus debt · before liquidation', weth(r.end.net)],
    [compared ? 'Your setup · minus holding original wstETH' : 'Loop minus holding original wstETH', weth(r.vsHolding)],
    [compared ? 'Your setup · WETH debt' : 'WETH debt', weth(r.end.debt)],
    [compared ? 'Your setup · health factor' : 'Health factor', healthLabel(r.end.healthFactor)],
  ];
  if (r.firstRateBoundary !== null || ['boundary', 'eligible'].includes(r.end.status)) rows.unshift([
    compared ? 'Your setup · liquidation boundary reached' : 'Liquidation boundary reached',
    r.firstRateBoundary === null ? 'At the selected endpoint. Balances assume no liquidation.'
      : 'Around day ' + fmt(r.firstRateBoundary, 1) + '. Later balances assume no liquidation.',
  ]);
  return rows;
}
