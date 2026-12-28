import { readNumber } from '../lib/number-field.js';
import { followSetup, LINKED_SETUP } from '../lib/setup-address.js';
import { calculateWidthComparison, centeredBounds, DEFAULT_WIDTHS, WIDTH_LIMITS, WIDTH_MODEL, widthPriceDomain } from '../models/range-width.js';
import { isWidthHash } from '../lib/width-links.js';
import { widthFlowHash, widthFlowFromHash } from '../lib/width-flow-links.js';
import { FEE_FLOW_MODEL, DEFAULT_FEE_FLOW } from '../models/range-fee-flow-v2.js';
import { readWidthDraft, saveWidthDraft } from '../data/width-draft.js';
import { saveExperimentLocation } from '../data/experiment-location.js';
import { moneyMetric } from '../lib/money-metric.js';
import { assetAmounts, priceFromStart, rangePriceLabels, STATE_COPY } from '../lib/range-presentation.js';
import { compactUSD, fmt, signedUSD, usd, formatTokenQuantity } from '../lib/format.js';
import { feesPrompt } from '../lib/lesson-arrival.js';
import { showLessonPrompt } from '../lib/lesson-landing.js';
import { phoneOrder } from '../lib/phone-order.js';
import { keepRoom } from '../lib/steady-lines.js';

const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};

const roomy = (line, tag) => {
  const room = node(tag, undefined, 'steady-line');
  room.append(line);
  return room;
};
const ethText = range => formatTokenQuantity(range.pooled.eth, 5) + ' ETH';
const usdcText = range => formatTokenQuantity(range.pooled.usdc, 2, 2) + ' USDC';

export function initWidthComparison({ rangeLab, feeFlow, arrival }) {
  const $ = id => document.getElementById(id);
  const fields = { investment: 'width-capital', initialPrice: 'width-start', futurePrice: 'width-price', widthA: 'width-a', widthB: 'width-b' };
  const saved = readWidthDraft();
  const references = new Map();
  let current = null, domain = null, example = false;
  const KEPT = 'Comparison kept in this browser. Share the link to reopen it elsewhere.';
  function fill(input) {
    for (const [key, id] of Object.entries(fields)) $(id).value = input[key];
  }
  function read() {
    return Object.fromEntries(Object.entries(fields).map(([key, id]) => [key, readNumber($(id))]));
  }
  function validateFields(input) {
    const invalidFields = [];
    for (const [key, id] of Object.entries(fields)) {
      const { min, max, label } = WIDTH_LIMITS[key];
      const invalid = !Number.isFinite(input[key]) || input[key] < min || input[key] > max;
      $(id).setAttribute('aria-invalid', String(invalid));
      $(id + '-error').hidden = !invalid;
      $(id + '-error').textContent = invalid ? label + ' must be between ' + fmt(min, min < 1 ? 2 : 0) + ' and ' + fmt(max, 0) + '.' : '';
      if (invalid) invalidFields.push(key);
    }
    return invalidFields;
  }
  function makeCards() {
    const cards = ['a', 'b'].map(id => {
      const card = node('article', undefined, 'width-result'); card.dataset.range = id;
      const refs = {};
      card.append(node('h3', 'Range ' + id.toUpperCase()));
      refs.bounds = node('p', '', 'width-result-bounds'); refs.state = node('p', '', 'width-result-state');
      const mix = node('div', undefined, 'width-mix'); mix.setAttribute('role', 'img'); refs.mix = mix;
      refs.ethBar = node('span', undefined, 'width-eth'); mix.append(refs.ethBar, node('span', undefined, 'width-usdc'));
      const tokens = node('p', undefined, 'width-token-key');
      for (const token of ['eth', 'usdc']) {
        const label = node('span'), swatch = node('i', undefined, 'allocation-swatch allocation-swatch-' + token);
        swatch.setAttribute('aria-hidden', 'true'); refs[token] = node('span'); label.append(swatch, roomy(refs[token], 'span')); tokens.append(label);
      }
      const metrics = node('dl');
      for (const [key, label] of [['principal', 'Principal now'], ['change', 'Change from the start'], ['fees', 'Fees to match holding']]) {
        const row = node('div'); refs[key] = node('span'); const amount = node('dd'); amount.append(roomy(refs[key], 'span')); row.append(node('dt', label), amount);
        if (key === 'fees') { refs.feeNote = node('span', ''); const note = node('dd', undefined, 'fine-print'); note.append(roomy(refs.feeNote, 'span')); row.append(note); }
        metrics.append(row);
      }
      const apply = node('button', 'Open ' + id.toUpperCase() + ' in range lab →', 'button secondary'); apply.type = 'button'; apply.dataset.widthApply = id;
      apply.addEventListener('click', () => {
        if (!current) return;
        const range = current.ranges.find(range => range.id === id);
        rangeLab.setScenario(range, 'Controlled width comparison · range ' + id.toUpperCase() + '. Shared 50/50 starting basket; zero assumed fees.', null, { navigate: false });
        location.hash = '#range-lab';
      });
      card.append(refs.bounds, refs.state, mix, tokens, metrics, apply);
      references.set(id, refs); return card;
    });
    $('width-cards').replaceChildren(...cards);
  }
  function renderBands() {
    const x = price => 70 + (price - domain.low) / (domain.high - domain.low) * 500;
    const otherWidth = feeFlow.getCompetitorWidth();
    const showOthers = otherWidth !== undefined;
    const bottom = showOthers ? 164 : 114;
    $('width-bands').setAttribute('viewBox', '0 0 600 ' + (showOthers ? 200 : 150));
    $('width-competitors').setAttribute('visibility', showOthers ? 'visible' : 'hidden');
    if (showOthers) {
      const bounds = otherWidth === null ? { lowerPrice: domain.low, upperPrice: domain.high }
        : centeredBounds(current.initialPrice, otherWidth);
      $('width-band-others').setAttribute('x', x(bounds.lowerPrice));
      $('width-band-others').setAttribute('width', Math.max(1, x(bounds.upperPrice) - x(bounds.lowerPrice)));
    }
    for (const range of current.ranges) {
      const band = $('width-band-' + range.id);
      band.setAttribute('x', x(range.lowerPrice));
      band.setAttribute('width', Math.max(1, x(range.upperPrice) - x(range.lowerPrice)));
    }
    for (const [id, price] of [['start', current.initialPrice], ['price', current.futurePrice]]) {
      $('width-' + id + '-marker').setAttribute('d', 'M' + x(price) + ' 12V' + bottom);
    }
    for (const id of ['width-scale-low', 'width-scale-high']) $(id).setAttribute('y', bottom + 24);
    $('width-scale-low').textContent = compactUSD(domain.low); $('width-scale-high').textContent = compactUSD(domain.high);
    $('width-bands-title').textContent = 'At ETH ' + usd(current.futurePrice) + ': A is ' + STATE_COPY[current.ranges[0].state].title.toLowerCase()
      + '; B is ' + STATE_COPY[current.ranges[1].state].title.toLowerCase()
      + (showOthers ? '; other LPs use ' + (otherWidth === null ? 'the full range' : fmt(otherWidth, 2) + '% width') : '')
      + '. All visible ranges use the same price scale.';
  }
  function renderGapChart() {
    if (!current || !$('width-chart-details').open) return;
    const prices = [...new Set([...Array.from({ length: 90 }, (_, index) => domain.low + (domain.high - domain.low) * index / 89),
      current.initialPrice, current.futurePrice, ...current.ranges.flatMap(range => [range.lowerPrice, range.upperPrice])])].sort((a, b) => a - b);
    const samples = prices.map(futurePrice => calculateWidthComparison({ ...current, futurePrice }));
    const low = Math.min(-.01, ...samples.flatMap(sample => sample.ranges.map(range => range.difference))) * 1.1;
    const x = price => 105 + (price - domain.low) / (domain.high - domain.low) * 465;
    const y = value => 28 + value / low * 152;
    current.ranges.forEach((range, index) => {
      $('width-gap-' + range.id).setAttribute('d', samples.map((sample, i) => (i ? 'L' : 'M') + x(sample.futurePrice) + ' ' + y(sample.ranges[index].difference)).join(' '));
      $('width-gap-dot-' + range.id).setAttribute('cx', x(current.futurePrice));
      $('width-gap-dot-' + range.id).setAttribute('cy', y(range.difference));
    });
    $('width-gap-min').textContent = compactUSD(low);
    $('width-gap-low').textContent = compactUSD(domain.low); $('width-gap-high').textContent = compactUSD(domain.high);
    $('width-gap-title').textContent = 'At ETH ' + usd(current.futurePrice) + ', principal minus holding: A ' + signedUSD(current.ranges[0].difference)
      + '; B ' + signedUSD(current.ranges[1].difference) + '. Each point is a separate hypothetical endpoint before fees.';
  }
  // Each line keeps the room of what it says at the ends of the slider, where it is longest.
  let kept = '';
  const noteText = range => fmt(100 * range.breakEvenFees / current.investment, 2) + '% of starting capital';
  function keepRooms() {
    const fees = Boolean(feeFlow.getState()?.enabled);
    const setup = JSON.stringify([fees, current.investment, current.initialPrice, current.widthA, current.widthB, domain]);
    if (setup === kept) return;
    kept = setup;
    const ends = [domain.low, domain.high].map(futurePrice => calculateWidthComparison({ ...current, futurePrice }));
    if (!fees) keepRoom($('width-current'), ...ends.map(end => priceFromStart(end.futurePrice, current.initialPrice)));
    current.ranges.forEach((range, index) => {
      const refs = references.get(range.id), at = ends.map(end => end.ranges[index]), room = (line, texts) => keepRoom(line, ...new Set(texts));
      const shown = (value, signed) => { const probe = node('span'); moneyMetric(probe, value, signed); return probe.textContent; };
      room(refs.eth, at.map(ethText)); room(refs.usdc, at.map(usdcText));
      room(refs.principal, at.map(end => shown(end.lpValue))); room(refs.change, at.map(end => shown(end.lpValue - current.investment, true)));
      room(refs.fees, at.map(end => shown(end.breakEvenFees))); room(refs.feeNote, at.map(noteText));
    });
  }
  function render({ persist = false, updateDomain = true } = {}) {
    const input = read(), invalidFields = validateFields(input);
    const invalidStart = invalidFields.some(key => key === 'investment' || key === 'initialPrice');
    $('width-setup-label').textContent = invalidStart ? 'Check capital and starting price'
      : usd(input.investment) + ' each · ETH ' + usd(input.initialPrice);
    $('width-share-result').hidden = true;
    try {
      current = calculateWidthComparison(input);
      if (!domain || updateDomain) {
        domain = widthPriceDomain(input);
        const otherWidth = feeFlow.getCompetitorWidth();
        if (otherWidth != null) {
          const bounds = centeredBounds(input.initialPrice, otherWidth);
          domain.low = Math.min(domain.low, bounds.lowerPrice * .9);
          domain.high = Math.max(domain.high, bounds.upperPrice * 1.1);
        }
      }
      $('width-error').textContent = ''; $('width-results').hidden = false;
      $('width-share').disabled = false;
      $('width-inputs-overview').textContent = 'A ' + fmt(current.widthA, 2) + '% · B ' + fmt(current.widthB, 2) + '% · ' + usd(current.investment) + ' each';
      $('width-starting-tokens').textContent = 'Both start with ' + assetAmounts(current.initial) + '.';
      $('width-current').textContent = priceFromStart(current.futurePrice, current.initialPrice);
      keepRooms();
      const slider = $('width-price-slider');
      slider.value = 1000 * (current.futurePrice - domain.low) / (domain.high - domain.low);
      slider.setAttribute('aria-valuetext', $('width-current').textContent);
      const shortcuts = { start: current.initialPrice };
      for (const range of current.ranges) {
        shortcuts[range.id + '-lower'] = range.lowerPrice; shortcuts[range.id + '-upper'] = range.upperPrice;
        const refs = references.get(range.id), labels = rangePriceLabels(range.lowerPrice, range.upperPrice);
        refs.bounds.textContent = labels.lower + ' – ' + labels.upper;
        refs.state.textContent = STATE_COPY[range.state].title;
        const share = Math.min(100, Math.max(0, range.finalEthPercent));
        refs.ethBar.style.width = share + '%';
        refs.mix.setAttribute('aria-label', 'Current principal value: ' + fmt(share, 1) + '% ETH and ' + fmt(100 - share, 1) + '% USDC');
        refs.eth.textContent = ethText(range);
        refs.usdc.textContent = usdcText(range);
        moneyMetric(refs.principal, range.lpValue);
        moneyMetric(refs.change, range.lpValue - current.investment, true);
        moneyMetric(refs.fees, range.breakEvenFees);
        refs.feeNote.textContent = noteText(range);
      }
      for (const button of $('width-price-shortcuts').children) {
        button.dataset.price = shortcuts[button.dataset.widthPrice];
        button.setAttribute('aria-pressed', String(current.futurePrice === shortcuts[button.dataset.widthPrice]));
      }
      $('width-holding').textContent = 'Holding the shared starting tokens: ' + usd(current.holdValue) + '. Both results exclude fees.';
      const [a, b] = current.ranges;
      const gap = Math.abs(a.breakEvenFees - b.breakEvenFees);
      $('width-takeaway').textContent = current.widthA === current.widthB
        ? 'The widths are equal, so the two positions have the same tokens and outcome.'
        : current.futurePrice === current.initialPrice
          ? 'Both begin with the same value. Move the price to see how width changes their token balances.'
          : 'Range ' + (a.width < b.width ? 'A' : 'B') + ' is narrower and exchanges its starting tokens over a smaller price span. '
            + (gap < .005 ? 'Their fee targets are less than half a cent apart at this price.'
              : 'It needs ' + usd(gap) + ' more fees to match holding at this price.');
      renderBands(); renderGapChart();
      feeFlow.update(current, domain);
      $('width-share').disabled = !feeFlow.isValid();
      $('width-fee-invalid').textContent = feeFlow.isValid() ? '' : 'Check the Follow the fees inputs before saving or sharing this comparison.';
      if (!feeFlow.isValid()) $('width-save-status').textContent = '';
      else if (example) $('width-save-status').textContent = 'Lesson setup. Copy a link to keep your changes.';
      if (persist && feeFlow.isValid()) {
        const flow = feeFlow.getState();
        // The message goes with the first change. Its room stays, so the slider below it does too.
        $('width-notice').style.visibility = 'hidden';
        if (isWidthHash(location.hash)) {
          const hash = widthFlowHash(current, flow);
          // Switching between Compare widths and Follow the fees gives the
          // same example a fresh history entry. Keep it separate on reload too.
          if (example && history.state?.terenLessonLab !== 'fees') history.replaceState({ ...history.state, terenLessonLab: 'fees' }, '');
          followSetup(hash);
          if (!example) saveExperimentLocation(flow ? FEE_FLOW_MODEL : WIDTH_MODEL, hash);
        }
        // The lesson's comparison follows its link without replacing the reader's batches.
        if (example) return;
        const savedOK = saveWidthDraft(current, undefined, flow);
        saved.inputs = input; saved.status = savedOK ? 'saved' : 'unavailable';
        $('width-save-status').textContent = savedOK ? KEPT : 'This browser could not save the comparison. Use the share link to keep it.';
      }
    } catch (error) {
      current = null; feeFlow.update(null); $('width-inputs').open = true;
      $('width-error').textContent = invalidFields.length ? '' : error.message;
      $('width-inputs-overview').textContent = invalidFields.length ? 'Check the highlighted inputs' : 'Comparison unavailable';
      $('width-save-status').textContent = '';
      $('width-results').hidden = true; $('width-share').disabled = true;
      $('width-starting-tokens').textContent = 'Correct the highlighted inputs to compare the positions.';
      if (invalidStart) $('width-setup').open = true;
    }
  }
  $('width-form').addEventListener('submit', event => event.preventDefault());
  for (const id of Object.values(fields)) $(id).addEventListener('input', () => render({ persist: true }));
  $('width-price-slider').addEventListener('input', () => {
    $('width-price').value = domain.low + Number($('width-price-slider').value) / 1000 * (domain.high - domain.low);
    render({ persist: true, updateDomain: false });
  });
  $('width-price-shortcuts').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) { $('width-price').value = button.dataset.price; render({ persist: true, updateDomain: false }); }
  });
  $('width-chart-details').addEventListener('toggle', renderGapChart);
  // A lesson's note asks about the comparison its link opened. It goes when the reader loads another one.
  const leaveLesson = () => { $('fee-flow-lesson-prompt').hidden = true; };
  $('width-reset').addEventListener('click', () => { leaveLesson(); feeFlow.restore(null); fill(DEFAULT_WIDTHS); render({ persist: true }); });
  $('width-share').addEventListener('click', async () => {
    if (!current || !feeFlow.isValid()) return;
    const url = new URL(location.pathname, location.origin); url.hash = widthFlowHash(current, feeFlow.getState());
    $('width-share-url').value = url.href; $('width-share-result').hidden = false;
    try { await navigator.clipboard.writeText(url.href); $('width-share-status').textContent = 'Comparison link copied.'; }
    catch { $('width-share-status').textContent = 'Copy this link to keep both widths and the shared assumptions.'; $('width-share-url').focus(); $('width-share-url').select(); }
  });
  // Home's link and a reload name the comparison this browser already has.
  function isKept({ inputs, flow }) {
    const own = readWidthDraft();
    return own.status === 'saved' && JSON.stringify([own.inputs, own.flow ?? null]) === JSON.stringify([inputs, flow ?? null]);
  }
  function restore() {
    if (!isWidthHash(location.hash)) return;
    $('width-notice').style.visibility = '';
    try {
      const parsed = widthFlowFromHash(location.hash), shared = parsed.inputs;
      if (shared) {
        example = history.state?.terenLessonLab === 'fees';
        feeFlow.restore(parsed.flow);
      } else if (['#follow-fees', '#fee-mechanics'].includes(location.hash)) feeFlow.restore({ ...(feeFlow.getState() || DEFAULT_FEE_FLOW), enabled: true });
      fill(shared || current || saved.inputs || DEFAULT_WIDTHS); render();
      if (shared && !example) $('width-save-status').textContent = isKept(parsed) ? KEPT : LINKED_SETUP;
      $('width-notice').textContent = shared ? ''
        : saved.status === 'invalid' ? 'The previous local comparison could not be read. Showing the default setup; editing it will replace that local copy.'
          : saved.status === 'unavailable' ? 'Local storage is unavailable. You can still explore and share a link.' : '';
    } catch (error) {
      feeFlow.restore(null); fill(DEFAULT_WIDTHS); $('width-save-status').textContent = ''; render(); $('width-notice').textContent = error.message + ' Showing the default setup.';
    }
  }
  feeFlow.restore(saved.flow || null);
  phoneOrder([[$('width-holding'), $('width-cards')]]);
  makeCards(); fill(saved.inputs || DEFAULT_WIDTHS); render();
  window.addEventListener('hashchange', () => { leaveLesson(); restore(); }); restore();
  // Arriving from Fee tiers and APR: the batch settings open, the prompt sits above them, and the page lands there.
  const prompt = arrival?.lab === 'fees' && current && feeFlow.getState()?.enabled && isWidthHash(location.hash) ? feesPrompt(arrival.lesson) : null;
  if (prompt) {
    $('fee-flow-assumptions').open = true;
    showLessonPrompt($('fee-flow-lesson-prompt'), prompt, document.querySelector('#fee-flow-assumptions .fee-flow-settings'));
  }
  return {
    saveFees: () => render({ persist: true }),
    atStartingPrice() {
      if (!current) return;
      $('width-price').value = current.initialPrice;
      render({ persist: true });
    },
  };
}
