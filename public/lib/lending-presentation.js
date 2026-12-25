import { fmt, usd, compactUSD } from './format.js';

export function loanMoney(value) {
  if (value > 0 && value < 0.01) return '<$0.01';
  if (Math.abs(value) >= 1e9) return compactUSD(value);
  return usd(value);
}

export function healthLabel(value) {
  if (value === null) return 'No debt';
  if (value >= 1000) return '≥ 1,000';
  if (value < 1 && value >= 0.995) return '< 1.00';
  if (value > 1 && value < 1.005) return '> 1.00';
  return fmt(value);
}

export function loanStatus(position) {
  return { 'no-debt': 'No loan to liquidate', above: 'Above the liquidation boundary', boundary: 'At the liquidation boundary', eligible: 'Eligible for liquidation' }[position.status];
}

// The same three states with the price they turn on, for loans shown side by side.
export function boundaryStatus(position) {
  if (position.boundaryPrice === null) return loanStatus(position);
  return { above: 'Above the boundary at ', boundary: 'At the boundary, ', eligible: 'Eligible for liquidation below ' }[position.status] + loanMoney(position.boundaryPrice);
}

// What each choice is worth beside keeping the budget as cash.
export function budgetOutcome(budget, addGain) {
  const start = 'Before any liquidation, ';
  if (Math.abs(addGain) < 0.005) return start + 'both choices are level with keeping the ' + loanMoney(budget) + '.';
  return start + 'repaying is level with keeping the ' + loanMoney(budget) + '. Adding ETH is ' + loanMoney(Math.abs(addGain)) + (addGain > 0 ? ' ahead.' : ' behind.');
}

export function boundaryDistance(price, boundary) {
  if (boundary === null) return '';
  if (price === boundary) return 'At the boundary at these balances.';
  const distance = Math.abs(boundary / price - 1) * 100;
  const amount = distance < .01 ? 'Less than 0.01%' : fmt(distance) + '%';
  return amount + (boundary < price ? ' below' : ' above') + ' the selected price, at these balances.';
}
