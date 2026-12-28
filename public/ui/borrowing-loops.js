import { readNumber } from '../lib/number-field.js';
import { saveExperimentLocation } from '../data/experiment-location.js';
import { isLendingLessonExample, linkedSetupNote, lendingPrompt } from '../lib/lending-links.js';
import { showLessonPrompt, landOnLessonPlace } from '../lib/lesson-landing.js';
import { validateExperimentDraft } from '../data/saved-experiments.js';
import { renderLoopMoneyFlow } from '../lib/loop-money-flow.js';
import { loopPriceDomain, loopBreakEven } from '../models/loop-risk.js';
import { LOOP_MODEL, LOOP_DEFAULTS, LOOP_LIMITS, calculateLoop, validateLoop, loopAtPrice } from '../models/borrowing-loop-v1.js';
import { calculateLoopComparison, validReferenceBorrowPercent } from '../models/loop-comparison.js';
import { readLoopDraft, saveLoopDraft } from '../data/loop-state.js';
import { loopHash, readLoopHash } from '../lib/loop-links.js';
import { healthLabel, loanStatus, boundaryDistance } from '../lib/lending-presentation.js';
import { loopTokens, loopMoney, loopComparison, loopBreakEvenText, loopUnwindLabels, loopRoundLabel, loopPriceContext } from '../lib/loop-presentation.js';
import { fmt, compactUSD, formatTokenQuantity } from '../lib/format.js';
import { followSetup } from '../lib/setup-address.js';
import { phoneOrder, onPhone } from '../lib/phone-order.js';
import { followReadout } from '../lib/quick-readout.js';
import { settledMessage } from '../lib/settled-message.js';
import { keepRoom, longest, mostLetters } from '../lib/steady-lines.js';
import { pickedPrice } from '../lib/price-slider.js';
import { initLoopPair } from '../lib/loop-pair.js';

const money = loopMoney;
const usdc = value => formatTokenQuantity(value, 2) + ' USDC';
// The lines and amounts beside the controls, for one result.
const TITLES = ['Your loop compared with holding', 'Supply only compared with holding'];
const LINES = {
  'outcome-title': ({ input }) => TITLES[input.rounds ? 0 : 1],
  health: ({ end }) => 'Health factor: ' + healthLabel(end.healthFactor),
  status: ({ end }) => loanStatus(end),
  difference: ({ end, holdingValue }) => loopComparison(end.netAssets, holdingValue).label,
  'result-context': ({ input }) => loopPriceContext(input),
  'break-even': result => 'It ' + loopBreakEvenText(loopBreakEven(result)) + '.',
  exposure: ({ input, startingExposure }) => input.rounds ? 'About ' + fmt(startingExposure) + '× the original ETH before interest' : 'Your original supply, including any assumed interest',
  'worth-key': ({ input, ownCapital }) => (input.rounds ? 'Your loop = assets minus debt, before any liquidation. ' : '') + 'White line = ' + money(ownCapital) + ', where both started.',
  'boundary-price': ({ end }) => end.boundaryPrice === null ? 'No debt' : money(end.boundaryPrice) + '/ETH',
  'risk-distance': ({ input, end }) => boundaryDistance(input.future, end.boundaryPrice),
  'borrowPercent-help': ({ input }) => input.rounds === 0 ? 'No borrowing is applied at zero rounds. This fraction is used when you add a round.'
    : 'Round 1 borrows ' + usdc(input.collateral * input.start * input.borrowPercent / 100) + '. Later rounds borrow the same fraction of the preceding purchase’s value.',
};
const AMOUNTS = {
  tokens: ({ end }) => loopTokens(end.collateralTokens), debt: ({ end }) => money(end.debt),
  net: ({ end }) => money(end.netAssets), hold: ({ holdingValue }) => money(holdingValue),
};
// Longer versions that a price close to the boundary shows, between the prices the room is measured at.
const CLOSE = {
  health: 'Health factor: ' + healthLabel(0.999),
  'risk-distance': boundaryDistance(1, 1.00001),
};

export function initBorrowingLoops({ initLiquidation, arrival }) {
  const $ = id => document.getElementById(id);
  const keys = [...Object.keys(LOOP_LIMITS), 'interestMode'];
  const stored = readLoopDraft();
  let current = null, firstInvalid, revision = 0;
  // The price slider's scale. A drag keeps the one it started on, so a price stays under the finger.
  let priceScale = null;
  let comparisonRounds = stored.comparisonRounds;
  let comparisonBorrowPercent = stored.comparisonBorrowPercent ?? null;
  // On a phone the two loops take the result's place between the controls. A wider page has room for both.
  const pairInPlace = () => comparisonRounds !== null && onPhone.matches;
  const renderPair = initLoopPair();
  const readout = followReadout($('loop-quick-result'), () => pairInPlace() ? [$('loop-pair-difference'), $('loop-pair-setup-net')]
    : comparisonRounds === null || $('loop-round-comparison').hidden ? $('loop-difference') : $('loop-reference-difference'), $('loop-show-result'), document.querySelector('#lending-loops .loan-model-label'));
  const announce = settledMessage($('loop-announcement'));
  // On a phone the result sits between the two sets of controls, so each has it on the same screen.
  phoneOrder([[$('loop-now'), $('loop-build')]]);
  const liquidation = initLiquidation(() => render(true));
  liquidation.write(stored.liquidation);

  function node(tag, copy, className) {
    const element = document.createElement(tag);
    if (copy !== undefined) element.textContent = copy;
    if (className) element.className = className;
    return element;
  }
  function write(input) { for (const key of keys) $('loop-' + key).value = input[key]; }
  function read() {
    return Object.fromEntries(keys.map(key => {
      const field = $('loop-' + key);
      return [key, key === 'interestMode' ? field.value : readNumber(field)];
    }));
  }
  function facts(entries, className = 'loop-step-facts') {
    const list = node('dl', undefined, className);
    for (const [label, value] of entries) {
      const group = node('div'); group.append(node('dt', label), node('dd', value)); list.append(group);
    }
    return list;
  }
  // Each line keeps the room it needs at any number of rounds and over the whole slider, so moving either one
  // moves nothing around it. The bars keep one scale for all of them too. Every amount is a straight line in
  // the price, so the two ends and the starting price show how long it can get.
  let roomsFor = null, mostValue = 1;
  function renderLines(result) {
    const { input } = result, { low, high } = priceScale;
    for (const [name, text] of Object.entries({ ...LINES, ...AMOUNTS })) $('loop-' + name).textContent = text(result);
    const setup = JSON.stringify({ ...input, rounds: null, future: null, low, high });
    if (roomsFor === setup) return;
    roomsFor = setup;
    const reach = [];
    for (let rounds = 0; rounds <= 5; rounds++) for (const future of [low, input.start, high]) {
      const other = { ...input, rounds, future };
      if (!Object.keys(validateLoop(other)).length) reach.push(calculateLoop(other));
    }
    const versions = name => [...reach.map(LINES[name]), ...(CLOSE[name] ? [CLOSE[name]] : [])];
    for (const name of Object.keys(LINES)) keepRoom($('loop-' + name), ...longest(versions(name)));
    for (const [name, text] of Object.entries(AMOUNTS)) keepRoom($('loop-' + name), ...longest(reach.map(text)));
    const { style } = $('loop-outcome');
    style.setProperty('--letters', mostLetters(Object.values(AMOUNTS).flatMap(text => reach.map(text))));
    for (const name of ['difference', 'health']) style.setProperty('--' + name, mostLetters(versions(name)));
    mostValue = Math.max(...reach.flatMap(({ end, holdingValue }) => [end.netAssets, holdingValue]));
  }
  function renderBars({ end, holdingValue, ownCapital }) {
    for (const [name, value] of [['net', end.netAssets], ['hold', holdingValue]]) {
      const [bar, start] = $('loop-' + name + '-bar').children;
      bar.style.width = Math.max(0, value / mostValue * 100) + '%';
      start.style.left = ownCapital / mostValue * 100 + '%';
    }
  }
  // The stripes end where the middle of the slider's 28px thumb stands at the boundary, 14px in from each end.
  function stripe(zone, boundary) {
    const { low, high } = priceScale, striped = boundary !== null && boundary > low;
    zone.hidden = !striped;
    if (striped) zone.style.width = boundary >= high ? '100%' : 'calc(14px + (100% - 28px) * ' + (boundary - low) / (high - low) + ')';
    return striped;
  }
  // While comparing, each loop has a line of its own.
  function renderSlider({ input, end }, reference) {
    const slider = $('loop-slider'), comparing = comparisonRounds !== null;
    slider.min = priceScale.low; slider.max = priceScale.high; slider.value = input.future;
    slider.setAttribute('aria-valuetext', money(input.future) + ' per ETH');
    const striped = [stripe($('loop-slider-zone'), end.boundaryPrice), stripe($('loop-slider-zone-reference'), reference?.end.boundaryPrice ?? null)];
    $('loop-slide').classList.toggle('is-pair', comparing);
    $('loop-zone-key').textContent = 'Striped = eligible for liquidation.' + (comparing ? ' Top: your setup. Bottom: reference.' : '');
    $('loop-zone-key').style.visibility = striped.includes(true) ? '' : 'hidden';
  }
  function renderLedger(result) {
    const opened = new Set([...$('loop-ledger').querySelectorAll('details[open]')].map(item => item.dataset.loopRound));
    if (!result.rounds.length) {
      $('loop-ledger').replaceChildren(node('p', 'Only your original ETH is supplied. No USDC was borrowed or spent.', 'body-copy'));
      return;
    }
    $('loop-ledger').replaceChildren(...result.rounds.map(round => {
      const details = node('details', undefined, 'loop-round');
      details.dataset.loopRound = String(round.round);
      details.open = opened.has(String(round.round));
      const summary = node('summary');
      const action = node('span', details.open ? 'Hide the three actions' : 'Show the three actions', 'loop-round-action');
      summary.append(node('strong', 'Round ' + round.round + ' · Borrow ' + usdc(round.borrowed)),
        node('span', 'After supplying: ' + loopTokens(round.position.collateralTokens) + ' · ' + usdc(round.position.debt) + ' debt', 'loop-round-caption'), action);
      details.addEventListener('toggle', () => { action.textContent = details.open ? 'Hide the three actions' : 'Show the three actions'; });
      details.append(summary);
      const list = node('ol', undefined, 'loop-step-list');
      for (const step of result.steps.filter(item => item.round === round.round)) {
        const item = node('li');
        const titles = { borrow: 'Borrow USDC', swap: 'Buy ETH', supply: 'Supply the purchased ETH' };
        const descriptions = {
          borrow: 'USDC enters the wallet and an equal debt appears.',
          swap: 'The USDC is spent. ' + loopTokens(step.amount) + ' enters the wallet after ' + money(step.cost || 0) + ' of swap loss.',
          supply: 'The purchased ETH leaves the wallet and becomes collateral.',
        };
        const p = step.position;
        item.append(node('h3', titles[step.action]), node('p', descriptions[step.action]), facts([
          ['Supplied', loopTokens(p.collateralTokens)],
          ['Wallet', p.walletETH > 0 ? loopTokens(p.walletETH) : usdc(p.cash)],
          ['Debt', usdc(p.debt)], ['Health factor', healthLabel(p.healthFactor)],
          ['Assets minus debt', money(p.netAssets)],
        ]));
        list.append(item);
      }
      details.append(list);
      return details;
    }));
  }
  function renderComparison(pair) {
    if (!pair) return;
    const { current: setup, reference } = pair;
    const input = setup.input;
    $('loop-current-label').textContent = loopRoundLabel(input.rounds);
    $('loop-reference-label').textContent = loopRoundLabel(reference.input.rounds);
    $('loop-current-fraction').textContent = input.rounds ? fmt(input.borrowPercent) + '% per round' : 'No borrowing';
    $('loop-reference-fraction').textContent = reference.input.rounds ? fmt(reference.input.borrowPercent) + '% per round' : 'No borrowing';
    $('loop-round-comparison-context').textContent = 'Both start with ' + loopTokens(input.collateral) +
      ' at ' + money(input.start) + '/ETH. Compare them at ' + money(input.future) + '/ETH' +
      (input.days === 0 ? ', with no time elapsed.' : ', after ' + formatTokenQuantity(input.days, 2) + (input.days === 1 ? ' day.' : ' days.'));
    $('loop-reference-difference').textContent = loopComparison(setup.end.netAssets, reference.end.netAssets, 'the reference').label;
    const rows = [
      ['Assets minus debt', result => money(result.end.netAssets)],
      ['ETH price to beat holding', result => (({ status, price }) => ({ above: 'Above ' + money(price), boundary: 'Above liquidation', always: 'Any price', equal: 'None · always the same' })[status])(loopBreakEven(result))],
      ['Supplied ETH', result => loopTokens(result.end.collateralTokens)],
      ['USDC debt', result => money(result.end.debt)],
      ['Health factor', result => healthLabel(result.end.healthFactor)],
      ['Liquidation boundary', result => result.end.boundaryPrice === null ? 'No debt' : money(result.end.boundaryPrice) + '/ETH'],
      ['Loan status', result => loanStatus(result.end)],
      ['Build swap losses', result => money(result.buildCosts)],
      ['Unwind preview', result => ({ complete: 'Debt cleared', limited: 'Partial · debt remains', blocked: 'Blocked · no actions', 'no-debt': 'No debt to repay' })[result.unwind.status]],
      ['Swap losses in unwind', result => result.unwind.status === 'blocked' ? 'Not run' : money(result.unwind.costs)],
      ['Net assets after preview', result => money(result.unwind.remaining.netAssets)],
      ['Debt after preview', result => money(result.unwind.remaining.debt)],
    ];
    const cells = rows.map(([label, value]) => {
      const row = node('tr'), heading = node('th', label), results = [setup, reference].map(result => node('td', value(result)));
      heading.scope = 'row';
      // On a narrow page the rows stack, and the roles keep it a table for a screen reader.
      row.setAttribute('role', 'row'); heading.setAttribute('role', 'rowheader');
      for (const cell of results) cell.setAttribute('role', 'cell');
      row.append(heading, ...results);
      row.style.setProperty('--letters', mostLetters(results.flatMap(cell => cell.textContent.split(' '))));
      return row;
    });
    $('loop-compare-rows').replaceChildren(...cells.slice(0, 7));
    $('loop-compare-cost-rows').replaceChildren(...cells.slice(7));
    $('loop-round-comparison-takeaway').textContent = input.rounds === comparisonRounds && input.borrowPercent === reference.input.borrowPercent
      ? 'Both use the same construction choices, so their results match. Change a round count or borrowing fraction to explore the difference.'
      : 'More rounds or a higher borrowing fraction can increase both ETH exposure and debt. Change the shared price, time or rates to test both alternatives together.';
    $('loop-compare-warning').hidden = ![setup, reference].some(result => ['eligible', 'boundary'].includes(result.end.status));
  }
  function renderChart(result, reference = null) {
    const input = result.input, left = 94, right = 600, top = 28, bottom = 246;
    const { low: minPrice, high: maxPrice } = loopPriceDomain(result, reference);
    const low = loopAtPrice(result, minPrice).netAssets, high = loopAtPrice(result, maxPrice).netAssets;
    const refLow = reference ? loopAtPrice(reference, minPrice).netAssets : low;
    const refHigh = reference ? loopAtPrice(reference, maxPrice).netAssets : high;
    const minValue = Math.min(0, low, refLow), maxValue = Math.max(1, high, refHigh, input.collateral * maxPrice);
    const x = price => left + (price - minPrice) / (maxPrice - minPrice) * (right - left);
    const y = value => bottom - (value - minValue) / (maxValue - minValue) * (bottom - top);
    const path = (a, b) => 'M' + left + ' ' + y(a) + 'L' + right + ' ' + y(b);
    $('loop-chart-value').setAttribute('d', path(low, high));
    $('loop-chart-hold').setAttribute('d', path(input.collateral * minPrice, input.collateral * maxPrice));
    $('loop-chart-reference').setAttribute('d', reference ? path(refLow, refHigh) : '');
    $('loop-chart-reference-key').hidden = !reference;
    $('loop-chart-grid').setAttribute('d', 'M94 28H600M94 137H600M94 246H600');
    $('loop-chart-zero').setAttribute('d', 'M94 ' + y(0) + 'H600');
    $('loop-chart-point').setAttribute('cx', x(input.future));
    $('loop-chart-point').setAttribute('cy', y(result.end.netAssets));
    const boundary = result.end.boundaryPrice;
    const visibleBoundary = boundary !== null && boundary >= minPrice && boundary <= maxPrice;
    $('loop-chart-boundary').setAttribute('d', visibleBoundary ? 'M' + x(boundary) + ' ' + top + 'V' + bottom : '');
    const refBoundary = reference?.end.boundaryPrice;
    $('loop-chart-reference-boundary').setAttribute('d', refBoundary != null && refBoundary >= minPrice && refBoundary <= maxPrice ? 'M' + x(refBoundary) + ' ' + top + 'V' + bottom : '');
    $('loop-chart-limit').textContent = boundary === null ? 'No debt, so there is no loan liquidation boundary.'
      : (visibleBoundary ? 'Vertical dotted line: ' : 'Liquidation boundary outside this chart: ') + money(boundary) + '/ETH. Below this price, values still show balances before liquidation; actual liquidation would change them.';
    $('loop-chart-top').textContent = compactUSD(maxValue);
    $('loop-chart-bottom').textContent = compactUSD(minValue);
    $('loop-chart-left').textContent = compactUSD(minPrice) + '/ETH';
    $('loop-chart-right').textContent = compactUSD(maxPrice) + '/ETH';
    $('loop-chart-current').textContent = 'Dot: your selected price, ' + money(input.future) + '/ETH. Assets minus debt: ' + money(result.end.netAssets) + '.';
    if (reference) $('loop-chart-current').textContent += ' Reference: ' + money(reference.end.netAssets) + '; its liquidation boundary is ' + (refBoundary === null ? 'absent (no debt).' : money(refBoundary) + '/ETH.');
    $('loop-price-chart').setAttribute('aria-label', 'Possible ETH prices at fixed accrued balances. At ' + money(input.future) + ' per ETH, setup net assets are ' + money(result.end.netAssets) + ', versus ' + money(result.holdingValue) + ' holding original ETH.' + (reference ? ' Reference net assets: ' + money(reference.end.netAssets) + '.' : '') + ' Before liquidation and unwinding.');
  }
  function renderUnwind(result) {
    const preview = result.unwind;
    const messages = {
      'no-debt': 'There is no debt to repay. No ETH needs to be sold to close a loan.',
      blocked: 'At or below the liquidation boundary, this withdrawal-first preview stops. Debt remains owed. These are pre-liquidation balances, not an actual liquidation outcome.',
      complete: 'The assumed sequence repays all debt. The remaining ETH is no longer backing a loan. No outside money was added.',
      limited: 'The preview stopped before clearing all debt. Remaining debt is still shown; no amount has been written off.',
    };
    if ($('loop-unwind-status').textContent !== messages[preview.status]) $('loop-unwind-status').textContent = messages[preview.status];
    const labels = loopUnwindLabels(preview.status);
    for (const [key, label] of Object.entries(labels)) $('loop-unwind-' + key + '-label').textContent = label;
    $('loop-unwind-result').dataset.state = preview.status;
    $('loop-unwind-eth').textContent = loopTokens(preview.remaining.collateralTokens);
    $('loop-unwind-debt').textContent = money(preview.remaining.debt);
    $('loop-unwind-cost').textContent = preview.status === 'blocked' ? 'Not run' : money(preview.costs);
    $('loop-unwind-net').textContent = money(preview.remaining.netAssets);
    // Closing the loan sells ETH at a loss, so it takes a higher price than the headline's.
    $('loop-unwind-versus').hidden = preview.status !== 'complete';
    if (preview.status === 'complete') {
      const after = loopBreakEvenText(loopBreakEven(result, result.input.swapCost));
      $('loop-unwind-difference').textContent = loopComparison(preview.remaining.netAssets, result.holdingValue).label;
      $('loop-unwind-break-even').textContent = after[0].toUpperCase() + after.slice(1);
    }
    $('loop-unwind-details').hidden = preview.steps.length === 0;
    $('loop-unwind-caption').textContent = preview.steps.length === 1 ? 'Show the unwind step' : 'Show the ' + preview.steps.length + ' unwind steps';
    $('loop-unwind-cost-note').hidden = preview.steps.length === 0;
    $('loop-unwind-cost-note').textContent = 'Swap losses: ' + money(result.buildCosts) + ' while building, plus ' + money(preview.costs) + (preview.status === 'limited' ? ' in this partial unwind' : ' while unwinding') + '. Gas is excluded.';
    $('loop-unwind-steps').replaceChildren(...preview.steps.map(step => {
      const item = node('li');
      item.append(node('p', 'Withdraw and sell ' + loopTokens(step.soldTokens) + ', then repay ' + usdc(step.repaid) + '.'),
        node('p', 'Health factor after withdrawal, before repayment: ' + healthLabel(step.withdrawalHealth) + '. Debt left: ' + usdc(step.remaining.debt) + '.', 'fine-print'));
      return item;
    }));
  }
  // What points at the comparison, or at an unfinished reference, points the way it lies on this page.
  function placeComparison() {
    const unfinished = $('loop-reference-borrow').getAttribute('aria-invalid') === 'true';
    $('lending-loops').toggleAttribute('data-comparing', comparisonRounds !== null);
    $('loop-pair').toggleAttribute('data-unfinished', !!firstInvalid || unfinished);
    $('loop-compare-show').textContent = 'See the comparison ' + (pairInPlace() ? '↑' : '↓');
    $('loop-invalid').hidden = !firstInvalid && !(unfinished && pairInPlace());
    $('loop-fix-input').textContent = 'Go to the first field ' + (firstInvalid ? '↑' : '↓');
  }
  onPhone.addEventListener('change', placeComparison);
  function render(save = false, { keepScale = false } = {}) {
    revision++;
    $('loop-save-status').textContent = '';
    $('loop-share-url').hidden = true;
    $('loop-share-status').textContent = '';
    const input = read(), errors = validateLoop(input);
    const comparing = comparisonRounds !== null;
    $('loop-compare-toggle').setAttribute('aria-expanded', String(comparing));
    $('loop-compare-toggle').textContent = comparing ? 'Stop comparing' : 'Compare loop setups';
    $('loop-compare-options').hidden = !comparing;
    if (comparing) $('loop-reference-rounds').value = comparisonRounds;
    $('loop-reference-shared').checked = comparisonBorrowPercent === null;
    $('loop-reference-borrow-field').hidden = comparisonBorrowPercent === null;
    const invalidReference = comparing && comparisonBorrowPercent !== null && !validReferenceBorrowPercent(comparisonBorrowPercent, input.maxLTV);
    $('loop-reference-error').hidden = !invalidReference;
    $('loop-reference-error').textContent = invalidReference ? 'Use a number from 1% to the shared maximum LTV (' + input.maxLTV + '%).' : '';
    $('loop-reference-borrow').setAttribute('aria-invalid', String(invalidReference));
    $('loop-compare-show').disabled = invalidReference;
    $('loop-share').textContent = comparing ? 'Copy comparison link' : 'Copy setup link';
    if (errors.borrowPercent && Number.isFinite(input.borrowPercent) && Number.isFinite(input.maxLTV) && input.borrowPercent > input.maxLTV) {
      errors.borrowPercent = 'Use ' + formatTokenQuantity(input.maxLTV, 4) + '% or less. Edit maximum LTV in Original capital and assumptions to change that limit.';
    }
    firstInvalid = keys.find(key => errors[key]);
    for (const key of keys) {
      $('loop-' + key).setAttribute('aria-invalid', String(!!errors[key]));
      $('loop-' + key + '-error').textContent = errors[key] || '';
      $('loop-' + key + '-error').hidden = !errors[key];
    }
    placeComparison();
    for (const id of ['loop-results', 'loop-outcome']) $(id).hidden = !!firstInvalid;
    $('loop-round-comparison').hidden = !comparing || invalidReference || !!firstInvalid;
    $('loop-share').disabled = !!firstInvalid || invalidReference;
    $('loop-save').disabled = !!firstInvalid || invalidReference;
    const roundsValid = Number.isInteger(input.rounds) && !errors.rounds;
    $('loop-round-down').disabled = !roundsValid || input.rounds === 0;
    $('loop-round-up').disabled = !roundsValid || input.rounds === 5;
    for (const button of document.querySelectorAll('[data-loop-rounds]')) button.setAttribute('aria-pressed', String(roundsValid && Number(button.dataset.loopRounds) === input.rounds));
    for (const button of document.querySelectorAll('[data-loop-price]')) {
      const price = input.start * Number(button.dataset.loopPrice);
      button.disabled = !!errors.start || price < LOOP_LIMITS.future[0] || price > LOOP_LIMITS.future[1];
      button.setAttribute('aria-pressed', String(!button.disabled && input.future === price));
    }
    $('loop-quick-result').dataset.state = firstInvalid ? 'invalid' : 'above';
    readout.label(firstInvalid ? 'Check inputs ↑' : invalidReference ? 'Check comparison ↑' : null);
    if (firstInvalid) {
      current = null;
      $('loop-quick-value').textContent = 'Check loop inputs';
      $('loop-quick-state').textContent = errors[firstInvalid];
      announce('');
      if (errors.collateral || errors.start || errors.borrowPercent || errors.rounds) $('loop-borrowPercent-help').textContent = 'Complete the highlighted inputs to calculate the first round’s borrowing.';
      if (errors.collateral || errors.start) $('loop-setup-caption').textContent = 'Check original capital inputs';
      return;
    }
    const pair = comparing && !invalidReference ? calculateLoopComparison(input, comparisonRounds, comparisonBorrowPercent ?? input.borrowPercent) : null;
    current = pair ? pair.current : calculateLoop(input);
    const result = current, end = result.end, comparison = loopComparison(end.netAssets, result.holdingValue);
    $('loop-quick-result').dataset.state = end.status;
    $('loop-quick-value').textContent = pair ? loopComparison(end.netAssets, pair.reference.end.netAssets, 'reference').compact : comparison.compact;
    $('loop-quick-state').textContent = (pair ? loopRoundLabel(input.rounds) + ' vs ' + loopRoundLabel(comparisonRounds).toLowerCase() + ' · ' : '') + 'Health factor: ' + healthLabel(end.healthFactor);
    if (save) announce($('loop-quick-value').textContent + '. ' + $('loop-quick-state').textContent + '.');
    // The slider ends at the prices the model accepts, and reaches a price typed beyond its usual ends.
    const [least, most] = LOOP_LIMITS.future;
    if (!keepScale || !priceScale) priceScale = { low: Math.max(least, Math.min(input.start * 0.25, input.future)), high: Math.min(most, Math.max(input.start * 1.75, input.future)) };
    renderLines(result); renderBars(result); renderSlider(result, pair?.reference);
    if (pair) renderPair(pair, comparisonBorrowPercent === null, priceScale);
    $('loop-net-label').textContent = input.rounds ? 'Your loop' : 'Supply only';
    $('loop-net-note').textContent = 'ETH value ' + money(end.collateralValue) + ' minus debt; no borrowed cash remains.';
    $('loop-capital-note').textContent = 'Both start with ' + loopTokens(input.collateral) + ' worth ' + money(result.ownCapital) + '. No outside capital is added.';
    $('loop-ledger-title').textContent = input.rounds ? 'Follow each round' : 'Starting supply';
    $('loop-ledger-context').textContent = input.rounds ? 'All rounds use the starting price of ' + money(input.start) + '/ETH and happen before time passes.'
      : 'Your original ETH is supplied at the starting price of ' + money(input.start) + '/ETH.';
    $('loop-ledger-help').hidden = input.rounds === 0;
    $('loop-difference').dataset.relation = comparison.relation;
    $('loop-setup-caption').textContent = loopTokens(input.collateral) + ' at ' + money(input.start) + '/ETH';
    $('loop-risk-boundary').textContent = end.boundaryPrice === null ? 'With no debt, there is no loan liquidation boundary.'
      : 'At these balances, the price boundary is ' + money(end.boundaryPrice) + '/ETH. Below it, liquidation is possible.';
    $('loop-risk').dataset.state = end.status;
    $('loop-liquidation-warning').hidden = end.status !== 'eligible' && end.status !== 'boundary';
    $('loop-accounting').replaceChildren(...facts([
      ['Swap losses while building', money(result.buildCosts)],
      ['Supply interest', loopTokens(result.supplyInterestTokens)],
      ['Borrow interest', money(result.borrowInterest)],
      ['Supply original ETH without borrowing', money(result.supplyOnlyValue)],
    ], 'loop-accounting').children);
    $('loop-rate-summary').textContent = fmt(input.supplyAPR) + '% supply · ' + fmt(input.borrowAPR) + '% borrow APR · ' + (input.interestMode === 'compound' ? 'continuous compounding' : 'simple interest') + ' · fixed rates';
    renderComparison(pair); renderLedger(result); renderChart(result, pair?.reference); renderUnwind(result);
    const event = liquidation.render(result);
    if (!event.valid) {
      $('loop-share').disabled = true;
      $('loop-save').disabled = true;
    }
    refreshFlows();
    if (!save || invalidReference || !event.valid) return;
    const hash = loopHash(input, comparisonRounds, comparisonBorrowPercent, event.assumptions);
    const lessonExample = isLendingLessonExample();
    if (lessonExample || readLoopHash(location.hash).status !== 'none') followSetup(hash);
    if (lessonExample) return;
    const resumable = saveExperimentLocation(LOOP_MODEL, hash);
    $('loop-storage').textContent = saveLoopDraft(input, undefined, comparisonRounds, comparisonBorrowPercent, event.assumptions)
      ? 'Working loop kept in this browser.' + (resumable ? ' Home can resume these inputs.' : '') + ' Save a named experiment to keep alternatives.'
      : 'Browser saving is unavailable. Copy a setup link to keep your setup.';
  }
  function refreshFlow(kind) {
    const disclosure = $('loop-' + kind + '-visual');
    if (disclosure.open && current) renderLoopMoneyFlow($('loop-' + kind + '-flow'), current, kind, undefined,
      { id: 'lab-' + kind, allRounds: true, allowIncomplete: true });
  }
  function refreshFlows() { for (const kind of ['build', 'unwind']) refreshFlow(kind); }
  for (const kind of ['build', 'unwind']) $('loop-' + kind + '-visual').addEventListener('toggle', () => refreshFlow(kind));
  function focus(id) {
    const target = $(id);
    for (let parent = target.parentElement; parent; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
    requestAnimationFrame(() => { target.focus({ preventScroll: true }); target.scrollIntoView({ block: ['loop-outcome', 'loop-round-comparison', 'loop-pair'].includes(id) ? 'start' : 'center', behavior: 'instant' }); });
  }
  const KEPT = 'Working loop kept in this browser, separately from your single loan. Copy a link to keep or share it.';
  // Home's link and a reload name the loop this browser already has.
  function isKept(shared) {
    const own = readLoopDraft(), link = loop => loopHash(loop.input, loop.comparisonRounds, loop.comparisonBorrowPercent, loop.liquidation);
    return own.status === 'ready' && link(own) === link(shared);
  }
  function restore() {
    const shared = readLoopHash(location.hash);
    $('loop-route-note').hidden = shared.status !== 'invalid';
    if (shared.status === 'ready') {
      liquidation.write(shared.liquidation);
      comparisonRounds = shared.comparisonRounds; comparisonBorrowPercent = shared.comparisonBorrowPercent ?? null;
      $('loop-reference-borrow').value = comparisonBorrowPercent ?? shared.input.borrowPercent;
      write(shared.input); render();
      $('loop-storage').textContent = linkedSetupNote(isKept(shared) && KEPT);
    }
  }
  $('loop-reference-borrow').value = comparisonBorrowPercent ?? stored.input.borrowPercent;
  write(stored.input); render();
  $('loop-storage').textContent = isLendingLessonExample() ? linkedSetupNote()
    : stored.status === 'unavailable'
    ? 'The previous loop draft could not be read. Defaults are shown; copy a link to keep your setup.'
    : stored.status === 'ready' ? KEPT : '';
  restore();
  // A lesson's link names the part of the lab its subject is on. A lesson about
  // getting out opens the unwind walkthrough itself, open, with its first step on
  // screen; its answer link also brings a question, shown above the walkthrough.
  // The landing happens once: a reload keeps the reader where they were.
  const leaveLesson = () => { $('loop-lesson-prompt').hidden = true; };
  if (arrival?.lab === 'loop' && isLendingLessonExample() && readLoopHash(location.hash).status === 'ready') {
    const prompt = lendingPrompt(arrival.ask);
    if (arrival.place === 'unwind') { $('loop-unwind-visual').open = true; refreshFlow('unwind'); }
    if (prompt) showLessonPrompt($('loop-lesson-prompt'), prompt, $('loop-unwind-visual'));
    else landOnLessonPlace(arrival.place === 'unwind' ? $('loop-unwind-visual-summary') : $('loop-outcome'));
  }
  for (const key of keys) $('loop-' + key).addEventListener(key === 'interestMode' ? 'change' : 'input', () => render(true));
  for (const [id, delta] of [['loop-round-down', -1], ['loop-round-up', 1]]) $(id).addEventListener('click', () => {
    const count = readNumber($('loop-rounds'));
    if (!Number.isInteger(count) || count + delta < 0 || count + delta > 5) return;
    $('loop-rounds').value = count + delta;
    render(true);
    if ($(id).disabled) $('loop-rounds').focus({ preventScroll: true });
  });
  for (const button of document.querySelectorAll('[data-loop-rounds]')) button.addEventListener('click', () => { $('loop-rounds').value = button.dataset.loopRounds; render(true); });
  for (const button of document.querySelectorAll('[data-loop-price]')) button.addEventListener('click', () => { $('loop-future').value = readNumber($('loop-start')) * Number(button.dataset.loopPrice); render(true); });
  $('loop-slider').addEventListener('input', () => { $('loop-future').value = pickedPrice(Number($('loop-slider').value), priceScale); render(true, { keepScale: true }); });
  $('loop-fix-input').addEventListener('click', () => focus('loop-' + (firstInvalid ?? 'reference-borrow')));
  const showResult = () => focus(firstInvalid ? 'loop-' + firstInvalid : !$('loop-reference-error').hidden ? 'loop-reference-borrow' : comparisonRounds === null ? 'loop-outcome' : pairInPlace() ? 'loop-pair' : 'loop-round-comparison');
  $('loop-show-result').addEventListener('click', showResult);
  $('loop-compare-show').addEventListener('click', showResult);
  // On a phone these change the height of the result above them. The control in use stays where it is on the screen.
  function steady(id, type, change) {
    $(id).addEventListener(type, () => {
      const { top } = $(id).getBoundingClientRect();
      change();
      render(true);
      const moved = $(id).getBoundingClientRect().top - top;
      if (onPhone.matches && moved) window.scrollBy({ top: moved, behavior: 'instant' });
    });
  }
  steady('loop-compare-toggle', 'click', () => {
    comparisonRounds = comparisonRounds === null ? (readNumber($('loop-rounds')) === 1 ? 3 : 1) : null;
    comparisonBorrowPercent = null;
  });
  $('loop-reference-rounds').addEventListener('change', () => {
    comparisonRounds = Number($('loop-reference-rounds').value);
    render(true);
  });
  steady('loop-reference-shared', 'change', () => {
    comparisonBorrowPercent = $('loop-reference-shared').checked ? null : readNumber($('loop-borrowPercent'));
    $('loop-reference-borrow').value = comparisonBorrowPercent ?? $('loop-borrowPercent').value;
  });
  steady('loop-reference-borrow', 'input', () => { comparisonBorrowPercent = readNumber($('loop-reference-borrow')); });
  $('loop-reset').addEventListener('click', () => { leaveLesson(); comparisonRounds = null; comparisonBorrowPercent = null; liquidation.write(); write(LOOP_DEFAULTS); render(true); $('loop-share-status').textContent = 'Default loop restored.'; });
  $('loop-share').addEventListener('click', async () => {
    if (!current) return;
    const url = new URL(location.pathname, location.origin); url.hash = loopHash(current.input, comparisonRounds, comparisonBorrowPercent, liquidation.read());
    const copiedRevision = revision;
    $('loop-share-url').value = url.href;
    try {
      await navigator.clipboard.writeText(url.href);
      if (revision === copiedRevision) $('loop-share-status').textContent = comparisonRounds === null ? 'Setup link copied.' : 'Comparison link copied.';
    } catch {
      if (revision !== copiedRevision) return;
      $('loop-share-url').hidden = false;
      $('loop-share-status').textContent = 'Select and copy this loop link.';
      $('loop-share-url').focus(); $('loop-share-url').select();
    }
  });
  window.addEventListener('hashchange', () => { leaveLesson(); restore(); });
  return {
    getExperimentDraft() {
      if (!current || $('loop-save').disabled) return null;
      return validateExperimentDraft({ model: LOOP_MODEL, inputs: current.input,
        liquidation: liquidation.read(),
        comparison: comparisonRounds === null ? null : { rounds: comparisonRounds, borrowPercent: comparisonBorrowPercent } });
    },
    setExperiment(entry) {
      const draft = validateExperimentDraft(entry);
      liquidation.write(draft.liquidation);
      comparisonRounds = draft.comparison?.rounds ?? null;
      comparisonBorrowPercent = draft.comparison?.borrowPercent ?? null;
      $('loop-reference-borrow').value = comparisonBorrowPercent ?? draft.inputs.borrowPercent;
      write(draft.inputs); render(true);
      $('loop-save-status').textContent = 'Opened “' + entry.name + '” as a working copy. Save again to keep a variation.';
    },
  };
}
