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

export function boundaryDistance(price, boundary) {
  if (boundary === null) return '';
  if (price === boundary) return 'At the boundary at these balances.';
  const distance = Math.abs(boundary / price - 1) * 100;
  const amount = distance < .01 ? 'Less than 0.01%' : fmt(distance) + '%';
  return amount + (boundary < price ? ' below' : ' above') + ' the selected price, at these balances.';
}
