import { formatTokenQuantity as tokenQuantity, percent, usd } from './format.js';

export const priceFromStart = (price, start) => 'ETH ' + usd(price) + ' · ' + percent((price / start - 1) * 100) + ' from the start';

export const STATE_COPY = Object.freeze({
  below: { title: 'Below range', assets: 'All ETH', note: 'Your claim is all ETH. It earns no trading fees until the price is back in your range.' },
  'lower-edge': { title: 'At the lower edge', assets: 'All ETH', note: 'Your claim is all ETH at this boundary. A move upward into the range starts exchanging ETH for USDC.' },
  inside: { title: 'In range', assets: 'ETH + USDC', note: 'Your claim holds both tokens. Trading inside the range can earn fees; this lab does not estimate them.' },
  'upper-edge': { title: 'At the upper edge', assets: 'All USDC', note: 'Your claim is all USDC at this boundary. A move back inside the range starts exchanging USDC for ETH.' },
  above: { title: 'Above range', assets: 'All USDC', note: 'Your claim is all USDC. It earns no trading fees until the price is back in your range.' },
});
export function rangePriceLabels(lower, upper) {
  let digits = 2;
  while (digits < 12 && lower.toFixed(digits) === upper.toFixed(digits)) digits++;
  return { lower: usdWithPrecision(lower, digits), upper: usdWithPrecision(upper, digits) };
}
function usdWithPrecision(value, digits) {
  return '$' + value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: digits });
}
export const assetAmounts = (assets) => tokenQuantity(assets.eth, 6) + ' ETH · ' + tokenQuantity(assets.usdc, 2, 2) + ' USDC';
