import { readNumber } from '../lib/number-field.js';
import { initEconomics, economicsFields, optionalEconomics } from '../lib/lp-economics.js';
import { isFullModel, isRangeModel } from '../models/liquidity-models.js';
import { keepSetup } from '../lib/keep-setup.js';
import { createFeeContext } from '../lib/fee-context.js';
import { labFeedback } from '../lib/lab-feedback.js';
import { MODEL, DEFAULT_RANGE, LIMITS, calculateRange, comparisonRanges, explorerDomain, rangePreset, futurePricePreset, matchHoldingFees, upgradeRange } from '../models/cl-range-v2.js';
import { rangeHash } from '../lib/range-links.js';
import { centeredBounds } from '../models/range-width.js';
import { readSharedScenario, linkedLab } from '../lib/link-router.js';
import { rangeCSV } from '../lib/range-csv.js';
import { fmt, usd, besideHolding, holdingGap, percent, signedUSD, compactUSD } from '../lib/format.js';
import { moneyMetric } from '../lib/money-metric.js';
import { STATE_COPY, rangePriceLabels, assetAmounts } from '../lib/range-presentation.js';
import { rangeCardBlob } from '../lib/range-card.js';
import { downloadBlob } from '../lib/download.js';
import { validateExperimentDraft } from '../data/saved-experiments.js';
import { experimentOriginLabel } from '../lib/saved-experiments.js';
import { exactField } from '../lib/exact-field.js';
import { pickedPrice } from '../lib/price-slider.js';
import { showHoldingBand } from '../lib/holding-band.js';
import { labPrompt } from '../lib/lesson-arrival.js';
import { showLessonPrompt } from '../lib/lesson-landing.js';
import { onPhone } from '../lib/phone-order.js';
import { keepRoom } from '../lib/steady-lines.js';

// What the range does at one price, in words.
const stateNote = (price, { note }) => 'At ' + usd(price) + ', ' + note.charAt(0).toLowerCase() + note.slice(1);

export function initRangeLab({ navigation, arrival }) {
  const { selectLab } = navigation;
  const $ = (id) => document.getElementById(id);
  const fields = {
    investment: 'cl-investment', initialPrice: 'cl-start', futurePrice: 'cl-future',
    lowerPrice: 'cl-lower', upperPrice: 'cl-upper', fees: 'cl-fees', fullRangeFees: 'cl-full-fees', ...economicsFields('cl'),
  };
  const economics = initEconomics('cl');
  const feedback = labFeedback({ prefix: 'cl', fields, limits: LIMITS, optional: ['fees', 'fullRangeFees', ...optionalEconomics], range: true });
  const feeContext = createFeeContext('cl');
  // Fee fields show cents; the exact amounts are kept until the reader edits them.
  const exact = { fees: exactField($('cl-fees')), fullRangeFees: exactField($('cl-full-fees')) };
  $('cl-results').append(feeContext.element);
  let current = null;
  let domain = null;
  let source = null;
  let cardURL = null;
  let cardGeneration = 0;
  function syncSetup() {
    if (!onPhone.matches) $('cl-setup-details').open = true;
    else if (!$('cl-setup-details').contains(document.activeElement)) $('cl-setup-details').open = false;
  }
  onPhone.addEventListener('change', syncSetup);
  syncSetup();

  function readInputs() {
    return { feeMode: economics.mode.value, ...Object.fromEntries(Object.entries(fields).map(([key, id]) => {
      const empty = !$(id).value.trim();
      return [key, empty && ['fees', 'fullRangeFees', ...optionalEconomics].includes(key) ? 0 : exact[key] ? exact[key].read() : readNumber($(id))];
    })) };
  }
  function fillInputs(raw) {
    const input = upgradeRange(raw);
    economics.mode.value = input.feeMode; economics.sync();
    for (const [key, id] of Object.entries(fields)) {
      if (exact[key]) exact[key].fill(input[key]);
      else $(id).value = key === 'feeDays' && !input[key] ? '' : input[key];
    }
  }
  const sourceApplies = result => source && result.initialPrice === source.price && (!source.range || ['investment', 'lowerPrice', 'upperPrice'].every(key => result[key] === source.range[key]));
  function setText(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }
  function updateAllocation(prefix, share) {
    const eth = Math.max(0, Math.min(100, share));
    $('cl-' + prefix + '-allocation-eth').setAttribute('width', eth + '%');
    $('cl-' + prefix + '-eth-share').textContent = fmt(eth, 1) + '% ETH';
    $('cl-' + prefix + '-usdc-share').textContent = fmt(100 - eth, 1) + '% USDC';
    $('cl-' + prefix + '-allocation-title').textContent = fmt(eth, 1) + '% ETH and ' + fmt(100 - eth, 1) + '% USDC by asset value, excluding assumed cash fees.';
  }

  function rangeButtonInput(input, button) {
    if (!button.dataset.rangeCentered) return rangePreset(input, Number(button.dataset.rangeWidth));
    const preset = { ...input, ...centeredBounds(input.initialPrice, Number(button.dataset.rangeCentered)) };
    calculateRange(preset); // Disable a preset when the new bounds exceed input limits.
    return preset;
  }
  function renderPresets(result) {
    for (const button of document.querySelectorAll('[data-range-width], [data-range-centered]')) {
      try {
        const preset = rangeButtonInput(result, button);
        button.disabled = false;
        button.setAttribute('aria-pressed', String(preset.lowerPrice === result.lowerPrice && preset.upperPrice === result.upperPrice));
      } catch { button.disabled = true; button.setAttribute('aria-pressed', 'false'); }
    }
    for (const button of document.querySelectorAll('[data-range-price]')) {
      try {
        const preset = futurePricePreset(result, button.dataset.rangePrice);
        button.disabled = false;
        button.setAttribute('aria-pressed', String(preset.futurePrice === result.futurePrice));
      } catch { button.disabled = true; button.setAttribute('aria-pressed', 'false'); }
    }
  }
  function renderExplorer(result, updateDomain) {
    if (updateDomain || !domain) domain = explorerDomain(result);
    $('cl-explorer').min = domain.low;
    $('cl-explorer').max = domain.high;
    $('cl-explorer').value = result.futurePrice;
    $('cl-explorer').setAttribute('aria-valuetext', usd(result.futurePrice) + ', ' + STATE_COPY[result.state].title);
    $('cl-explorer-value').textContent = usd(result.futurePrice);
    showHoldingBand('cl', result, LIMITS.futurePrice, price => (price - domain.low) / (domain.high - domain.low));
    // What the range holds at this price, beside the control that moves it.
    setText('cl-explorer-holds', STATE_COPY[result.state].title + ' · ' + assetAmounts(result.pooled));
    $('cl-explorer-low').textContent = compactUSD(domain.low);
    $('cl-explorer-high').textContent = compactUSD(domain.high);
    // The figures under this line stay where they are in every state.
    keepRoom($('cl-state-note'), ...Object.values(STATE_COPY).map(copy => stateNote(domain.high, copy)));
  }
  function renderChart(result) {
    const includeReference = $('cl-reference').open;
    for (const id of ['cl-chart-full', 'cl-dot-full', 'cl-legend-full']) $(id).toggleAttribute('hidden', !includeReference);
    const { low, high } = domain;
    const prices = [...new Set([
      ...Array.from({ length: 110 }, (_, i) => low + (high - low) * i / 109),
      result.lowerPrice, result.upperPrice, result.initialPrice, result.futurePrice,
    ])].filter((price) => price >= low && price <= high).sort((a, b) => a - b);
    const rows = prices.map((futurePrice) => calculateRange({ ...result, futurePrice }));
    const top = rows.at(-1);
    const yMax = Math.max(top.holdValue, includeReference ? top.fullRange.lpValue : 0, top.lpValue) * 1.12;
    const bottom = rows[0];
    const yMin = Math.min(0, bottom.lpValue, includeReference ? bottom.fullRange.lpValue : 0) * 1.12;
    const x = (price) => 70 + (price - low) / (high - low) * 620;
    const y = (value) => 246 - (value - yMin) / (yMax - yMin) * 220;
    const path = (read) => rows.map((row, i) => (i ? 'L' : 'M') + x(row.futurePrice) + ',' + y(read(row))).join(' ');
    $('cl-chart-hold').setAttribute('d', path((row) => row.holdValue));
    $('cl-chart-full').setAttribute('d', path((row) => row.fullRange.lpValue));
    $('cl-chart-range').setAttribute('d', path((row) => row.lpValue));
    const lower = x(result.lowerPrice);
    const upper = x(result.upperPrice);
    $('cl-chart-band').setAttribute('x', lower);
    $('cl-chart-band').setAttribute('width', upper - lower);
    $('cl-chart-lower').setAttribute('d', 'M' + lower + ' 26V246');
    $('cl-chart-upper').setAttribute('d', 'M' + upper + ' 26V246');
    $('cl-chart-marker').setAttribute('d', 'M' + x(result.futurePrice) + ' 26V246');
    for (const [name, value] of [['hold', result.holdValue], ['full', result.fullRange.lpValue], ['range', result.lpValue]]) {
      $('cl-dot-' + name).setAttribute('cx', x(result.futurePrice));
      $('cl-dot-' + name).setAttribute('cy', y(value));
    }
    $('cl-y-high').textContent = compactUSD(yMax);
    $('cl-y-zero').textContent = compactUSD(yMin);
    $('cl-y-mid').textContent = compactUSD((yMax + yMin) / 2);
    $('cl-x-low').textContent = compactUSD(low);
    $('cl-x-mid').textContent = compactUSD((low + high) / 2);
    $('cl-x-high').textContent = compactUSD(high);
    $('cl-chart-title').textContent = 'At ' + usd(result.futurePrice) + ', holding the range’s starting tokens is ' + usd(result.holdValue) + ' and your position is ' + usd(result.lpValue) + (includeReference ? '. The v2-style 50/50 position is ' + usd(result.fullRange.lpValue) : '') + '.';
    $('cl-chart-note').textContent = 'Shaded band = your chosen range. Assumed cash fees stay fixed: range ' + usd(result.feeIncome) + (includeReference ? '; v2-style reference ' + usd(result.fullRangeFees) : '') + '. ' + (includeReference ? 'Both positions subtract ' : 'Your position subtracts ') + usd(result.costs) + ' assumed costs.';
  }
  function renderComparisons(result) {
    $('cl-comparisons').replaceChildren();
    for (const row of comparisonRanges(result)) {
      const tr = document.createElement('tr'); tr.setAttribute('role', 'row');
      if (row.futurePrice === result.futurePrice) tr.className = 'selected-scenario';
      const th = document.createElement('th'); th.scope = 'row'; th.setAttribute('role', 'rowheader');
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'scenario-row-button';
      button.textContent = usd(row.futurePrice) + (row.futurePrice === result.futurePrice ? ' · selected' : '');
      button.addEventListener('click', () => {
        const focused = document.activeElement === button;
        setFuturePrice(row.futurePrice);
        if (focused) $('cl-comparisons').querySelector('.selected-scenario button')?.focus({ preventScroll: true });
      });
      th.append(button); tr.append(th);
      for (const [label, text, style] of [
        ['Range status', STATE_COPY[row.state].title, 'muted'], ['Holding your starting tokens', usd(row.holdValue), ''], ['v2-style 50/50 position', usd(row.fullRange.lpValue), ''],
        ['Your position', usd(row.lpValue), ''], ['Difference vs holding', signedUSD(row.difference), row.difference >= 0 ? 'gain' : 'loss'],
      ]) {
        const td = document.createElement('td'); td.setAttribute('role', 'cell'); td.className = style;
        const name = document.createElement('span'); name.className = 'mobile-cell-label'; name.setAttribute('aria-hidden', 'true'); name.textContent = label;
        const amount = document.createElement('span'); amount.textContent = text; td.append(name, amount); tr.append(td);
      }
      $('cl-comparisons').append(tr);
    }
  }
  function render({ updateDomain = true } = {}) {
    $('cl-save-status').textContent = '';
    const input = readInputs();
    cardGeneration++;
    if (cardURL) { URL.revokeObjectURL(cardURL); cardURL = null; }
    $('cl-card-preview').hidden = true;
    $('cl-image-status').textContent = '';
    $('cl-share-wrap').hidden = true;
    $('cl-link-status').textContent = '';
    $('cl-link-status').hidden = true;
    const fieldError = feedback.validate(input);
    try {
      if (fieldError) throw new Error(fieldError);
      const result = calculateRange(input); current = result;
      feedback.result(result, STATE_COPY[result.state].title);
      $('cl-error').textContent = '';
      $('cl-results').hidden = false; $('cl-invalid').hidden = true;
      $('cl-starting-mix').hidden = false; $('cl-comparison-card').hidden = false;
      for (const id of ['cl-share', 'cl-export', 'cl-image', 'cl-save']) $(id).disabled = false;
      $('cl-close-setup').disabled = false;
      const copy = STATE_COPY[result.state];
      setText('cl-state', copy.title);
      $('cl-state').dataset.state = result.state;
      $('cl-state-note').textContent = stateNote(result.futurePrice, copy);
      const prices = rangePriceLabels(result.lowerPrice, result.upperPrice);
      $('cl-range-label').textContent = prices.lower + ' – ' + prices.upper;
      $('cl-setup-overview').textContent = usd(result.investment) + ' · ' + prices.lower + ' – ' + prices.upper;
      moneyMetric($('cl-hold-value'), result.holdValue);
      $('cl-hold-return').textContent = percent(result.holdReturn) + ' vs. investment';
      $('cl-held-note').textContent = assetAmounts(result.initial);
      moneyMetric($('cl-full-value'), result.fullRange.lpValue);
      $('cl-full-return').textContent = percent(result.fullRange.lpReturn) + ' vs. investment';
      $('cl-full-note').textContent = 'Starts 50/50 · ' + usd(result.fullRangeFees) + ' assumed fees · ' + usd(result.costs) + ' costs';
      moneyMetric($('cl-value'), result.lpValue);
      $('cl-return').textContent = percent(result.lpReturn) + ' vs. investment';
      $('cl-fees-note').textContent = 'Includes ' + usd(result.feeIncome) + ' assumed fees · ' + usd(result.costs) + ' costs';
      $('cl-gap').textContent = holdingGap(result.difference);
      $('cl-gap').className = besideHolding(result.difference) === 'behind' ? 'loss' : 'gain';
      const magnitude = Math.abs(result.difference);
      $('cl-verdict').textContent = magnitude < 0.005
        ? 'Your position and holding its starting tokens differ by less than half a cent under these assumptions.'
        : 'Your position finishes ' + usd(magnitude) + ' (' + fmt(Math.abs(result.differencePercent)) + '%) ' + (result.difference > 0 ? 'ahead of' : 'behind') + ' holding its starting tokens.';
      $('cl-verdict').className = 'scenario-verdict ' + (result.difference >= 0 ? 'gain' : 'loss');
      $('cl-initial-assets').textContent = assetAmounts(result.initial);
      $('cl-initial-note').textContent = result.initialState === 'inside'
        ? 'This mix is calculated from your range; it may differ from 50/50.'
        : 'Your starting price is at or outside the range, so the position starts in a single token.';
      $('cl-final-assets').textContent = assetAmounts(result.pooled);
      $('cl-asset-state').textContent = copy.assets;
      updateAllocation('initial', result.initialEthPercent);
      updateAllocation('final', result.finalEthPercent);
      $('cl-il').textContent = percent(result.impermanentLoss);
      moneyMetric($('cl-break-even'), result.breakEvenFees);
      feeContext.update(result);
      economics.update(result);
      $('cl-full-hold').textContent = usd(result.fullRange.holdValue);
      const targetTooHigh = result.feeMode === 'apr' ? result.breakEvenAPR > LIMITS.feeAPR.max : result.breakEvenFees > LIMITS.fees.max;
      $('cl-match-fees').disabled = targetTooHigh;
      $('cl-match-fees').textContent = targetTooHigh ? 'Above the supported fee input limit' : 'Match holding';
      $('cl-origin').textContent = sourceApplies(result) ? source.label : '';
      $('cl-origin').hidden = !$('cl-origin').textContent;
      renderPresets(result); renderExplorer(result, updateDomain); renderChart(result); renderComparisons(result);
    } catch (error) {
      current = null;
      renderPresets(input);
      if (Object.keys(economicsFields('cl')).some(key => $(fields[key]).getAttribute('aria-invalid') === 'true')) {
        $('cl-cost-details').open = true; $('cl-fee-details').open = true;
      }
      feedback.invalid(error.message);
      $('cl-setup-details').open = true;
      $('cl-close-setup').disabled = true;
      $('cl-results').hidden = true; $('cl-invalid').hidden = false;
      $('cl-starting-mix').hidden = true; $('cl-comparison-card').hidden = true; $('cl-origin').hidden = true;
      for (const id of ['cl-share', 'cl-export', 'cl-image', 'cl-save']) $(id).disabled = true;
      if (['fees', 'fullRangeFees'].some((key) => $(fields[key]).getAttribute('aria-invalid') === 'true')) $('cl-fee-details').open = true;
    }
  }
  function setFuturePrice(price, updateDomain = true) { $('cl-future').value = price; render({ updateDomain }); }
  for (const id of Object.values(fields)) $(id).addEventListener('input', () => render());
  economics.mode.addEventListener('change', () => render());
  $('cl-form').addEventListener('submit', (event) => { event.preventDefault(); render(); });
  $('cl-close-setup').addEventListener('click', () => {
    if (!current) return;
    $('cl-setup-details').open = false;
    $('cl-results').focus({ preventScroll: true });
    $('cl-results').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
  $('cl-explorer').addEventListener('input', () => setFuturePrice(pickedPrice(Number($('cl-explorer').value), domain), false));
  $('cl-reference').addEventListener('toggle', () => { if (current) renderChart(current); });
  $('cl-chart').addEventListener('click', (event) => {
    if (!current || !domain) return;
    const rect = $('cl-chart').getBoundingClientRect();
    const coordinate = (event.clientX - rect.left) / rect.width * 720;
    const fraction = Math.max(0, Math.min(1, (coordinate - 70) / 620));
    setFuturePrice(pickedPrice(domain.low + fraction * (domain.high - domain.low), domain), false);
  });
  for (const button of document.querySelectorAll('[data-range-width], [data-range-centered]')) button.addEventListener('click', () => {
    try { fillInputs(rangeButtonInput(readInputs(), button)); render(); }
    catch (error) { $('cl-error').textContent = error.message; }
  });
  for (const button of document.querySelectorAll('[data-range-price]')) button.addEventListener('click', () => {
    try { fillInputs(futurePricePreset(readInputs(), button.dataset.rangePrice)); render(); }
    catch (error) { $('cl-error').textContent = error.message; }
  });
  $('cl-match-fees').addEventListener('click', () => {
    try { fillInputs(matchHoldingFees(readInputs())); render(); $('cl-fee-details').open = true; }
    catch (error) { $('cl-error').textContent = error.message; }
  });
  // A lesson's note asks about the example its link opened. It stays while the
  // reader explores that example and goes when they load a different one.
  const leaveLesson = () => { $('cl-lesson-prompt').hidden = true; };
  $('cl-reset').addEventListener('click', () => {
    leaveLesson();
    source = null; fillInputs(DEFAULT_RANGE); render();
    if (isRangeModel(new URLSearchParams(location.hash.replace(/^#/, '')).get('scenario'))) history.replaceState(null, '', location.pathname + location.search + '#range-lab');
  });
  $('cl-share').addEventListener('click', async () => {
    if (!current) return;
    const url = new URL(location.pathname, location.origin); url.hash = rangeHash(current);
    $('cl-share-url').value = url.href; $('cl-share-wrap').hidden = false;
    try {
      await navigator.clipboard.writeText(url.href);
      $('cl-share-status').textContent = 'Setup link copied. It includes the range, fee mode, duration, costs and model version.';
    } catch {
      $('cl-share-status').textContent = 'Copy the link below to share this range scenario.';
      $('cl-share-url').focus(); $('cl-share-url').select();
    }
  });
  $('cl-export').addEventListener('click', () => {
    if (current) downloadBlob(new Blob([rangeCSV(current)], { type: 'text/csv;charset=utf-8' }), 'teren-range-scenarios-cl-range-v2.csv');
  });
  $('cl-image').addEventListener('click', async () => {
    if (!current) return;
    const generation = cardGeneration;
    $('cl-image-status').textContent = 'Creating your range card…';
    try {
      const blob = await rangeCardBlob(current, new URL(location.pathname, location.origin).href);
      if (generation !== cardGeneration) return;
      if (cardURL) URL.revokeObjectURL(cardURL);
      cardURL = URL.createObjectURL(blob);
      $('cl-card-image').src = cardURL; $('cl-image-download').href = cardURL;
      $('cl-card-preview').hidden = false; $('cl-card-preview').open = true;
      $('cl-image-status').textContent = 'Your card is ready below. Use the scenario link or CSV to reproduce exact inputs.';
    } catch (error) { if (generation === cardGeneration) $('cl-image-status').textContent = error.message; }
  });
  function setRangeStartingPrice(price, label, origin = null) {
    const investment = current?.investment ?? DEFAULT_RANGE.investment;
    const input = upgradeRange({
      investment, initialPrice: price, futurePrice: Math.min(LIMITS.futurePrice.max, price * 1.05),
      lowerPrice: Math.max(LIMITS.lowerPrice.min, price * 0.9), upperPrice: Math.min(LIMITS.upperPrice.max, price * 1.1),
      fees: 0, fullRangeFees: 0,
    });
    calculateRange(input);
    leaveLesson();
    source = { price, label, origin }; fillInputs(input); render();
    keeping.own();
    selectLab('range', { scroll: true });
  }
  function loadShared() {
    const model = new URLSearchParams(location.hash.replace(/^#/, '')).get('scenario');
    if (model && !isRangeModel(model)) { render(); return; }
    try {
      const shared = readSharedScenario(location.hash);
      if (isRangeModel(shared?.model)) { source = null; fillInputs(shared.scenario); }
      render();
      if (shared) { $('cl-link-status').textContent = 'Shared range scenario loaded. Your saved swap sandbox is unchanged.'; $('cl-link-status').hidden = false; }
      return isRangeModel(shared?.model);
    } catch (error) {
      source = null; fillInputs(DEFAULT_RANGE); render();
      $('cl-link-status').textContent = error.message + ' Showing the default range scenario.';
      $('cl-link-status').hidden = false;
    }
  }
  fillInputs(DEFAULT_RANGE);
  // Only some range examples carry a question beside the price slider.
  const opened = loadShared();
  const prompt = opened && current && arrival?.lab === 'range' ? labPrompt(arrival.lesson, current) : null;
  if (prompt) showLessonPrompt($('cl-lesson-prompt'), prompt, $('cl-standing'));
  const keeping = keepSetup({ model: MODEL, hash: () => current ? rangeHash(current) : '', draft: getExperimentDraft,
    status: $('cl-storage') });
  const restoreLocation = () => { loadShared(); if (linkedLab(location.hash) === 'range') keeping.opened(); };
  window.addEventListener('hashchange', () => { leaveLesson(); restoreLocation(); });

  function openScenario(input, label, origin) {
    const result = calculateRange(upgradeRange(input));
    leaveLesson();
    source = { price: result.initialPrice, label, origin, range: { investment: result.investment, lowerPrice: result.lowerPrice, upperPrice: result.upperPrice } };
    fillInputs(result); render();
  }
  function setScenario(input, label, origin = null, { navigate = true } = {}) {
    openScenario(input, label, origin);
    keeping.own();
    if (navigate) selectLab('range', { scroll: true });
  }

  function getExperimentDraft() {
    if (!current) return null;
    return validateExperimentDraft({ model: MODEL, inputs: current, origin: sourceApplies(current) ? source.origin : null });
  }
  function openDraft(entry) {
    const draft = validateExperimentDraft(entry);
    if (!isRangeModel(draft.model)) throw new Error('Choose a range experiment for this lab.');
    openScenario(draft.inputs, experimentOriginLabel(draft.origin, MODEL), draft.origin);
  }
  function restoreExperimentDraft(entry, options) { openDraft(entry); keeping.opened(options); }
  function setExperiment(entry) {
    openDraft(entry);
    keeping.own();
    selectLab('range', { scroll: true });
    if (onPhone.matches) $('cl-setup-details').open = false;
    $('cl-save-status').textContent = 'Opened “' + entry.name + '” as a working copy. Save again to keep a variation.';
  }
  for (const event of ['input', 'change', 'click']) $('range-lab').addEventListener(event, () => keeping.changed());
  return { setStartingPrice: setRangeStartingPrice, setScenario, getExperimentDraft, isLessonExample: keeping.isLessonExample, restoreExperimentDraft, setExperiment, restoreLocation };
}
