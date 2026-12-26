import { readNumber } from '../lib/number-field.js';
import { initEconomics, economicsFields, optionalEconomics } from '../lib/lp-economics.js';
import { isFullModel, isRangeModel } from '../models/liquidity-models.js';
import { keepSetup } from '../lib/keep-setup.js';
import { createFeeContext } from '../lib/fee-context.js';
import { labFeedback } from '../lib/lab-feedback.js';
import { MODEL, DEFAULT_SCENARIO, LIMITS, validateScenario, calculateScenario, comparisonScenarios, upgradeScenario, experimentScenario } from '../models/cp50-v2.js';
import { scenarioHash } from '../lib/scenario-links.js';
import { readSharedScenario, linkedLab } from '../lib/link-router.js';
import { scenarioCSV } from '../lib/scenario-csv.js';
import { fmt, usd, signedUSD, besideHolding, holdingGap, percent, compactUSD } from '../lib/format.js';
import { moneyMetric } from '../lib/money-metric.js';
import { downloadBlob } from '../lib/download.js';
import { resultCardBlob } from '../lib/result-card.js';
import { validateExperimentDraft } from '../data/saved-experiments.js';
import { experimentOriginLabel } from '../lib/saved-experiments.js';
import { exactField } from '../lib/exact-field.js';
import { SLIDER_STEPS, sliderSpan, priceAt, positionOf, shareOf } from '../lib/price-slider.js';
import { showHoldingBand } from '../lib/holding-band.js';
import { labPrompt } from '../lib/lesson-arrival.js';
import { showLessonPrompt } from '../lib/lesson-landing.js';
import { onPhone, phoneOrder } from '../lib/phone-order.js';

export function initFullRangeLab({ navigation, arrival }) {
  const { selectLab } = navigation;
  const $ = (id) => document.getElementById(id);
  const fields = { investment: 'scenario-investment', initialPrice: 'scenario-start', futurePrice: 'scenario-future', fees: 'scenario-fees', ...economicsFields('scenario') };
  const economics = initEconomics('scenario');
  const feedback = labFeedback({ prefix: 'scenario', fields, limits: LIMITS, optional: ['fees', ...optionalEconomics], invested: true });
  const feeContext = createFeeContext('scenario');
  // The fee field shows cents; the exact amount is kept until the reader edits it.
  const exactFees = exactField($('scenario-fees'));
  $('scenario-results').append(feeContext.element);
  let current = null;
  // Lesson 5 asks at which prices a match holds.
  let asksForPrices = false;
  let startingSource = null;
  let cardURL = null;
  let cardGeneration = 0;
  // On a phone the setup is one row above the results, which the reader opens to edit.
  function syncSetup() {
    if (!onPhone.matches) $('scenario-controls').open = true;
    else if (!$('scenario-controls').contains(document.activeElement)) $('scenario-controls').open = false;
  }
  onPhone.addEventListener('change', syncSetup);
  syncSetup();

  function readInputs() {
    return { feeMode: economics.mode.value, ...Object.fromEntries(Object.entries(fields).map(([key, id]) => [key, ['fees', ...optionalEconomics].includes(key) && !$(id).value.trim() ? 0 : key === 'fees' ? exactFees.read() : readNumber($(id))])) };
  }

  // What “Match holding” was pressed for: everything but the price it lets the reader move.
  let matchedSetup = null;
  const setupBesidePrice = inputs => JSON.stringify({ ...inputs, futurePrice: null });

  function fillInputs(input) {
    matchedSetup = null;
    const scenario = upgradeScenario(input);
    economics.mode.value = scenario.feeMode;
    economics.sync();
    for (const [key, id] of Object.entries(fields)) {
      if (key === 'fees') exactFees.fill(scenario[key]);
      else $(id).value = key === 'feeDays' && !scenario[key] ? '' : scenario[key];
    }
  }

  // The narrow result cards on a phone say “vs. investment”, as the range lab does.
  function showReturn(node, value) {
    const initial = Object.assign(document.createElement('span'), { className: 'wide-only', textContent: 'initial ' });
    node.replaceChildren(percent(value) + ' vs. ', initial, 'investment');
  }

  function renderChart(result) {
    const { ratio, investment, initialPrice, feeIncome, costs } = result;
    const lo = Math.max(LIMITS.futurePrice.min / initialPrice, Math.min(0.25, ratio * 0.8));
    const hi = Math.min(LIMITS.futurePrice.max / initialPrice, Math.max(4, ratio * 1.2));
    const ymax = Math.max(investment * (1 + hi) / 2, investment * Math.sqrt(hi) + feeIncome - costs) * 1.12;
    const ymin = Math.min(0, investment * Math.sqrt(lo) + feeIncome - costs) * 1.12;
    const x = (r) => 60 + (r - lo) / (hi - lo) * 530;
    const y = (value) => 208 - (value - ymin) / (ymax - ymin) * 180;
    const ratios = Array.from({ length: 100 }, (_, i) => lo + (hi - lo) * i / 99);
    const path = (getValue) => ratios.map((r, i) => `${i ? 'L' : 'M'}${x(r)},${y(getValue(r))}`).join(' ');
    $('scenario-hold-path').setAttribute('d', path((r) => investment * (1 + r) / 2));
    $('scenario-lp-path').setAttribute('d', path((r) => investment * Math.sqrt(r) + feeIncome - costs));
    $('scenario-chart-marker').setAttribute('d', `M${x(ratio)} 26V208`);
    for (const [id, value] of [['scenario-hold-dot', result.holdValue], ['scenario-lp-dot', result.lpValue]]) {
      $(id).setAttribute('cx', x(ratio));
      $(id).setAttribute('cy', y(value));
    }
    for (const [id, value, yy] of [['scenario-y-high', ymax, 32], ['scenario-y-mid', (ymax + ymin) / 2, 122], ['scenario-y-zero', ymin, 212]]) {
      $(id).textContent = compactUSD(value);
      $(id).setAttribute('y', yy);
    }
    $('scenario-x-low').textContent = compactUSD(lo * initialPrice);
    $('scenario-x-high').textContent = compactUSD(hi * initialPrice);
    $('scenario-chart-title').textContent = `Holding and position values as ETH price changes. At ${usd(result.futurePrice)}, holding is ${usd(result.holdValue)}, your position after fees & costs is ${usd(result.lpValue)}.`;
    $('scenario-chart-note').textContent = `${usd(feeIncome)} assumed fees and ${usd(costs)} costs stay fixed across this chart. Each price is a separate endpoint, not a simulated path.`;
  }

  function renderTable(result) {
    $('scenario-comparisons').replaceChildren();
    for (const comparison of comparisonScenarios(result)) {
      const row = document.createElement('tr'); row.setAttribute('role', 'row');
      const selected = comparison.futurePrice === result.futurePrice;
      if (selected) row.className = 'selected-scenario';
      const priceCell = document.createElement('th');
      priceCell.scope = 'row'; priceCell.setAttribute('role', 'rowheader');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'scenario-row-button';
      button.textContent = `${usd(comparison.futurePrice)} · ${percent((comparison.ratio - 1) * 100)}${selected ? ' · selected' : ''}`;
      button.addEventListener('click', () => {
        const focused = document.activeElement === button;
        $('scenario-future').value = comparison.futurePrice; render();
        if (focused) $('scenario-comparisons').querySelector('.selected-scenario button')?.focus({ preventScroll: true });
      });
      priceCell.append(button);
      row.append(priceCell);
      for (const [label, value, className] of [
        ['Holding', usd(comparison.holdValue), ''], ['Your position after fees & costs', usd(comparison.lpValue), ''],
        ['Difference vs holding', signedUSD(comparison.difference), comparison.difference >= 0 ? 'gain' : 'loss'],
        ['Impermanent loss before fees', percent(comparison.impermanentLoss), 'muted'],
      ]) {
        const cell = document.createElement('td');
        cell.setAttribute('role', 'cell');
        const name = document.createElement('span'); name.className = 'mobile-cell-label'; name.setAttribute('aria-hidden', 'true'); name.textContent = label;
        const amount = document.createElement('span'); amount.textContent = value;
        cell.append(name, amount);
        cell.className = className;
        row.append(cell);
      }
      $('scenario-comparisons').append(row);
    }
  }

  // The slider beside the token amounts moves the same price as the field. Each
  // position is another ending price: nothing is traded and no fees are earned.
  function renderExplorer(result) {
    const span = sliderSpan(result.initialPrice, LIMITS.futurePrice), change = (result.ratio - 1) * 100;
    // The thumb moves only when it does not already stand for this price, so it
    // stays under the finger while dragging and never steps back under the keys.
    const slider = $('scenario-price-slider');
    if (priceAt(Number(slider.value), result.initialPrice, LIMITS.futurePrice) !== result.futurePrice) slider.value = positionOf(result.futurePrice, result.initialPrice);
    showHoldingBand('scenario', asksForPrices ? null : result, LIMITS.futurePrice, price => shareOf(price, result.initialPrice));
    $('scenario-explorer-price').textContent = usd(result.futurePrice);
    $('scenario-explorer-low').textContent = compactUSD(span.low);
    $('scenario-explorer-high').textContent = compactUSD(span.high);
    $('scenario-explorer-change').textContent = change === 0 ? 'Starting price' : percent(change) + ' from the start';
    $('scenario-explorer-gap').textContent = holdingGap(result.difference);
    $('scenario-explorer-gap').className = besideHolding(result.difference) === 'behind' ? 'loss' : 'gain';
    $('scenario-explorer-start').disabled = result.futurePrice === result.initialPrice;
    $('scenario-price-slider').setAttribute('aria-valuetext', usd(result.futurePrice) + ', ' + (change === 0 ? 'the starting price' : percent(change) + ' from the starting price')
      + '. Your claim holds ' + fmt(result.pooled.eth, 6) + ' ETH and ' + fmt(result.pooled.usdc) + ' USDC.');
  }

  function renderPricePresets(input, valid = true) {
    const validStart = Number.isFinite(input.initialPrice)
      && input.initialPrice >= LIMITS.initialPrice.min && input.initialPrice <= LIMITS.initialPrice.max;
    for (const button of document.querySelectorAll('[data-price-multiple]')) {
      const price = input.initialPrice * Number(button.dataset.priceMultiple);
      button.disabled = !validStart || price < LIMITS.futurePrice.min || price > LIMITS.futurePrice.max;
      button.setAttribute('aria-pressed', String(valid && !button.disabled && price === input.futurePrice));
    }
  }

  function render() {
    $('scenario-save-status').textContent = '';
    cardGeneration++;
    if (cardURL) { URL.revokeObjectURL(cardURL); cardURL = null; }
    $('scenario-card-preview').hidden = true;
    $('scenario-image-status').textContent = '';
    $('experiment-status').textContent = '';
    const inputs = readInputs();
    // The line says the fees stay fixed when the price moves, so it stays as well.
    // Taken away during a drag, it pulled the slider up from under the finger.
    if (setupBesidePrice(inputs) !== matchedSetup) $('scenario-match-status').textContent = '';
    const fieldError = feedback.validate(inputs);
    $('scenario-share-wrap').hidden = true;
    $('scenario-link-status').textContent = '';
    try {
      if (fieldError) throw new Error(fieldError);
      const result = calculateScenario(inputs);
      current = result;
      feedback.result(result);
      $('scenario-origin').textContent = startingSource && result.initialPrice === startingSource.price ? startingSource.label : '';
      $('scenario-origin').hidden = !$('scenario-origin').textContent;
      $('scenario-error').textContent = '';
      $('scenario-results').hidden = false;
      $('scenario-comparison-card').hidden = false;
      $('scenario-invalid').hidden = true;
      $('scenario-share').disabled = false;
      $('scenario-export').disabled = false;
      $('scenario-image').disabled = false;
      $('scenario-save').disabled = false;
      moneyMetric($('scenario-hold-value'), result.holdValue);
      moneyMetric($('scenario-lp-value'), result.lpValue);
      showReturn($('scenario-hold-return'), result.holdReturn);
      showReturn($('scenario-lp-return'), result.lpReturn);
      $('scenario-setup-overview').textContent = 'Invested ' + usd(result.investment);
      $('scenario-fees-included').textContent = 'Position includes ' + usd(result.feeIncome) + ' assumed fees · ' + usd(result.costs) + ' costs';
      const magnitude = Math.abs(result.difference);
      $('scenario-verdict').textContent = magnitude < 0.005
        ? 'Your position and holding differ by less than half a cent under these assumptions.'
        : `Your position finishes ${usd(magnitude)} (${fmt(Math.abs(result.differencePercent))}%) ${result.difference > 0 ? 'ahead of' : 'behind'} holding under these assumptions.`;
      $('scenario-verdict').className = `scenario-verdict ${result.difference >= 0 ? 'gain' : 'loss'}`;
      $('scenario-il').textContent = percent(result.impermanentLoss);
      moneyMetric($('scenario-break-even'), result.breakEvenFees);
      feeContext.update(result);
      economics.update(result);
      $('scenario-price-change').textContent = percent((result.ratio - 1) * 100);
      $('scenario-hold-eth').textContent = `${fmt(result.held.eth, 6)} ETH`;
      $('scenario-hold-usdc').textContent = `${fmt(result.held.usdc)} USDC`;
      $('scenario-lp-eth').textContent = `${fmt(result.pooled.eth, 6)} ETH`;
      $('scenario-lp-usdc').textContent = `${fmt(result.pooled.usdc)} USDC`;
      $('scenario-lp-before-fees').textContent = usd(result.lpBeforeFees);
      $('scenario-cash-fees').textContent = `+ ${usd(result.feeIncome)} assumed fees, as separate cash`;
      renderPricePresets(result);
      renderExplorer(result);
      renderChart(result);
      renderTable(result);
    } catch (error) {
      current = null;
      renderPricePresets(inputs, false);
      if (Object.keys(economicsFields('scenario')).some(key => $(fields[key]).getAttribute('aria-invalid') === 'true')) {
        $('scenario-cost-details').open = true;
      }
      feedback.invalid(error.message);
      $('scenario-controls').open = true;
      $('scenario-results').hidden = true;
      $('scenario-comparison-card').hidden = true;
      $('scenario-invalid').hidden = false;
      $('scenario-share').disabled = true;
      $('scenario-export').disabled = true;
      $('scenario-image').disabled = true;
      $('scenario-save').disabled = true;
      $('scenario-origin').hidden = true;
    }
  }

  for (const id of Object.values(fields)) $(id).addEventListener('input', () => render());
  economics.mode.addEventListener('change', () => render());
  $('scenario-price-slider').addEventListener('input', () => {
    const start = readNumber($('scenario-start'));
    if (!(start > 0)) return;
    $('scenario-future').value = priceAt(Number($('scenario-price-slider').value), start, LIMITS.futurePrice);
    render();
  });
  $('scenario-explorer-start').addEventListener('click', () => {
    $('scenario-future').value = $('scenario-start').value; render();
    $('scenario-price-slider').focus({ preventScroll: true });
  });
  // The fee amount that matches holding at this price, applied once. It then
  // stays fixed: moving the price shows whether the match holds.
  $('scenario-match-fees').addEventListener('click', () => {
    try {
      fillInputs(experimentScenario(readInputs(), 'break-even'));
      render();
      matchedSetup = setupBesidePrice(readInputs());
      $('scenario-match-status').textContent = 'Assumed fees set to ' + usd(current.feeIncome) + '. They stay fixed when the price moves.';
    } catch (error) { $('scenario-match-status').textContent = error.message; }
  });
  $('scenario-form').addEventListener('submit', (event) => { event.preventDefault(); render(); });
  for (const button of document.querySelectorAll('[data-price-multiple]')) button.addEventListener('click', () => {
    const price = readNumber($('scenario-start')) * Number(button.dataset.priceMultiple);
    if (!Number.isFinite(price)) return;
    $('scenario-future').value = price;
    render();
  });
  // A lesson's note asks about the example its link opened. It stays while the
  // reader explores that example and goes when they load a different one.
  const leaveLesson = () => { $('scenario-lesson-prompt').hidden = true; asksForPrices = false; };
  $('scenario-reset').addEventListener('click', () => {
    leaveLesson();
    startingSource = null;
    fillInputs(DEFAULT_SCENARIO);
    if (location.hash.startsWith('#scenario=')) history.replaceState(null, '', location.pathname + location.search);
    render();
  });
  $('scenario-share').addEventListener('click', async () => {
    if (!current) return;
    const url = new URL(location.pathname, location.origin);
    url.hash = scenarioHash(current);
    $('scenario-share-url').value = url.href;
    $('scenario-share-wrap').hidden = false;
    try {
      await navigator.clipboard.writeText(url.href);
      $('scenario-share-status').textContent = 'Setup link copied. It includes only the inputs and the model version.';
    } catch {
      $('scenario-share-status').textContent = 'Copy the link below to share these inputs.';
      $('scenario-share-url').focus();
      $('scenario-share-url').select();
    }
  });
  $('scenario-export').addEventListener('click', () => {
    if (current) downloadBlob(new Blob([scenarioCSV(current)], { type: 'text/csv;charset=utf-8' }), 'teren-liquidity-scenarios-cp50-v2.csv');
  });

  $('scenario-image').addEventListener('click', async () => {
    if (!current) return;
    const generation = cardGeneration;
    $('scenario-image-status').textContent = 'Creating your result card…';
    try {
      const blob = await resultCardBlob(current, new URL(location.pathname, location.origin).href);
      if (generation !== cardGeneration) return;
      if (cardURL) URL.revokeObjectURL(cardURL);
      cardURL = URL.createObjectURL(blob);
      $('scenario-card-image').src = cardURL;
      $('scenario-image-download').href = cardURL;
      $('scenario-card-preview').hidden = false;
      $('scenario-card-preview').open = true;
      $('scenario-image-status').textContent = 'Card ready. Download the image below; share the scenario link to reproduce its inputs.';
    } catch (error) { if (generation === cardGeneration) $('scenario-image-status').textContent = error.message; }
  });

  for (const button of document.querySelectorAll('[data-experiment]')) button.addEventListener('click', () => {
    try {
      fillInputs(experimentScenario(readInputs(), button.dataset.experiment));
      render();
      $('experiment-status').textContent = button.dataset.experiment === 'break-even'
        ? 'Assumed fees now equal the amount needed to match holding.'
        : 'Price experiment loaded with your current investment and starting price. Assumed fee income is $0.';
    } catch (error) { $('experiment-status').textContent = error.message; }
    // These buttons stand below everything they change: go back up to the message and the results.
    $('scenario-results').focus({ preventScroll: true });
    $('lp-lab').scrollIntoView({ block: 'start', behavior: 'instant' });
  });

  function setStartingPrice(price, label, origin = null) {
    const input = readInputs();
    const investment = Number.isFinite(input.investment) && input.investment >= LIMITS.investment.min && input.investment <= LIMITS.investment.max
      ? input.investment : DEFAULT_SCENARIO.investment;
    const scenario = validateScenario(upgradeScenario({ investment, initialPrice: price, futurePrice: price * 2, fees: 0 }));
    startingSource = { price, label, origin };
    leaveLesson();
    fillInputs(scenario);
    render();
    keeping.own();
    selectLab('full', { scroll: true });
  }

  function loadShared() {
    try {
      const linkedModel = new URLSearchParams(location.hash.replace(/^#/, '')).get('scenario');
      if (isRangeModel(linkedModel)) { render(); return; }
      const decoded = readSharedScenario(location.hash);
      const shared = isFullModel(decoded?.model) ? decoded.scenario : null;
      if (shared) { startingSource = null; fillInputs(shared); }
      render();
      if (shared) $('scenario-link-status').textContent = 'Shared scenario loaded. Your saved swap sandbox is unchanged.';
      return Boolean(shared);
    } catch (error) {
      startingSource = null;
      fillInputs(DEFAULT_SCENARIO);
      render();
      $('scenario-link-status').textContent = `${error.message} Showing the default scenario.`;
    }
  }
  fillInputs(DEFAULT_SCENARIO);
  const opened = loadShared();
  // Arriving from a lesson: its prompt goes beside the control it names, and the
  // page lands there. Only for the scenario the lesson's own link opened.
  if (opened && arrival?.lab === 'full' && current) {
    // Lesson 5 matches holding first, then moves the price: its button comes just before the slider.
    // It asks whether the match holds at another price, so the prices where it does wait until the reader leaves the lesson.
    if (arrival.lesson === 5) {
      $('scenario-standing').before(document.querySelector('#lp-lab .scenario-metrics'));
      asksForPrices = true; renderExplorer(current);
    }
    // Lessons 4 and 7 land on a field.
    if ([4, 7].includes(arrival.lesson)) $('scenario-controls').open = true;
    const beside = { 3: $('scenario-standing'), 4: document.querySelector('#lp-lab .lp-fee-mode'), 5: document.querySelector('#lp-lab .scenario-metrics'), 7: $('scenario-cost-details') }[arrival.lesson];
    if (arrival.lesson === 7) $('scenario-cost-details').open = true;
    if (beside) showLessonPrompt($('scenario-lesson-prompt'), labPrompt(arrival.lesson, current), beside);
  }
  phoneOrder([[$('scenario-origin'), $('experiment-status')]]);
  const keeping = keepSetup({ model: MODEL, hash: () => current ? scenarioHash(current) : '', draft: getExperimentDraft,
    status: $('scenario-storage') });
  const restoreLocation = () => { loadShared(); if (linkedLab(location.hash) === 'full') keeping.opened(); };
  window.addEventListener('hashchange', () => { leaveLesson(); restoreLocation(); });

  function getExperimentDraft() {
    if (!current) return null;
    return validateExperimentDraft({ model: MODEL, inputs: current,
      origin: startingSource && current.initialPrice === startingSource.price ? startingSource.origin : null });
  }
  function openDraft(entry) {
    const draft = validateExperimentDraft(entry);
    if (!isFullModel(draft.model)) throw new Error('Choose a full-range experiment for this lab.');
    startingSource = draft.origin ? { price: draft.inputs.initialPrice, origin: draft.origin, label: experimentOriginLabel(draft.origin, MODEL) } : null;
    leaveLesson();
    fillInputs(draft.inputs); render();
  }
  function restoreExperimentDraft(entry, options) { openDraft(entry); keeping.opened(options); }
  function setExperiment(entry) {
    openDraft(entry);
    keeping.own();
    selectLab('full', { updateURL: false, scroll: true, immediate: true });
    if (onPhone.matches) $('scenario-controls').open = false;
    $('scenario-save-status').textContent = 'Opened “' + entry.name + '” as a working copy. Save again to keep a variation.';
  }
  for (const event of ['input', 'change', 'click']) $('lp-lab').addEventListener(event, () => keeping.changed());
  return { setStartingPrice, getExperimentDraft, isLessonExample: keeping.isLessonExample, restoreExperimentDraft, setExperiment, restoreLocation };
}
