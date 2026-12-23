import { readNumber } from '../lib/number-field.js';
import { calculateFeeFlow, DEFAULT_FEE_FLOW, MAX_FEE_BATCHES, validateFeeFlow } from '../models/range-fee-flow-v2.js';
import { calculateWidthComparison, centeredBounds, WIDTH_LIMITS } from '../models/range-width.js';
import { priceFromStart } from '../lib/range-presentation.js';
import { compactUSD, fmt, formatTokenQuantity, signedUSD, usd } from '../lib/format.js';

const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const ofFees = share => share + ' of LP fees', otherLPs = amount => 'Other LPs · ' + usd(amount);
const MESSAGE = {
  edge: 'The selected price is on a range edge. Move slightly inside or outside before adding a batch.',
  unavailable: 'At least one alternative has no active LPs. Widen a range or move the price before adding trading.',
  alone: 'The other LPs are outside their range. Each active alternative takes all LP fees in this simplified setup.',
  bothOutside: 'Both ranges are outside. This batch’s LP fees go to the other active LPs.',
  onlyA: 'Only A is active here. The other range receives no new fees from this batch.',
  onlyB: 'Only B is active here. The other range receives no new fees from this batch.',
  equal: 'Equal ranges take equal shares from the same trading batch.',
  bothActive: 'Both are active. The narrower range provides more liquidity from the same capital, so it receives a larger share.',
};
const OTHERS_OUTSIDE = 'They are outside their range at the selected price.';
const boundsText = (bounds, state) => 'Other LPs: ' + usd(bounds.lowerPrice) + '–' + usd(bounds.upperPrice) + '. ' + state;
const addedText = count => count + (count === 1 ? ' batch added. ' : ' batches added. ') + 'Move the price to see what happens to the kept fee tokens.';
const totalsText = (count, price, holding) => count + ' of ' + MAX_FEE_BATCHES + ' batches · totals valued at ETH ' + usd(price) + '. Holding the starting basket: ' + usd(holding) + '.';
// Hidden copies of a line's longest versions keep its room, so nothing around it moves when the line changes.
function keepRoom(line, ...versions) {
  const copies = [...line.parentElement.children].filter(child => child.hasAttribute('aria-hidden'));
  versions.forEach((text, index) => {
    const copy = copies[index] || line.parentElement.appendChild(node(line.localName, '', line.className));
    copy.setAttribute('aria-hidden', 'true');
    if (copy.textContent !== text) copy.textContent = text;
  });
}
// The styles size an amount by its length, so a long one stays on its line.
function showAmount(line, text) { line.textContent = text; line.style.setProperty('--letters', text.length); }
const shareText = share => fmt(share * 100, share > 0 && share < .0001 ? 4 : 2) + '%';

export function initRangeFeeFlow({ rangeLab, onChange, onStartingPrice }) {
  const $ = id => document.getElementById(id);
  const fields = { volume: 'fee-flow-volume', competition: 'fee-flow-competition',
    feeTier: 'fee-flow-tier', protocolDivisor: 'fee-flow-protocol' };
  let state = validateFeeFlow(DEFAULT_FEE_FLOW), touched = false, comparison = null, result = null;
  let valid = true, shownMode = null;
  const quoteRefs = [], outcomeRefs = [];
  function nextInputs() {
    return { ...Object.fromEntries(Object.entries(fields).map(([key, id]) =>
      [key, readNumber($(id))])),
      competitorWidth: $('fee-flow-full-range').checked ? null : Number($('fee-flow-other-width').value) };
  }
  // An unfinished entry counts as the last one that worked, so the batches are never lost with it.
  function getState() {
    if (!touched) return null;
    try { return validateFeeFlow({ ...state, ...nextInputs() }); }
    catch { return validateFeeFlow(state); }
  }
  function restore(input) {
    touched = Boolean(input); state = validateFeeFlow(input || DEFAULT_FEE_FLOW);
    for (const [key, id] of Object.entries(fields)) $(id).value = state[key];
    $('fee-flow-full-range').checked = state.competitorWidth === null;
    $('fee-flow-other-width').value = state.competitorWidth ?? DEFAULT_FEE_FLOW.competitorWidth;
    showStatus('');
  }
  function metric(list, label) {
    const row = node('div'), value = node('dd', undefined, 'fee-flow-room'), shown = node('span');
    value.append(shown); row.append(node('dt', label), value); list.append(row); return shown;
  }
  function roomy(card, tag) {
    const box = node('div', undefined, 'fee-flow-room'), line = node(tag);
    box.append(line); card.append(box); return line;
  }
  function makeCards() {
    for (const id of ['a', 'b']) {
      const card = node('article', undefined, 'fee-flow-column'); card.dataset.range = id;
      card.append(node('h4', 'Range ' + id.toUpperCase()));
      const status = roomy(card, 'p'), value = card.appendChild(node('strong')), share = roomy(card, 'p');
      share.setAttribute('aria-live', 'polite');
      const split = node('div', undefined, 'fee-flow-split'); split.setAttribute('role', 'img');
      const portion = node('span'); split.append(portion); card.append(split);
      const others = roomy(card, 'p');
      $('fee-flow-quotes').append(card);
      quoteRefs.push({ status, value, share, split, portion, others });

      const outcome = node('article', undefined, 'fee-flow-column'); outcome.dataset.range = id;
      outcome.append(node('h4', 'Range ' + id.toUpperCase()));
      const tokens = node('p', undefined, 'width-token-key'), refs = {};
      for (const token of ['eth', 'usdc']) {
        const item = node('span'), swatch = node('i', undefined, 'allocation-swatch allocation-swatch-' + token);
        swatch.setAttribute('aria-hidden', 'true'); refs[token] = node('span');
        item.append(swatch, refs[token]); tokens.append(item);
      }
      const list = node('dl');
      refs.fee = metric(list, 'Fee tokens’ value now');
      refs.total = metric(list, 'Principal + kept fees');
      refs.gap = metric(list, 'Compared with holding');
      refs.change = metric(list, 'Change from the start');
      const apply = node('button', 'Open ' + id.toUpperCase() + ' with these fees →', 'button secondary');
      apply.type = 'button'; apply.dataset.feeApply = id;
      apply.addEventListener('click', () => {
        const range = result?.ranges.find(range => range.id === id);
        if (!valid || !range || range.feeValue > 1e9) return;
        rangeLab.setScenario({ ...range, fees: range.feeValue, fullRangeFees: 0 },
          'Hypothetical fee-flow batches · range ' + id.toUpperCase()
            + '. Retained fee tokens converted to fixed USD fees at this comparison price.', null, { navigate: false });
        location.hash = '#range-lab';
      });
      refs.apply = apply; outcome.append(tokens, list, apply);
      $('fee-flow-outcomes').append(outcome); outcomeRefs.push(refs);
    }
    keepRoom($('fee-flow-mechanism'), ...Object.values(MESSAGE));
    keepRoom($('fee-flow-status'), addedText(2));
  }
  function showStatus(text) {
    $('fee-flow-status').textContent = text;
    $('fee-flow-only-added').classList.toggle('is-unseen', Boolean(text));
  }
  // A card without an amount says why, and keeps its size.
  function emptyCard(refs, status, share = '') {
    refs.status.textContent = status; showAmount(refs.value, '—'); refs.share.textContent = share; refs.others.textContent = '';
  }
  // The longest amounts stand at the ends of the price slider, which reaches further when the other LPs' range is wide.
  function keepRooms(next, domain, lpFees) {
    const start = comparison.initialPrice, widest = centeredBounds(start, 400);
    const prices = [domain.low, Math.min(WIDTH_LIMITS.futurePrice.max, Math.max(domain.high, widest.upperPrice * 1.1))];
    const ends = prices.map(futurePrice => calculateFeeFlow({ ...comparison, futurePrice }, { ...state, ...next }));
    keepRoom($('width-current'), ...prices.map(price => priceFromStart(price, start)));
    keepRoom($('fee-flow-count'), totalsText(MAX_FEE_BATCHES, prices[1], ends[1].comparison.holdValue));
    keepRoom($('fee-flow-competitor-bounds'), boundsText({ ...widest, lowerPrice: start }, OTHERS_OUTSIDE));
    quoteRefs.forEach(refs => {
      keepRoom(refs.status, 'Outside this range', 'Active at this price');
      keepRoom(refs.share, ofFees('100.00%')); keepRoom(refs.others, otherLPs(lpFees));
    });
    outcomeRefs.forEach((refs, index) => {
      const ranges = ends.map(end => end.ranges[index]);
      keepRoom(refs.fee, ...ranges.map(range => usd(range.feeValue))); keepRoom(refs.total, ...ranges.map(range => usd(range.total)));
      keepRoom(refs.gap, ...ranges.map(range => signedUSD(range.netVsHolding))); keepRoom(refs.change, ...ranges.map(range => signedUSD(range.dollarChange)));
    });
  }
  function renderLedger(calculatedBatches = []) {
    $('fee-flow-ledger-count').textContent = '(' + state.batches.length + ')';
    $('fee-flow-batches').replaceChildren(...state.batches.map((batch, index) => {
      const calculated = calculatedBatches[index];
      const item = node('li');
      item.append(node('strong', 'Batch ' + (index + 1) + ' · ETH ' + usd(batch.price)),
        node('p', usd(batch.volume) + ' trading · ' + usd(batch.competition) + ' other starting capital · '
          + fmt(batch.feeTier / 10000, 2) + '% trader fee · protocol '
          + (batch.protocolDivisor ? '1/' + batch.protocolDivisor : 'none')),
        node('p', batch.competitorWidth === null ? 'Other LPs: full range.'
          : 'Other LPs: ' + fmt(batch.competitorWidth, 2) + '% width'
            + (calculated ? ' · ' + usd(calculated.competitors.bounds.lowerPrice) + '–' + usd(calculated.competitors.bounds.upperPrice)
              + ' · ' + (calculated.competitors.active ? 'active.' : 'outside their range.') : '.')));
      for (const range of calculated?.ranges || []) item.append(node('p', range.id.toUpperCase() + ': '
        + formatTokenQuantity(range.tokens.eth, 6) + ' ETH + '
        + formatTokenQuantity(range.tokens.usdc, 2, 2) + ' USDC · ' + shareText(range.share) + ' of LP fees'));
      return item;
    }));
  }
  // A computer keeps the balances view's inputs open beside the slider. Everywhere else they start closed.
  const besideSlider = matchMedia('(min-width: 1001px)');
  function showInputs() { $('width-inputs').open = !state.enabled && besideSlider.matches; }
  besideSlider.addEventListener('change', () => {
    const inputs = $('width-inputs');
    if (!state.enabled && (besideSlider.matches || comparison && !inputs.contains(document.activeElement))) showInputs();
  });
  function render(domain) {
    if (shownMode !== state.enabled) {
      shownMode = state.enabled;
      $('compare-widths').classList.toggle('width-show-fees', state.enabled);
      $('width-title').textContent = state.enabled ? 'Follow the fees' : 'Two ranges, one starting basket';
      $('width-intro').textContent = state.enabled
        ? 'Split a hypothetical trading batch at one fixed price. Add it to keep the fees, then try another price.'
        : 'Start with the same 50/50 basket by value. Move the price and watch each range exchange ETH and USDC.';
      showInputs();
      const bands = $('width-bands').closest('figure'), controls = $('width-price-slider').parentElement;
      const edges = $('width-price-shortcuts').parentElement;
      if (state.enabled) { $('fee-flow-market').append(bands, controls); $('fee-flow-prices').prepend(edges); }
      else {
        controls.append(edges);
        $('width-results').insertBefore(bands, $('width-principal-view'));
        $('width-results').insertBefore(controls, $('width-principal-view'));
      }
    }
    $('width-principal-view').hidden = state.enabled;
    $('width-fee-view').hidden = $('fee-flow-assumptions').hidden = !state.enabled;
    $('width-balances-view').setAttribute('aria-pressed', String(!state.enabled));
    $('width-fees-view').setAttribute('aria-pressed', String(state.enabled));
    $('fee-flow-example').hidden = state.batches.length > 0;
    $('fee-flow-undo').disabled = $('fee-flow-clear').disabled = state.batches.length === 0;
    const next = nextInputs();
    const invalidFields = [];
    for (const [key, min, max, message] of [
      ['volume', 0, 1e9, 'Enter an amount from $0 to $1 billion.'],
      ['competition', 1, 1e12, 'Enter an amount from $1 to $1 trillion.'],
    ]) {
      const invalid = !Number.isFinite(next[key]) || next[key] < min || next[key] > max;
      if (invalid) invalidFields.push(key);
      $(fields[key]).setAttribute('aria-invalid', String(invalid));
      $(fields[key] + '-error').hidden = !invalid;
      $(fields[key] + '-error').textContent = invalid ? message : '';
    }
    const fullRange = next.competitorWidth === null;
    $('fee-flow-other-width').disabled = fullRange;
    $('fee-flow-width-value').textContent = fullRange ? 'Full range' : fmt(next.competitorWidth, 2) + '% total width';
    $('fee-flow-other-width').setAttribute('aria-valuetext', $('fee-flow-width-value').textContent);
    $('fee-flow-rate-summary').textContent = fmt(next.feeTier / 10000, 2) + '% · protocol '
      + (next.protocolDivisor ? '1/' + next.protocolDivisor : 'none');
    try {
      if (!comparison) throw new Error('Correct the shared starting setup to explore fees.');
      // Field-specific messages already explain how to fix these entries.
      if (invalidFields.length) throw new Error('');
      result = calculateFeeFlow(comparison, { ...state, ...next }); valid = true;
      state = { ...state, ...next };
      $('fee-flow-assumptions-summary').textContent = 'Trading ' + compactUSD(next.volume) + ' · other LPs ' + compactUSD(next.competition);
      const { quote, ranges } = result;
      $('fee-flow-competitor-capital').textContent = compactUSD(next.competition) + ' of starting capital';
      $('fee-flow-competitor-capital').title = usd(next.competition);
      $('fee-flow-competitor-bounds').textContent = fullRange
        ? 'Other LPs are active at every price. Their full range extends beyond this chart.'
        : boundsText(quote.competitors.bounds, quote.competitors.edge ? 'Selected price is at their edge.'
            : quote.competitors.active ? 'They are active at the selected price.' : OTHERS_OUTSIDE);
      $('fee-flow-error').textContent = quote.atEdge ? MESSAGE.edge : quote.unavailable ? MESSAGE.unavailable : '';
      $('fee-flow-source').classList.toggle('is-unseen', quote.unavailable);
      $('fee-flow-totals').hidden = false;
      $('fee-flow-add').disabled = quote.atEdge || quote.unavailable || next.volume === 0 || state.batches.length >= MAX_FEE_BATCHES;
      $('fee-flow-example').disabled = quote.atEdge || quote.unavailable || next.volume === 0;
      for (const [id, amount] of [['fee-flow-gross', quote.traderFees], ['fee-flow-cut', quote.protocolFees], ['fee-flow-pot', quote.lpFees]]) {
        $(id).textContent = amount >= 1e4 ? compactUSD(amount) : usd(amount);
        $(id).setAttribute('aria-label', usd(amount));
        $(id).title = usd(amount);
      }
      quote.ranges.forEach((range, index) => {
        const refs = quoteRefs[index], earns = !quote.atEdge && range.available;
        if (earns) {
          refs.status.textContent = range.active ? 'Active at this price' : 'Outside this range';
          showAmount(refs.value, usd(range.value));
          refs.share.textContent = ofFees(shareText(range.share));
          refs.portion.style.width = range.share * 100 + '%';
          refs.split.setAttribute('aria-label', 'Your share ' + shareText(range.share)
            + '; other LPs ' + shareText(1 - range.share));
          refs.others.textContent = otherLPs(range.others);
        } else if (quote.atEdge) emptyCard(refs, 'At an edge');
        else emptyCard(refs, range.active ? 'Active at this price' : 'Outside this range', 'No active LPs');
        refs.split.classList.toggle('is-unseen', !earns);
      });
      const active = quote.ranges.filter(range => range.active);
      $('fee-flow-mechanism').textContent = quote.atEdge || quote.unavailable ? ''
        : !quote.competitors.active ? MESSAGE.alone
        : active.length === 0 ? MESSAGE.bothOutside
        : active.length === 1 ? MESSAGE['only' + active[0].id.toUpperCase()]
        : comparison.widthA === comparison.widthB ? MESSAGE.equal : MESSAGE.bothActive;
      $('fee-flow-count').textContent = state.batches.length === 0
        ? 'No batches added yet. The next batch is not included in these totals.'
        : totalsText(state.batches.length, comparison.futurePrice, result.comparison.holdValue);
      ranges.forEach((range, index) => {
        const refs = outcomeRefs[index];
        refs.eth.textContent = formatTokenQuantity(range.feeTokens.eth, 6) + ' ETH fees';
        refs.usdc.textContent = formatTokenQuantity(range.feeTokens.usdc, 2, 2) + ' USDC fees';
        refs.fee.textContent = usd(range.feeValue); showAmount($('fee-flow-kept-' + range.id), usd(range.feeValue)); refs.total.textContent = usd(range.total);
        refs.gap.textContent = signedUSD(range.netVsHolding); refs.change.textContent = signedUSD(range.dollarChange);
        refs.apply.disabled = range.feeValue > 1e9;
        refs.apply.title = range.feeValue > 1e9 ? 'This fee value exceeds the range lab’s supported input.' : '';
      });
      renderLedger(result.batches);
      if (state.enabled) keepRooms(next, domain, quote.lpFees);
    } catch (error) {
      valid = false; result = null;
      $('fee-flow-error').textContent = error.message;
      $('fee-flow-assumptions-summary').textContent = !comparison ? 'Check the shared starting setup'
        : invalidFields.length === 1
          ? invalidFields[0] === 'competition' ? 'Check other LPs’ starting capital' : 'Check trading volume'
          : invalidFields.length ? 'Check the next batch inputs' : 'Check the shared ranges or saved batches';
      $('fee-flow-competitor-capital').textContent = invalidFields.includes('competition')
        ? 'Check starting capital' : 'Next batch unavailable';
      $('fee-flow-competitor-capital').removeAttribute('title');
      $('fee-flow-competitor-bounds').textContent = '';
      $('fee-flow-assumptions').open = true;
      $('fee-flow-mechanism').textContent = ''; $('fee-flow-totals').hidden = true;
      $('fee-flow-source').classList.add('is-unseen');
      for (const refs of quoteRefs) { emptyCard(refs, 'Check inputs'); refs.split.classList.add('is-unseen'); }
      for (const id of ['a', 'b']) showAmount($('fee-flow-kept-' + id), '—');
      $('fee-flow-add').disabled = $('fee-flow-example').disabled = true;
      // Next-batch edits must not erase the batches already added. Recalculate
      // those using the shared setup; retain their inputs if that setup is invalid.
      let calculatedBatches = [];
      try { if (comparison) calculatedBatches = calculateFeeFlow(comparison, state).batches; }
      catch { /* The saved batch inputs remain inspectable without stale results. */ }
      renderLedger(calculatedBatches);
    }
  }
  function change() { touched = true; showStatus(''); onChange(); }
  for (const id of Object.values(fields)) $(id).addEventListener(id.includes('tier') || id.includes('protocol') ? 'change' : 'input', change);
  $('fee-flow-other-width').addEventListener('input', change);
  $('fee-flow-full-range').addEventListener('change', change);
  $('fee-flow-start').addEventListener('click', onStartingPrice);
  for (const [id, enabled] of [['width-balances-view', false], ['width-fees-view', true]]) {
    $(id).addEventListener('click', () => { state.enabled = enabled; change(); });
  }
  function add(batches) {
    state.batches.push(...batches); change();
    showStatus(addedText(batches.length));
    $('fee-flow-totals').classList.remove('fee-flow-added');
    requestAnimationFrame(() => $('fee-flow-totals').classList.add('fee-flow-added'));
  }
  $('fee-flow-add').addEventListener('click', () => {
    if (!valid || !result || $('fee-flow-add').disabled) return;
    add([{ price: comparison.futurePrice, ...nextInputs() }]);
  });
  $('fee-flow-example').addEventListener('click', () => {
    if (!valid || !result || $('fee-flow-example').disabled || state.batches.length) return;
    add([comparison.initialPrice, comparison.futurePrice].map(price => ({ price, ...nextInputs() })));
    $('fee-flow-add').focus({ preventScroll: true });
  });
  $('fee-flow-undo').addEventListener('click', () => { state.batches.pop(); change(); });
  $('fee-flow-clear').addEventListener('click', () => { state.batches = []; change(); });
  makeCards();
  return { restore, getState, isValid: () => valid,
    getCompetitorWidth: () => state.enabled ? nextInputs().competitorWidth : undefined,
    update(input, domain) { comparison = input; render(domain); } };
}
