import { readNumber } from './number-field.js';
import { usd, besideHolding, holdingGap } from './format.js';
import { moneyMetric } from './money-metric.js';

// Present feedback beside inputs; calculation models remain the source of validity.
export function labFeedback({ prefix, fields, limits, optional = [], range = false, invested = false }) {
  const $ = id => document.getElementById(id);
  let firstInvalid = '';
  function validate(input) {
    const messages = {};
    for (const [key, id] of Object.entries(fields)) {
      const field = $(id), { min, max, label, unit } = limits[key];
      const empty = !field.value.trim();
      messages[key] = !empty && Number.isNaN(readNumber(field)) ? 'Enter a valid number.'
        : empty && !optional.includes(key) ? 'Enter the ' + label[0].toLowerCase() + label.slice(1) + '.'
        : !Number.isFinite(input[key]) || input[key] < min || input[key] > max
          ? label + ' must be between ' + (unit ? min + ' ' + unit : usd(min)) + ' and ' + (unit ? max + ' ' + unit : usd(max)) + '.' : '';
    }
    if (input.feeMode === 'apr' && input.feeDays === 0) messages.feeDays = 'Enter a duration greater than zero to use fee APR.';
    if (range && !messages.lowerPrice && !messages.upperPrice && input.lowerPrice >= input.upperPrice) {
      messages.lowerPrice = 'Lower price must be below the upper price.';
      messages.upperPrice = 'Upper price must be above the lower price.';
    }
    for (const [key, id] of Object.entries(fields)) {
      $(id).setAttribute('aria-invalid', String(Boolean(messages[key])));
      $(id + '-error').textContent = messages[key];
      $(id + '-error').hidden = !messages[key];
    }
    firstInvalid = fields[Object.keys(fields).find(key => messages[key])] ?? '';
    $(prefix + '-error').classList.toggle('sr-only', Boolean(firstInvalid));
    return Object.values(messages).find(Boolean) || '';
  }
  function result(value, state = '') {
    const side = besideHolding(value.difference), gap = $(prefix + '-quick-gap');
    if (side === 'level') gap.textContent = holdingGap(0);
    else {
      const amount = document.createElement('span');
      amount.className = 'money-figure';
      moneyMetric(amount, Math.abs(value.difference));
      gap.replaceChildren(amount, document.createTextNode(' ' + side + ' holding'));
    }
    gap.className = side === 'behind' ? 'loss' : 'gain';
    // With invested: both comparisons at once, against holding (the gap above) and against what went in.
    // The narrowest phones leave it out: there the extra line would crowd the inputs under this sticky box.
    const amount = Object.assign(document.createElement('span'), { className: 'quick-invested', textContent: ' · Invested ' + usd(value.investment) });
    $(prefix + '-quick-values').replaceChildren('Position ' + usd(value.lpValue) + ' · Holding ' + usd(value.holdValue), ...(invested ? [amount] : []));
    $(prefix + '-quick-note').textContent = (state ? state + ' · ' : '') + usd(value.feeIncome ?? value.fees) + ' assumed fees' + (value.costs !== undefined ? ' · ' + usd(value.costs) + ' costs' : '');
    $(prefix + '-show-results').textContent = 'Full results ↓';
    $(prefix + '-show-results').disabled = false;
  }
  function invalid(message) {
    $(prefix + '-quick-gap').textContent = 'Check the inputs';
    $(prefix + '-quick-gap').className = 'muted';
    $(prefix + '-quick-values').textContent = 'No outcome calculated.';
    $(prefix + '-quick-note').textContent = 'Correct the message beside each highlighted field.';
    // With a highlighted field, this button leads back to it, as the loan lab's does. The summary
    // stays in view on a phone; the field can be a long scroll above.
    $(prefix + '-show-results').textContent = firstInvalid ? 'Check inputs ↑' : 'Full results ↓';
    $(prefix + '-show-results').disabled = !firstInvalid;
    $(prefix + '-error').textContent = message;
  }
  function showField(field) {
    for (let parent = field.parentElement; parent; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS') parent.open = true;
    }
    requestAnimationFrame(() => {
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
  }
  $(prefix + '-show-results').addEventListener('click', () => {
    if (firstInvalid) { showField($(firstInvalid)); return; }
    const target = $(prefix + '-results');
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  return { validate, result, invalid };
}
