import { usd } from './format.js';
import { holdingBand } from '../models/lp-break-even.js';

// The prices at which a position beats holding, in the words under its price slider.
export function holdingBandText({ status, low, high }, limits) {
  if (status === 'behind') return 'Behind holding at every ETH price';
  const all = [!(low > limits.min), !(high < limits.max)];
  if (status === 'level') return 'Matches holding ' + (all[0] ? 'at ' + usd(high) + ' and below' : all[1] ? 'at ' + usd(low) + ' and above' : 'only at ' + usd(low));
  if (all[0] && all[1]) return 'Beats holding at any ETH price';
  if (all[0]) return 'Beats holding below ' + usd(high);
  if (all[1]) return 'Beats holding above ' + usd(low);
  return usd(low) === usd(high) ? 'Beats holding only near ' + usd(low) : 'Beats holding from ' + usd(low) + ' to ' + usd(high);
}

// The same prices as one short value, for a table row named “ETH price to beat holding”. note: what holds instead of beating. words: two prices may take two lines.
export function holdingBandValue({ status, low, high }, limits) {
  if (status === 'behind') return { text: 'None' };
  const all = [!(low > limits.min), !(high < limits.max)];
  if (status === 'level') return { text: 'None', note: 'Matches at ' + (all[0] ? usd(high) + ' and below' : all[1] ? usd(low) + ' and above' : usd(low)) };
  if (all[0] && all[1]) return { text: 'Any price' };
  if (all[0]) return { text: 'Below ' + usd(high) };
  if (all[1]) return { text: 'Above ' + usd(low) };
  return { text: usd(low) === usd(high) ? 'Only near ' + usd(low) : usd(low) + ' to ' + usd(high), words: true };
}

// Marks those prices on the slider's own line. at: where a price sits on it, from 0 to 1.
// The mark ends where the middle of the slider's 28px thumb stands at that price, 14px in from each end.
// Without a result nothing is shown, and the slider's description says nothing about it either.
export function showHoldingBand(prefix, result, limits, at) {
  const band = result && holdingBand(result), ahead = band?.status === 'ahead';
  const mark = document.getElementById(prefix + '-band'), key = document.getElementById(prefix + '-band-key');
  mark.hidden = !ahead;
  key.hidden = !band;
  key.classList.toggle('is-marked', ahead);
  key.textContent = band ? holdingBandText(band, limits) : '';
  if (!ahead) return;
  const inset = share => share <= 0 ? '0' : 'calc(14px + (100% - 28px) * ' + share + ')';
  mark.style.left = inset(band.low > 0 ? at(band.low) : 0);
  mark.style.right = inset(band.high < Infinity ? 1 - at(band.high) : 0);
}
