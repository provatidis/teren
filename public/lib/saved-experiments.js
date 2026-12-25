import { liquidityModel, isFullModel, isRangeModel } from '../models/liquidity-models.js';
import { scenarioHash } from './scenario-links.js';
import { rangeHash } from './range-links.js';
import { loanModel } from '../models/loan-models.js';
import { calculateLoop } from '../models/borrowing-loop-v1.js';
import { lstModel } from '../models/lst-models.js';
import { lstHash } from './lst-links.js';
import { lstExperimentFacts } from './lst-presentation.js';
import { loanHash } from './lending-links.js';
import { loopHash } from './loop-links.js';
import { healthLabel, loanStatus } from './lending-presentation.js';
import { counted, fmt, usd, signedUSD, formatTokenQuantity } from './format.js';

const names = { 'cp50-v2': 'Full range · v2-style', 'cl-range-v2': 'Price range · v3-style', 'cp50-v1': 'Full range · v2-style', 'cl-range-v1': 'Price range · v3-style', 'collateral-loan-v1': 'Single loan', 'collateral-loan-v2': 'Single loan', 'borrowing-loop-v1': 'Borrowing loop', 'lst-loop-v1': 'wstETH loop', 'lst-loop-v2': 'wstETH loop' };
export const experimentModelName = model => names[model];
export const experimentFamily = model => lstModel(model) ? 'correlated' : loanModel(model) || model === 'borrowing-loop-v1' ? 'lending' : 'liquidity';
export function experimentView(entry) {
  const family = experimentFamily(entry.model), modelName = experimentModelName(entry.model);
  if (family === 'correlated') {
    const result = lstModel(entry.model).calculateLST(entry.inputs);
    return { result, family, modelName, hash: lstHash(entry.inputs, 'hold', entry.comparison), page: 'lending.html', net: result.end.net };
  }
  if (family === 'lending') {
    const loop = entry.model === 'borrowing-loop-v1';
    const result = loop ? calculateLoop(entry.inputs) : loanModel(entry.model).calculateLoan(entry.inputs);
    const hash = loop ? loopHash(entry.inputs, entry.comparison?.rounds ?? null, entry.comparison?.borrowPercent ?? null, entry.liquidation ?? null)
      : loanHash(entry.inputs, entry.liquidation);
    return { result, family, modelName, hash, page: 'lending.html', net: loop ? result.end.netAssets : result.netAssets };
  }
  const result = liquidityModel(entry.model).calculate(entry.inputs);
  return { result, family, page: 'liquidity.html', initial: result.held ?? result.initial,
    hash: isFullModel(entry.model) ? scenarioHash(entry.inputs) : rangeHash(entry.inputs),
    modelName };
}
export function defaultExperimentName(draft) {
  const { result } = experimentView(draft);
  if (experimentFamily(draft.model) === 'correlated') return 'wstETH/WETH · ' + (draft.inputs.buildMode === 'target'
    ? formatTokenQuantity(draft.inputs.targetExposure, 3) + '×' + (draft.comparison ? ' vs ' + formatTokenQuantity(draft.comparison.targetExposure, 3) + '×' : ' starting tokens')
    : counted(String(draft.inputs.rounds), 'round')) + ' · ' + formatTokenQuantity(draft.inputs.discount, 6) + '% discount';
  if (experimentFamily(draft.model) === 'lending') {
    return draft.model === 'borrowing-loop-v1'
      ? counted(String(draft.inputs.rounds), 'round') + ' · borrow ' + fmt(draft.inputs.borrowPercent) + '% · ETH → ' + usd(draft.inputs.future)
      : 'Loan · ' + fmt(draft.inputs.collateral, 4) + ' ETH · ' + usd(draft.inputs.borrow) + ' borrowed';
  }
  if (draft.origin?.kind === 'position') {
    const id = draft.origin.snapshot.tokenId;
    return 'Position #' + (id.length > 24 ? id.slice(0,18) + '…' + id.slice(-6) : id) + ' · range experiment';
  }
  if (isFullModel(draft.model)) return 'ETH ' + usd(result.initialPrice) + ' → ' + usd(result.futurePrice) + ' · fees ' + usd(result.feeIncome ?? result.fees);
  return 'Range ' + usd(result.lowerPrice) + '–' + usd(result.upperPrice) + ' · ETH → ' + usd(result.futurePrice);
}
export function experimentOriginLabel(origin, model) {
  if (!origin) return '';
  const snapshot = origin.snapshot;
  if (origin.kind === 'position') return 'Starting principal and range from Uniswap v3 position #' + snapshot.tokenId + ' at Ethereum block ' + snapshot.block.number + '. Already collectable tokens stay outside both strategies; future prices use the continuous range model. This saved source has not been refreshed.';
  return 'Starting price from a saved Uniswap v2 WETH/USDC snapshot at Ethereum block ' + snapshot.block.number + '. USDC = $1; this pool ratio seeds ' + (isFullModel(model) ? 'a hypothetical full-range position' : 'a hypothetical range position') + '. This saved source has not been refreshed.';
}
export function experimentSummary(entry) {
  const { result, family } = experimentView(entry);
  if (family === 'correlated') return fmt(entry.inputs.collateral, 4) + ' wstETH · ' + (entry.inputs.buildMode === 'target'
    ? formatTokenQuantity(entry.inputs.targetExposure, 3) + '×' + (entry.comparison ? ' setup / ' + formatTokenQuantity(entry.comparison.targetExposure, 3) + '× reference' : ' target')
    : counted(String(entry.inputs.rounds), 'round')) + ' · ' + counted(formatTokenQuantity(entry.inputs.days, 6), 'day') + ' · ' + formatTokenQuantity(entry.inputs.discount, 6) + '% market discount';
  if (family === 'lending') {
    const p = entry.inputs;
    return formatTokenQuantity(p.collateral, 4) + ' ETH · ETH ' + usd(p.start) + ' → ' + usd(p.future) + ' · ' + counted(formatTokenQuantity(p.days, 2), 'day');
  }
  return usd(result.investment) + ' · ETH ' + usd(result.initialPrice) + ' → ' + usd(result.futurePrice);
}

export function experimentFacts(entry) {
  const { result: r, family, net } = experimentView(entry);
  if (family === 'correlated') return lstExperimentFacts(r, Boolean(entry.comparison));
  if (family === 'lending') return [
    ['Assets minus debt · before liquidation', usd(net)],
    ['Versus holding original ETH', signedUSD(net - r.holdingValue)],
    ['USDC debt', usd(r.end.debt)], ['Health factor', healthLabel(r.end.healthFactor)],
  ];
  return [[r.costs === undefined ? 'Position + assumed cash fees' : 'Position after fees & costs', usd(r.lpValue)], ['Holding the starting tokens', usd(r.holdValue)], ['Difference vs holding', signedUSD(r.difference)]];
}
// A saved setup's card: two results and any liquidation warning in view, the other figures under More.
// Each figure is [label, value, true for a warning].
export function experimentCard(entry) {
  const { result: r, family } = experimentView(entry), facts = experimentFacts(entry);
  if (family === 'liquidity') {
    const more = [facts[1]];
    if (r.costs !== undefined) more.push(['Costs', usd(r.costs)]);
    if (isRangeModel(entry.model)) more.push(['50/50 reference fees', usd(r.fullRangeFees)]);
    return { results: [facts[0], facts[2]], more, note: '' };
  }
  // A wstETH loop that reaches its boundary puts that line before the four figures every loan has.
  const [net, gain, debt, health] = facts.slice(-4), boundary = facts.length > 4 ? facts[0][0] : '', wsteth = family === 'correlated';
  const warned = ['boundary', 'eligible'].includes(r.end.status);
  const results = [
    [wsteth && entry.comparison ? 'Your setup · vs holding' : 'Difference vs holding', (wsteth && r.vsHolding > 0 ? '+' : '') + gain[1]],
    [health[0], health[1] + (warned ? ' · ' + loanStatus(r.end) : ''), warned],
  ];
  const byRates = boundary && r.firstRateBoundary !== null;
  if (byRates) results.push([boundary, 'Around day ' + fmt(r.firstRateBoundary, 1), true]);
  return { results, more: [net, debt], note: !boundary ? '' : byRates ? 'Later balances assume no liquidation.' : 'Balances assume no liquidation.' };
}
