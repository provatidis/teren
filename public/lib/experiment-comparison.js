import { isRangeModel, liquidityModel } from '../models/liquidity-models.js';
import { holdingBand } from '../models/lp-break-even.js';
import { upgradeLST } from '../models/lst-loop-v2.js';
import { calculateLSTComparison } from '../models/lst-comparison.js';
import { experimentView, experimentFamily } from './saved-experiments.js';
import { healthLabel, loanStatus } from './lending-presentation.js';
import { counted, fmt, usd, signedUSD, percent, formatTokenQuantity } from './format.js';
import { STATE_COPY } from './range-presentation.js';
import { loopBreakEven } from '../models/loop-risk.js';
import { holdingBandValue } from './holding-band.js';

// A setting prints as it was typed. Digits grow only when two different values would print alike.
const plain = (value, digits) => value.toLocaleString('en-US', { maximumFractionDigits: digits }).replace('-', '−');
const share = (value, digits) => plain(value, digits) + '%';
const money = (value, digits) => '$' + value.toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: digits });
const amount = unit => (value, digits) => plain(value, digits) + ' ' + unit;
const days = (value, digits) => counted(plain(value, digits), 'day');
const word = value => value;
const yes = value => value ? 'Yes' : 'No';
const token = value => formatTokenQuantity(value, 4);
const signedToken = value => (value > 0 ? '+' : value < 0 ? '−' : '') + token(Math.abs(value));

// Each family lists its settings as [label, value, print]; null means that the setup does not use it.
// The ones marked aside change none of the compared results, so a setup without them is no difference.
const settings = {
  liquidity(entry, { modelName }) {
    const p = { feeMode: 'cash', feeAPR: 0, feeDays: 0, openingCost: 0, collectionCost: 0, closingCost: 0, ...entry.inputs }, range = isRangeModel(entry.model);
    return [['Model', modelName, word], ['Initial investment', p.investment, money], ['Starting ETH price', p.initialPrice, money], ['Future ETH price', p.futurePrice, money],
      ['Lower price', range ? p.lowerPrice : null, money], ['Upper price', range ? p.upperPrice : null, money],
      ['Assume fee income as', p.feeMode === 'apr' ? 'An average fee APR' : 'A total cash amount', word],
      ['Assumed fee income', p.feeMode === 'apr' ? null : p.fees, money], ['Average position fee APR', p.feeMode === 'apr' ? p.feeAPR : null, share],
      ['Duration', p.feeDays, (value, digits) => value ? days(value, digits) : 'Not set'],
      ['Opening cost', p.openingCost, money], ['Collection cost', p.collectionCost, money], ['Closing cost', p.closingCost, money],
      ['Assumed 50/50 reference fees', range ? p.fullRangeFees : null, money, 'aside']];
  },
  lending(entry, { modelName }) {
    const p = entry.inputs, loop = entry.model === 'borrowing-loop-v1', reference = entry.comparison;
    return [['Model', modelName, word], ['Original ETH', p.collateral, amount('ETH')], ['Starting ETH price', p.start, money], ['Later ETH price', p.future, money], ['Time elapsed', p.days, days],
      ['Borrowed amount', loop ? null : p.borrow, money], ['Supply used as collateral', loop ? null : p.collateralEnabled, yes],
      ['Borrowing rounds', loop ? p.rounds : null, plain], ['Borrow each round', loop ? p.borrowPercent : null, share], ['Loss on each swap', loop ? p.swapCost : null, share],
      ['Supply APR', p.supplyAPR, share], ['Borrow APR', p.borrowAPR, share],
      ['Interest calculation', p.interestMode === 'compound' ? 'Continuous compounding' : 'Simple interest', word],
      ['Maximum LTV', p.maxLTV, share], ['Liquidation threshold', p.threshold, share],
      ['Additional budget', loop ? null : p.budget, money, 'aside'],
      ['Debt to repay in a liquidation', entry.liquidation?.repayPercent ?? 50, share, 'aside'], ['Extra collateral taken', entry.liquidation?.bonusPercent ?? 5, share, 'aside'],
      ['Reference setup', reference ? counted(String(reference.rounds), 'round') + (reference.borrowPercent === null ? '' : ' · ' + share(reference.borrowPercent, 6)) : null, word]];
  },
  correlated(entry) {
    const p = Object.hasOwn(entry.inputs, 'buildMode') ? entry.inputs : upgradeLST(entry.inputs), target = p.buildMode === 'target';
    return [['Starting wstETH', p.collateral, amount('wstETH')], ['Starting conversion rate · stETH per wstETH', p.rate, plain],
      ['How to build', target ? 'Target exposure' : 'Borrowing rounds', word],
      ['Target wstETH exposure', target ? p.targetExposure : null, (value, digits) => plain(value, digits) + '×'],
      ['Borrowing rounds', target ? null : p.rounds, plain], ['Borrow against each new supply', target ? null : p.borrowPercent, share],
      ['Market discount', p.discount, share], ['Oracle', p.oracleMode === 'market' ? 'Market price' : 'Conversion rate', word],
      ['Time held', p.days, days], ['Staking yield', p.stakingAPY, share], ['Borrow rate', p.borrowAPR, share],
      ['Borrow rate after the change', p.rateChange ? share(p.laterAPR, 6) + ' from day ' + plain(p.changeDay, 6) : null, word],
      ['Additional collateral lending yield', p.lendingAPY, share], ['Maximum LTV', p.maxLTV, share], ['Liquidation threshold', p.threshold, share],
      ['Loss on each build swap', p.swapCost, share], ['Build flash loan fee', target ? p.buildFlashFee : null, share],
      ['Exit destination', p.exitMode === 'wsteth' ? 'Keep unsold wstETH' : 'Sell all to WETH', word], ['Loss on the exit swap', p.exitCost, share],
      ['Flash loan fee', p.flashFee, share], ['Flat exit cost', p.gas, amount('WETH')], ['Exit can execute', p.exitAvailable, yes],
      ['ETH price in dollars', p.ethUSD, money], ['Debt repaid in a liquidation', p.repayPercent, share], ['Liquidation bonus', p.bonus, share],
      ['Reference target', entry.comparison?.targetExposure ?? null, (value, digits) => plain(value, digits) + '×']];
  },
};

const health = end => ({ text: healthLabel(end.healthFactor), ...(['eligible', 'boundary'].includes(end.status) ? { warn: loanStatus(end) } : {}) });
// From which ETH price a loan or loop is worth more than holding, in the words of the loop lab's own comparison.
function aheadAbove(result) {
  const { status, price } = loopBreakEven(result);
  if (status === 'above') return { text: 'Above ' + usd(price) };
  if (status === 'boundary') return { text: 'Above liquidation', note: usd(result.end.boundaryPrice) };
  return { text: { always: 'Any price', equal: 'None · always the same', never: 'None' }[status] };
}
// Results stand in one order in every column. A figure that a setup does not have is null.
const boundaryDay = r => r.firstRateBoundary === null ? null : { text: 'Around day ' + fmt(r.firstRateBoundary, 1), tone: 'warn' };
const results = {
  liquidity: (entry, { result: r }) => [['Position after fees & costs', usd(r.lpValue)], ['Holding the starting tokens', usd(r.holdValue)], ['Difference vs holding', signedUSD(r.difference)],
    ['ETH price to beat holding', holdingBandValue(holdingBand(r), liquidityModel(entry.model).LIMITS.futurePrice)]],
  lending: (entry, { result: r, net }) => [['Assets minus debt · before liquidation', usd(net)], ['Difference vs holding', signedUSD(net - r.holdingValue)],
    ['ETH price to beat holding', aheadAbove(r)],
    ['USDC debt', usd(r.end.debt)], ['Health factor', health(r.end)],
    ['Liquidation boundary (ETH price)', r.end.boundaryPrice === null ? 'No debt' : usd(r.end.boundaryPrice)]],
  correlated: (entry, { result: r }) => [['Assets minus debt · before liquidation (WETH)', token(r.end.net)], ['Difference vs holding (WETH)', signedToken(r.vsHolding)],
    ['WETH debt', token(r.end.debt)], ['Health factor', health(r.end)],
    ['Liquidation boundary reached', boundaryDay(r) ?? { text: ['eligible', 'boundary'].includes(r.end.status) ? 'At the end' : 'Not reached', empty: true }]],
};
const unwind = { complete: 'Complete', blocked: 'Blocked', limited: 'Partial', 'no-debt': 'No debt' };
const more = {
  liquidity: (entry, { result: r, initial }) => [['Starting ETH', fmt(initial.eth, 6)], ['Starting USDC', fmt(initial.usdc)],
    ['Assumed cash fees', usd(r.feeIncome ?? r.fees)], ['Total costs', usd(r.costs ?? 0)], ['Position before costs', usd(r.lpGrossValue ?? r.lpValue)], ['Claim before fees', usd(r.lpBeforeFees)],
    ['Impermanent loss before fees', percent(r.impermanentLoss)], ['Total fees needed to match holding', usd(r.breakEvenFees)],
    ['Required average fee APR', r.breakEvenAPR == null ? null : fmt(r.breakEvenAPR, 4) + '%'],
    ['Endpoint range status', isRangeModel(entry.model) ? STATE_COPY[r.state].title : null], ['Separate v2-style 50/50 position', isRangeModel(entry.model) ? usd(r.fullRange.lpValue) : null]],
  lending: (entry, { result: r }) => [['Borrowed cash in wallet', r.borrowedCash === undefined || r.unwind ? null : usd(r.borrowedCash)],
    ['Unwind preview', r.unwind ? unwind[r.unwind.status] : null], ['Debt after preview', r.unwind ? usd(r.unwind.remaining.debt) : null]],
  correlated(entry, { result: r }) {
    const exit = (value, p) => value.exit.status === 'complete' ? (p.exitMode === 'wsteth' ? token(value.exit.retained) + ' wstETH' : token(value.exit.cash) + ' WETH') : 'Not run · ' + value.exit.status;
    const pair = entry.comparison ? calculateLSTComparison(entry.inputs, entry.comparison) : null, other = pair?.reference ?? null;
    return [['Exit preview · after clearing debt', exit(r, entry.inputs)], ['Build flash fee (WETH)', r.buildFlashCost === undefined ? null : token(r.buildFlashCost)],
      ['Reference · assets minus debt (WETH)', pair ? other ? token(other.end.net) : 'Unavailable' : null], ['Reference · minus holding (WETH)', other ? signedToken(other.vsHolding) : null],
      ['Reference · health factor', other ? health(other.end) : null],
      ['Reference · boundary from rates alone', other ? boundaryDay(other) ?? { text: 'Not reached', empty: true } : null],
      ['Reference · exit preview', other ? exit(other, entry.inputs) : null]];
  },
};

const cell = value => value === null ? { text: '—', empty: true } : typeof value === 'string' ? { text: value } : value;
function gather(lists) {
  return lists[0].map(([label], index) => ({ label, cells: lists.map(list => cell(list[index][1])) })).filter(row => row.cells.some(item => !item.empty));
}
function print(row) {
  for (const digits of [2, 4, 6, 9, 14]) {
    const texts = row.values.map((value, index) => value === null ? null : row.prints[index](value, digits));
    if (digits === 14 || row.values.every((value, i) => row.values.every((other, j) => value === other || texts[i] !== texts[j]))) return texts;
  }
}

export function experimentComparison(entries) {
  const family = experimentFamily(entries[0].model), views = entries.map(experimentView);
  const lists = entries.map((entry, index) => settings[family](entry, views[index]));
  const rows = lists[0].map(([label], index) => ({ label, values: lists.map(list => list[index][1]), prints: lists.map(list => list[index][2]), aside: lists[0][index][3] === 'aside' })).filter(row => row.values.some(value => value !== null));
  const used = row => row.aside ? row.values.filter(value => value !== null) : row.values, same = row => used(row).every(value => value === used(row)[0]);
  return {
    results: gather(entries.map((entry, index) => results[family](entry, views[index]))),
    differs: rows.filter(row => !same(row)).map(row => ({ label: row.label, cells: print(row).map(cell) })),
    same: rows.filter(same).map(row => [row.label, row.prints[0](used(row)[0], 9)]),
    more: gather(entries.map((entry, index) => more[family](entry, views[index]))),
  };
}

// One line above the results: what the setups share, and when the results do not rank them.
export function comparisonNote(entries, differs = experimentComparison(entries).differs) {
  const family = experimentFamily(entries[0].model), first = entries[0].inputs, views = entries.map(experimentView);
  const equal = keys => entries.every(entry => keys.every(key => entry.inputs[key] === first[key])), changed = labels => differs.some(row => labels.includes(row.label));
  if (!differs.length) return 'These setups are the same.';
  if (family === 'liquidity') {
    const close = (a, b) => Math.abs(a - b) <= Math.max(1, Math.abs(a), Math.abs(b)) * 1e-12;
    const own = ' Each position is compared with holding its own tokens, so this is not a ranking.';
    if (!equal(['investment', 'initialPrice'])) return 'Different budgets or starting prices.' + own;
    if (!views.every(view => close(view.initial.eth, views[0].initial.eth) && close(view.initial.usdc, views[0].initial.usdc))) return 'Same budget and starting price, different starting tokens.' + own;
    return equal(['futurePrice']) ? 'Same starting tokens and future ETH price.' : 'Same starting tokens, different future ETH prices.';
  }
  if (family === 'lending') {
    if (!equal(['collateral', 'start'])) return 'Different starting ETH or prices. Each setup is compared with holding its own ETH, so this is not a ranking.';
    const mixed = changed(['Model']) ? ' Single loans keep the borrowed cash; loops spend it on ETH.' : '';
    return (changed(['Later ETH price', 'Time elapsed', 'Supply APR', 'Borrow APR', 'Interest calculation', 'Maximum LTV', 'Liquidation threshold'])
      ? 'Same original ETH, different conditions.' : 'Same original ETH and conditions.') + mixed;
  }
  if (!equal(['collateral', 'rate'])) return 'Different starting wstETH or conversion rates. Each loop is compared with holding its own tokens, so this is not a ranking.';
  const construction = ['How to build', 'Target wstETH exposure', 'Borrowing rounds', 'Borrow against each new supply', 'Loss on each build swap', 'Build flash loan fee', 'Reference target'];
  return differs.every(row => construction.includes(row.label)) ? 'Same starting wstETH and conditions. Only the construction differs.' : 'Same starting wstETH, different conditions.';
}
// The same fees for the same budget suit a wide range: in one pool the narrower range has more liquidity, so more of the fees.
export function equalFeesNote(entries) {
  if (experimentFamily(entries[0].model) !== 'liquidity') return null;
  const views = entries.map(experimentView), [first] = entries, fees = views.map(({ result: r }) => r.feeIncome ?? r.fees);
  if (!(fees[0] > 0) || fees.some(fee => fee !== fees[0]) || entries.some(entry => ['investment', 'initialPrice'].some(key => entry.inputs[key] !== first.inputs[key]))) return null;
  const ranges = entries.map(entry => isRangeModel(entry.model) ? [entry.inputs.lowerPrice, entry.inputs.upperPrice] : [0, Infinity]);
  const inside = ([low, high], [from, to]) => low >= from && high <= to && (low > from || high < to);
  return ranges.some(one => ranges.some(other => inside(one, other)))
    ? 'These setups assume the same fees. In the same pool, a narrower range earns more while ETH stays inside it, so equal fees can make the wider one look better.' : null;
}
export function comparisonScope(entries) {
  const family = experimentFamily(entries[0].model), reference = entries.some(entry => entry.comparison);
  if (family === 'liquidity') return 'Assumed fee income and any entered costs are included and stay the same at every ETH price; fees remain separate USD cash. Incentives and trading paths are excluded. Values use USDC = $1.';
  if (family === 'correlated') return 'Hypothetical wstETH/WETH balances before liquidation and exit. Staking and lending growth are counted separately.' + (reference ? ' Each column shows the main setup; its reference is under More figures.' : '');
  return 'Recalculated from saved assumptions, before liquidation. USDC = $1; rates are fixed and real execution is not simulated.' + (reference ? ' Each column shows the main setup.' : '');
}
