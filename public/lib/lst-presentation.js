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

// What an exit leaves next to its own benchmark: selling the original tokens at the same costs, or simply keeping them.
export function lstExitVersusHolding(result, destination) {
  const sale = destination === 'weth', exit = result.exits[destination], holding = sale ? result.holdingAfterExit : result.input.collateral;
  if (exit.status !== 'complete' || holding < 0) return '';
  const gap = (sale ? exit.cash : exit.retained) - holding, than = sale ? 'holding and then selling.' : 'you started with.';
  if (Math.abs(gap) <= 1e-10 * Math.max(1, holding)) return 'The same as ' + than;
  return (sale ? weth : wsteth)(Math.abs(gap)) + (gap > 0 ? ' more than ' : ' less than ') + than;
}

// Below zero, no discount is small enough.
export const noDiscount = value => value === null || value < 0;

// The line under the break-evens: what lies past them, and the day the loop catches up. Without a destination it speaks of the time before exit costs.
export function lstBreakEvenLine(result, held, destination = null) {
  const { breakEvenAPR, breakEvenDiscount } = destination ? result.exits[destination] : result, { status } = held;
  const day = value => 'day\u00a0' + fmt(value, 0), own = destination !== null;
  const end = !own ? ' the loop ends behind holding.' : destination === 'wsteth' ? ' you end with less wstETH than you started with.' : ' you end with less WETH than holding and then selling.';
  const never = (own ? 'ou do' : 't does') + ' not catch up within five years.';
  const liquidated = status === 'liquidated' ? ' The loan can be liquidated before ' + (own ? 'you catch' : 'it catches') + ' up.' : '';
  if (noDiscount(breakEvenDiscount)) return 'Even with no discount,' + end + liquidated
    + (status === 'from' ? (own ? ' You catch' : ' It catches') + ' up on ' + day(held.from) + '.'
      : status === 'window' ? (own ? ' You are' : ' It is') + ' ahead only from ' + day(held.from) + ' to ' + day(held.to) + '.'
        : status === 'never' ? (own ? ' Y' : ' I') + never : '');
  if (breakEvenAPR === null) return 'Above this discount,' + end;
  return 'Above either percentage' + (own ? ' after costs' : '')
    + (status === 'from' ? ', or before ' + day(held.from) : status === 'window' ? ', or outside days\u00a0' + fmt(held.from, 0) + '–' + fmt(held.to, 0) : '') + ',' + end + liquidated
    + (status === 'never' ? ' At your discount, ' + (own ? 'y' : 'i') + never : '')
    + (own || result.input.lendingAPY !== 0 || liquidated ? ''
      : ' More exposure changes ' + (status === 'always' ? 'neither' : 'none of these') + ', but makes the gain or loss larger and the health factor lower.');
}

// The line under the days slider: from when the loop is ahead of holding, before exit costs and after them. after is null when no exit can be compared.
// Ahead twice, no single day would be true, so none is named.
export function lstAheadLine(held, after) {
  const day = value => 'day\u00a0' + fmt(value, 0), risk = 'he loan can be liquidated before it catches up.';
  const when = ({ status, from, to }) => status === 'from' ? 'from ' + day(from) : status === 'always' ? 'from the start'
    : status === 'window' ? 'only from ' + day(from) + ' to ' + day(to) : '';
  if (held.status === 'liquidated') return 'T' + risk;
  if (held.status === 'never') return 'Not ahead of holding within five years.';
  if (!when(held)) return '';
  const later = !after ? '' : after.status === 'never' ? 'not within five years.' : after.status === 'liquidated' ? 't' + risk : when(after) && when(after) + '.';
  return 'Ahead of holding ' + when(held) + (later ? '. After exit costs, ' + later : ', before exit costs.');
}

// The versions of that line a reach of discounts can bring, for the room it keeps. pairs: before and after exit costs at some of those discounts.
// Between two of them the days can be later than at either: up to the lab's last day before the loop never catches up or, with a borrow rate
// that rises, up to the end of a stretch ahead that closes.
export function lstAheadVersions(pairs, lastDay, rises = false) {
  const kinds = list => {
    const has = status => list.some(one => one.status === status), most = (status, key) => Math.max(...list.filter(one => one.status === status).map(one => one[key]));
    const found = [...new Set(list.map(({ status }) => status))];
    if (rises && has('from') && has('never') && !has('window')) found.push('window');
    const closing = has('window') && !has('from') ? most('window', 'to') : lastDay;
    return found.map(status => ({ status, from: status === 'from' && !has('never') ? most('from', 'from') : closing, to: closing }));
  };
  const after = pairs.map(([, one]) => one).filter(Boolean);
  return kinds(pairs.map(([held]) => held)).flatMap(held => (after.length ? kinds(after) : [null]).map(one => lstAheadLine(held, one)));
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
    [compared ? 'Your setup · vs holding' : 'Difference vs holding', weth(r.vsHolding)],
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
