import { formatTokenQuantity } from './format.js';
import { loanMoney } from './lending-presentation.js';
import { keepRoom, longest } from './steady-lines.js';

// Both bars use the selected endpoint's USD valuation. ETH interest is still
// counted in ETH; changing its price cannot manufacture additional tokens.
export function loanInterestBreakdown(result) {
  const { input, end } = result;
  const scale = Math.max(end.collateralValue, end.debt);
  return [
    { key: 'supply', unit: 'ETH', original: input.collateral, added: result.supplyInterestTokens,
      total: end.collateralTokens, price: input.future },
    { key: 'debt', unit: 'USDC', original: input.borrow, added: result.borrowInterest,
      total: end.debt, price: 1 },
  ].map(row => ({ ...row,
    originalWidth: row.original * row.price / scale * 100,
    interestWidth: row.added * row.price / scale * 100,
  }));
}

const quantity = (value, unit) => formatTokenQuantity(value, unit === 'ETH' ? 6 : 2) + ' ' + unit;
const originalAndInterest = data => quantity(data.original, data.unit) + ' original + ' + quantity(data.added, data.unit) + ' interest';
const captionText = ({ input }) => (input.days === 0 ? 'At the start: no interest yet. ' : 'After ' + formatTokenQuantity(input.days, 4) + ' days, before any liquidation. ')
  + 'Both bars use dollar value at ' + loanMoney(input.future) + '/ETH. Hatched sections show added interest; borrowed wallet cash stays unchanged.';

export function createLoanInterestScene(root) {
  const rows = {};
  function node(tag, className, id) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (id) element.id = id;
    return element;
  }
  // Each line shares its place with a hidden copy of its longest version.
  function line(tag, className, id) {
    const place = node(tag, className + ' steady-line'), text = node('span', '', id);
    place.append(text);
    return { place, text };
  }
  for (const [key, label] of [['supply', 'Supplied ETH'], ['debt', 'USDC debt']]) {
    const row = node('div', 'loan-accrual-row'); row.dataset.balance = key;
    const heading = node('p', 'loan-accrual-heading'), name = node('span');
    name.textContent = label;
    const total = line('strong', '', 'loan-accrual-' + key + '-total');
    heading.append(name, total.place);
    const track = node('div', 'loan-accrual-track'); track.setAttribute('aria-hidden', 'true');
    const original = node('span', 'loan-accrual-original'), interest = node('span', 'loan-accrual-interest');
    track.append(original, interest);
    const details = line('p', 'loan-accrual-detail', 'loan-accrual-' + key + '-detail');
    row.append(heading, track, details.place); root.append(row);
    rows[key] = { total: total.text, original, interest, details: details.text };
  }
  const caption = line('p', 'fine-print', 'loan-accrual-caption');
  root.append(caption.place);
  // reach: results across the sliders, for how long each line can get. Without them the lines keep the room they have.
  return { render(result, reach) {
    const others = reach?.map(loanInterestBreakdown);
    loanInterestBreakdown(result).forEach((data, index) => {
      const row = rows[data.key];
      row.total.textContent = quantity(data.total, data.unit);
      row.original.style.width = data.originalWidth + '%';
      row.interest.style.width = data.interestWidth + '%';
      row.interest.hidden = data.added === 0;
      row.details.textContent = originalAndInterest(data);
      if (!others) return;
      const same = others.map(all => all[index]);
      keepRoom(row.total, ...longest(same.map(item => quantity(item.total, item.unit))));
      keepRoom(row.details, ...longest(same.map(originalAndInterest)));
    });
    caption.text.textContent = captionText(result);
    if (reach) keepRoom(caption.text, ...longest(reach.map(captionText)));
  } };
}
