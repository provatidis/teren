export const fmt = (value, digits = 2) => value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
// The difference between two amounts as the page prints them, so that a result and its gain add up.
const printed = value => Number(fmt(value).replaceAll(',', ''));
export const shownDifference = (value, from) => printed(value) - printed(from);
export function usd(value) {
  const amount = fmt(Math.abs(value));
  return (value < 0 && amount !== '0.00' ? '−' : '') + '$' + amount;
}

export function signedUSD(value) {
  const amount = usd(value);
  return (value > 0 && amount !== '$0.00' ? '+' : '') + amount;
}

// A result beside holding, in the lessons' words. Less than half a cent prints as $0.00, so it reads as level.
export const besideHolding = difference => Math.abs(difference) < .005 ? 'level' : difference < 0 ? 'behind' : 'ahead of';
export const holdingGap = difference => besideHolding(difference) === 'level' ? 'Level with holding'
  : usd(Math.abs(difference)) + ' ' + besideHolding(difference) + ' holding';

export const percent = (value) => (value < -0.005 ? '−' : value > 0.005 ? '+' : '') + fmt(Math.abs(value)) + '%';

export function compactUSD(value) {
  const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(Math.abs(value));
  return (value < 0 && amount !== '$0' ? '−' : '') + amount;
}

export function formatTokenQuantity(value, digits, minimumDigits = 0) {
  const threshold = 10 ** -digits;
  if (value > 0 && value < threshold) return '<' + threshold.toLocaleString('en-US', { maximumFractionDigits: digits });
  return value.toLocaleString('en-US', { minimumFractionDigits: minimumDigits, maximumFractionDigits: digits }).replace('-', '−');
}

// A printed count with its unit: 1 day, 3 days. It reads the text, so 0.99999 printed as 1 is one day too.
export const counted = (shown, unit) => shown + ' ' + unit + (shown === '1' ? '' : 's');
