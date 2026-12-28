import { readNumber } from '../lib/number-field.js';
import { saveExperimentLocation } from '../data/experiment-location.js';
import { validateExperimentDraft } from '../data/saved-experiments.js';
import { LOAN_MODEL, LOAN_DEFAULTS, LOAN_LIMITS, calculateLoan, validateLoan, upgradeLoan } from '../models/collateral-loan-v2.js';
import { readLoanDraft, saveLoanDraft, readLiquidationDraft, saveLiquidationDraft } from '../data/lending-state.js';
import { LIQUIDATION_DEFAULTS, LIQUIDATION_LIMITS, validateLiquidation, singleLiquidation, interestReference, healthPriceCurve } from '../models/loan-explanations.js';
import { isLendingLessonExample, linkedSetupNote, loanHash, readLoanHash, lendingPrompt } from '../lib/lending-links.js';
import { showLessonPrompt, landOnLessonPlace } from '../lib/lesson-landing.js';
import { healthLabel, loanStatus, boundaryStatus, budgetOutcome, boundaryDistance, loanMoney as usd } from '../lib/lending-presentation.js';
import { moveAfterResponses } from '../models/loan-accounting.js';
import { loopBreakEven } from '../models/loop-risk.js';
import { loopBreakEvenText } from '../lib/loop-presentation.js';
import { counted, signedUSD, formatTokenQuantity } from '../lib/format.js';
import { followSetup, KEPT_SETUP } from '../lib/setup-address.js';
import { pickedPrice } from '../lib/price-slider.js';
import { createLoanInterestScene } from '../lib/loan-interest-scene.js';
import { keepRoom, longest, mostLetters } from '../lib/steady-lines.js';
import { followReadout } from '../lib/quick-readout.js';
import { settledMessage } from '../lib/settled-message.js';

export function initLending({ arrival } = {}) {
  const $ = id => document.getElementById(id);
  const stored = readLoanDraft();
  let current;
  let firstInvalid;
  let revision = 0;
  let wasEligible = false;
  // The price slider's scale. A drag keeps the one it started on, so a price stays under the finger.
  let priceScale = null;
  const numericKeys = Object.keys(LOAN_LIMITS);
  const keys = [...numericKeys, 'interestMode'];
  // The lines beside the sliders, for one result.
  const lines = {
    'loan-health': ({ end }) => healthLabel(end.healthFactor),
    'loan-boundary-price': ({ end }) => end.boundaryPrice === null ? 'No debt' : usd(end.boundaryPrice) + '/ETH',
    'loan-state': ({ end }) => loanStatus(end),
    'loan-boundary-distance': ({ input, end }) => boundaryDistance(input.future, end.boundaryPrice),
    'loan-balances-title': ({ end }) => end.status === 'eligible' ? 'Balances before liquidation' : 'Keep both sides in view',
    'loan-collateral-tokens': ({ end }) => formatTokenQuantity(end.collateralTokens, 6) + ' ETH, including supply interest',
    'loan-interest-debt': ({ borrowInterest }) => 'Includes ' + usd(borrowInterest) + ' of assumed interest',
    'loan-net-note': ({ interestDifference }) => signedUSD(interestDifference) + ' versus holding the original ETH at this price, before costs and any liquidation.',
    'loan-break-even': result => 'It ' + loopBreakEvenText(loopBreakEven(result)) + '.',
  };
  const amounts = {
    'loan-collateral-value': ({ end }) => usd(end.collateralValue),
    'loan-cash-value': ({ borrowedCash }) => usd(borrowedCash),
    'loan-debt-value': ({ end }) => usd(end.debt),
    'loan-net-assets': ({ netAssets }) => usd(netAssets),
  };
  // Results across both sliders show how long each line can get, so a drag moves nothing around it. The ends alone
  // would miss some: a round amount drops its decimals, and one of a billion or more is written short. The rooms
  // hold for every price and day, so a drag itself does not measure them again.
  let roomsFor = null;
  function reachOf({ input }) {
    const { low, high } = priceScale, last = Number($('loan-time-slider').max);
    const key = JSON.stringify([{ ...input, future: null, days: null }, low, high]);
    if (key === roomsFor) return null;
    roomsFor = key;
    const days = [0, 1, ...Array.from({ length: 12 }, (_, step) => Math.round(last * (step + 1) / 13)), last - 1, last];
    return [low, input.start, high].flatMap(future => days.map(day => calculateLoan({ ...input, future, days: day })));
  }
  function renderLines(result) {
    const reach = reachOf(result);
    interestScene.render(result, reach);
    for (const [id, text] of Object.entries({ ...lines, ...amounts })) $(id).textContent = text(result);
    if (!reach) return;
    // Two wordings the samples can miss: a price just above the boundary, and the longest state.
    const rare = { 'loan-health': result.end.debt ? '> 1.00' : 'No debt', 'loan-state': 'Above the liquidation boundary' };
    for (const [id, text] of Object.entries(lines)) keepRoom($(id), ...longest([...reach.map(text), rare[id] ?? '']));
    document.querySelector('.loan-now .loan-balance-list').style.setProperty('--letters', mostLetters(Object.values(amounts).flatMap(text => reach.map(text))));
  }
  const readout = followReadout($('loan-quick-result'), () => $('loan-health'), $('loan-show-result'), document.querySelector('#lending-experiment .loan-model-label'), $('loan-response-results'));
  const announce = settledMessage($('loan-announcement'));
  const interestScene = createLoanInterestScene($('loan-accrual-figure'));
  // ETH's second move, after a response at the price above. It starts where the response was made and starts over
  // when that price changes. It explores the comparison only: the loan, its draft and its links stay as they are.
  const CHOICES = ['unchanged', 'repay', 'add'];
  let responded = null, after = null, afterScale = null, afterRoomFor = null;
  const holds = loan => formatTokenQuantity(loan.collateralTokens, 4) + ' ETH · ' + usd(loan.debt) + ' debt';
  function afterScaleAt(future) {
    const [least, most] = LOAN_LIMITS.future;
    return { low: Math.max(least, future * 0.5), high: Math.min(most, future * 1.5) };
  }
  // Each line keeps the room of its longest version at every price the two sliders reach, so neither moves the other
  // or the results. The room holds for the whole of a drag, so a drag does not measure it again.
  function keepAfterRoom({ input }) {
    const { low, high } = priceScale, key = JSON.stringify([{ ...input, future: null }, low, high]);
    if (key === afterRoomFor) return;
    afterRoomFor = key;
    const chosen = [input.start, ...Array.from({ length: 14 }, (_, step) => low + (high - low) * step / 13)].filter(price => price >= low && price <= high);
    const ends = chosen.flatMap(future => {
      const result = calculateLoan({ ...input, future }), scale = afterScaleAt(future);
      return [scale.low, scale.high].map(price => moveAfterResponses(result, price));
    });
    // The two prices share one size.
    const chosenPrices = [low, high].map(usd), laterPrices = [low, high].flatMap(price => Object.values(afterScaleAt(price))).map(usd);
    for (const [id, prices] of [['loan-choose-price', chosenPrices], ['loan-after-price', laterPrices]]) {
      $(id).parentElement.style.setProperty('--letters', mostLetters([...chosenPrices, ...laterPrices]));
      keepRoom($(id), ...longest(prices));
    }
    for (const name of CHOICES) {
      const loans = ends.map(end => end[name]);
      // “< 1.00” and “> 1.00”, right beside the boundary, are wider than the numbers around them.
      keepRoom($('loan-response-' + name), ...longest([...loans.map(loan => healthLabel(loan.healthFactor)), ...(loans.some(loan => loan.healthFactor < 1) && loans.some(loan => loan.healthFactor > 1) ? ['< 1.00'] : [])]));
      keepRoom($('loan-response-' + name + '-holds'), ...longest(loans.map(holds)));
      keepRoom($('loan-response-' + name + '-state'), ...longest(loans.map(boundaryStatus)));
    }
    keepRoom($('loan-after-money'), ...longest(ends.map(end => budgetOutcome(input.budget, end.addGain))));
  }
  function renderAfter(result) {
    const { future, budget } = result.input;
    responded = result;
    if (after?.from !== future) after = { from: future, price: future };
    const { low, high } = afterScale = afterScaleAt(future);
    const slider = $('loan-after-slider');
    slider.min = low; slider.max = high; slider.value = after.price;
    slider.setAttribute('aria-valuetext', usd(after.price) + ' per ETH');
    const choice = $('loan-choose-slider');
    choice.min = priceScale.low; choice.max = priceScale.high; choice.value = future;
    choice.setAttribute('aria-valuetext', usd(future) + ' per ETH');
    $('loan-choose-price').textContent = usd(future);
    $('loan-after-price').textContent = usd(after.price);
    keepAfterRoom(result);
    for (const button of document.querySelectorAll('[data-loan-after]')) {
      const price = afterPreset(button);
      button.disabled = price < low || price > high;
      button.setAttribute('aria-pressed', String(!button.disabled && after.price === price));
    }
    // The bars share the slider's line, where the middle of its 28px thumb stops 14px from each end.
    const along = price => 'calc(14px + (100% - 28px) * ' + (high > low ? (price - low) / (high - low) : 0) + ')';
    const now = moveAfterResponses(result, after.price);
    for (const name of CHOICES) {
      const loan = now[name], row = document.querySelector('[data-choice=' + name + ']'), boundary = loan.boundaryPrice;
      row.dataset.state = loan.status;
      $('loan-response-' + name).textContent = healthLabel(loan.healthFactor);
      $('loan-response-' + name + '-holds').textContent = holds(loan);
      $('loan-response-' + name + '-state').textContent = boundaryStatus(loan);
      row.querySelector('.loan-after-zone').style.width = boundary === null || boundary < low ? '0' : boundary > high ? '100%' : along(boundary);
      row.querySelector('.loan-after-mark').style.left = along(after.price);
    }
    // With no budget there is no choice to compare.
    $('loan-after-money').parentElement.hidden = budget === 0;
    $('loan-after-money').textContent = budgetOutcome(budget, now.addGain);
  }
  const afterPreset = button => Number((responded.input.future * Number(button.dataset.loanAfter)).toPrecision(12));
  function moveAfter(price) {
    after.price = price;
    renderAfter(responded);
    sayChoices(price);
  }
  function sayChoices(price) {
    announce('Health factor at ' + usd(price) + '. ' + CHOICES.map(name => document.querySelector('[data-choice=' + name + '] h3').textContent + ': ' + $('loan-response-' + name).textContent).join('. ') + '.');
  }
  const liquidationKeys = Object.keys(LIQUIDATION_LIMITS);
  const readLiquidation = () => Object.fromEntries(liquidationKeys.map(key => [key, readNumber($('liquidation-' + key))]));
  function writeLiquidation(input) {
    for (const key of liquidationKeys) $('liquidation-' + key).value = input[key];
  }
  function renderExplanations(input, result) {
    const curve = healthPriceCurve(input);
    $('loan-chart-details').hidden = !curve;
    if (curve) {
      const x = price => 65 + price / curve.maxPrice * 525;
      const y = health => 200 - health / curve.maxHealth * 170;
      const boundaryY = y(1);
      const rightHealth = result.end.collateralTokens * curve.maxPrice * input.threshold / 100 / result.end.debt;
      $('loan-chart-line').setAttribute('d', 'M65 200 L590 ' + y(rightHealth));
      $('loan-chart-boundary').setAttribute('d', 'M65 ' + boundaryY + ' H590');
      $('loan-chart-danger').setAttribute('d', 'M65 ' + boundaryY + ' H590 V200 H65 Z');
      $('loan-chart-dot').setAttribute('cx', x(input.future));
      $('loan-chart-dot').setAttribute('cy', y(curve.selectedHealth));
      $('loan-chart-one').setAttribute('y', boundaryY + 5);
      $('loan-chart-top').textContent = healthLabel(curve.maxHealth);
      $('loan-chart-max').textContent = usd(curve.maxPrice) + '/ETH';
      $('loan-chart-caption').textContent = 'At ' + usd(input.future) + '/ETH, health factor is ' + healthLabel(curve.selectedHealth) + '. Interest period: ' + input.days + ' days, using ' + (input.interestMode === 'compound' ? 'continuous compounding' : 'simple interest') + '. Each point is a hypothetical ETH price with the same token balances.';
      $('loan-health-chart').setAttribute('aria-label', 'Health factor versus ETH price at fixed balances. Selected price ' + usd(input.future) + ', health factor ' + healthLabel(curve.selectedHealth) + '. Liquidation boundary ' + usd(curve.boundaryPrice) + ' per ETH.');
    }
    const interest = interestReference(input);
    $('loan-simple-debt').textContent = usd(interest.simpleDebt);
    $('loan-compound-debt').textContent = usd(interest.compoundedDebt);
    $('loan-interest-difference').textContent = 'Continuous compounding adds ' + usd(interest.difference) + ' more debt over ' + input.days + ' days at this fixed APR.';
    $('loan-interest-reference-rule').textContent = 'Main results use ' + (input.interestMode === 'compound' ? 'continuous compounding' : 'simple interest') + ' for both supply and debt. These two debt figures compare the same starting loan, APR and time.';
    $('loan-interest-alert').hidden = input.interestMode === 'compound' || input.borrow === 0 || interest.difference < input.borrow * 0.01;

    const assumptions = readLiquidation();
    const errors = validateLiquidation(assumptions);
    for (const key of liquidationKeys) {
      $('liquidation-' + key + '-error').textContent = errors[key] || '';
      $('liquidation-' + key + '-error').hidden = !errors[key];
      $('liquidation-' + key).setAttribute('aria-invalid', String(!!errors[key]));
    }
    const invalid = Object.keys(errors).length > 0;
    if (invalid) { current = null; $('loan-share').disabled = true; $('loan-save').disabled = true; }
    const eligible = result.end.status === 'eligible';
    if (eligible && !wasEligible) $('loan-liquidation').open = true;
    wasEligible = eligible;
    $('loan-liquidation-caption').textContent = eligible ? 'At this price, a liquidator could act. See what one event changes.' : 'Explore one hypothetical event at the chosen price.';
    const event = invalid ? null : singleLiquidation(input, assumptions);
    $('loan-liquidation-result').hidden = event?.status !== 'executed';
    if (invalid) {
      $('loan-liquidation-status').textContent = 'Check the highlighted liquidation inputs. The loan balances above are still valid.';
      return;
    }
    if (event.status !== 'executed') {
      $('loan-liquidation-status').textContent = result.end.status === 'no-debt' ? 'With no debt, there is no loan to liquidate.' : 'The loan is not eligible for liquidation at this price. Choose a price below the boundary to explore one event.';
      return;
    }
    $('loan-liquidation-status').textContent = event.exhausted && event.remainingDebt > 0
      ? 'All collateral is used in this example. Some debt remains unpaid; this does not model how a protocol resolves that shortfall.'
      : 'One hypothetical event at ' + usd(input.future) + '/ETH. In practice, the price and amount repaid can differ from this example.';
    $('loan-liquidation-repaid').textContent = usd(event.repaid);
    $('loan-liquidation-removed').textContent = formatTokenQuantity(event.removedTokens, 6) + ' ETH';
    $('loan-liquidation-removed-value').textContent = usd(event.removedValue) + ' at the chosen price';
    $('loan-liquidation-penalty').textContent = usd(event.penalty);
    $('loan-liquidation-collateral').textContent = formatTokenQuantity(event.remainingTokens, 6) + ' ETH';
    $('loan-liquidation-debt').textContent = usd(event.remainingDebt);
    $('loan-liquidation-net').textContent = usd(event.netAssets);
    $('loan-liquidation-loss').textContent = 'The bonus reduces assets minus debt by ' + usd(event.penalty) + ' in this event, before costs.';
    $('loan-liquidation-health').textContent = event.remainingHealth === null ? 'No debt remains after this event.'
      : event.exhausted ? 'No supplied ETH remains. There is still ' + usd(event.remainingDebt) + ' of unpaid debt in this example.'
      : 'Remaining health factor: ' + healthLabel(event.remainingHealth) + (event.remainingHealth < 1 ? '. Still below 1; another liquidation could be possible.' : '. Future price or interest changes can make it eligible again.');
  }
  function readInputs() {
    const input = Object.fromEntries(numericKeys.map(key => [key, readNumber($('loan-' + key))]));
    input.collateralEnabled = $('loan-collateralEnabled').checked;
    input.interestMode = $('loan-interestMode').value;
    return input;
  }
  function writeInputs(input) {
    if (!Object.hasOwn(input, 'interestMode')) input = upgradeLoan(input);
    for (const key of keys) $('loan-' + key).value = input[key];
    $('loan-collateralEnabled').checked = input.collateralEnabled;
  }
  function render(save = false, { keepScale = false } = {}) {
    revision++;
    $('loan-save-status').textContent = '';
    const input = readInputs();
    const errors = validateLoan(input);
    for (const key of keys) {
      const error = $('loan-' + key + '-error');
      error.hidden = !errors[key];
      error.textContent = errors[key] || '';
      $('loan-' + key).setAttribute('aria-invalid', String(!!errors[key]));
    }
    const invalid = Object.keys(errors).length > 0;
    firstInvalid = Object.keys(errors).find(key => key !== 'budget');
    const invalidLoan = !!firstInvalid;
    $('loan-invalid').hidden = !invalidLoan;
    $('loan-error-summary').textContent = invalidLoan ? errors[firstInvalid] : '';
    $('loan-fix-input').textContent = firstInvalid === 'days' ? 'Go to field ↓' : 'Go to field ↑';
    for (const id of ['loan-outcomes', 'loan-explained', 'loan-liquidation']) $(id).hidden = invalidLoan;
    $('loan-accrual-figure').classList.toggle('is-unseen', invalidLoan);
    $('loan-response-results').hidden = invalid;
    $('loan-share').disabled = invalid;
    $('loan-save').disabled = invalid;
    $('loan-share-url').hidden = true;
    $('loan-share-status').textContent = '';
    const invalidSetup = ['collateral', 'start', 'borrow', 'supplyAPR', 'borrowAPR', 'maxLTV', 'threshold'].some(key => errors[key]);
    $('loan-setup-caption').textContent = invalidSetup ? 'Check the highlighted starting inputs'
      : formatTokenQuantity(input.collateral, 6) + ' ETH supplied · ' + formatTokenQuantity(input.borrow, 2) + ' USDC borrowed';
    $('loan-start-limit').textContent = ['collateral', 'start', 'maxLTV'].some(key => errors[key])
      ? 'Complete the starting collateral, price and maximum LTV to see the borrowing limit.'
      : usd(input.collateralEnabled ? input.collateral * input.start * input.maxLTV / 100 : 0) + ' maximum new borrowing at the starting price.';
    $('loan-rates').textContent = errors.supplyAPR || errors.borrowAPR ? 'Check the assumed interest rates.'
      : 'Assumed APRs: ' + formatTokenQuantity(input.supplyAPR, 2) + '% supply · ' + formatTokenQuantity(input.borrowAPR, 2) + '% borrow';
    const compound = input.interestMode === 'compound';
    $('loan-interestMode-help').textContent = compound
      ? 'Interest grows on the original balance and earlier interest. This choice applies to the whole loan.'
      : 'Interest grows only on the original balance. This choice applies to the whole loan.';
    const annualGrowth = rate => formatTokenQuantity(compound ? Math.expm1(rate / 100) * 100 : rate, 2) + '%';
    $('loan-annual-growth').textContent = errors.supplyAPR || errors.borrowAPR || errors.interestMode ? ''
      : 'One-year growth at these fixed rates: ' + annualGrowth(input.supplyAPR) + ' supply · ' + annualGrowth(input.borrowAPR) + ' debt' + (compound ? ' (equivalent APY).' : '.');
    readout.label(invalidLoan ? 'Check inputs ↑' : null);
    for (const button of document.querySelectorAll('[data-loan-price]')) {
      const price = input.start * Number(button.dataset.loanPrice);
      button.disabled = !!errors.start || price < LOAN_LIMITS.future[0] || price > LOAN_LIMITS.future[1];
      button.setAttribute('aria-pressed', String(!button.disabled && input.future === price));
    }
    current = invalid ? null : calculateLoan(input);
    if (invalidLoan) {
      $('loan-quick-health').textContent = 'Check loan inputs';
      $('loan-quick-state').textContent = 'Open the highlighted field to restore the result.';
      $('loan-quick-result').dataset.state = 'invalid';
      announce('');
      return;
    }
    // The response budget does not change the existing loan. Keep that result
    // visible while the separate response input is incomplete or invalid.
    const result = current || calculateLoan({ ...input, budget: 0 });
    const { start, end } = result;
    $('loan-risk').dataset.state = end.status;
    $('loan-quick-health').textContent = end.healthFactor === null ? 'No debt' : 'Health factor ' + healthLabel(end.healthFactor) + ' at\u00a0' + usd(result.input.future).replace(/\.00$/, '');
    $('loan-quick-state').textContent = loanStatus(end);
    $('loan-quick-result').dataset.state = end.status;
    if (save) announce($('loan-quick-health').textContent + '. ' + loanStatus(end) + '.');
    $('loan-health-note').textContent = end.status === 'no-debt'
      ? 'No debt means no loan liquidation boundary. The supply still has asset and protocol risks.'
      : end.status === 'eligible'
        ? 'A liquidator could repay debt and take collateral plus a bonus. The balances assume this has not happened yet.'
        : end.status === 'boundary'
          ? 'Health factor is exactly 1. A further adverse change would make this loan eligible for liquidation.'
          : 'Below 1, this position becomes eligible for liquidation.';
    $('loan-boundary').textContent = end.boundaryPrice === null ? 'No boundary while debt is zero.'
      : 'At these balances, the ETH price boundary is ' + usd(end.boundaryPrice) + '. Lower prices would make the position eligible.';
    $('loan-initial-health').textContent = 'Starting health factor: ' + healthLabel(start.healthFactor);
    $('loan-balance-context').textContent = end.status === 'eligible'
      ? 'Liquidation is possible here. These are the balances before a liquidator acts; explore one event below.'
      : 'Borrowed cash comes with a matching debt. Interest and ETH’s price change the balance.';
    $('loan-balance-context').classList.toggle('loan-attention', end.status === 'eligible');
    $('loan-supply-interest').textContent = formatTokenQuantity(result.supplyInterestTokens, 6) + ' ETH (' + usd(result.supplyInterestTokens * input.future) + ' at this price)';
    $('loan-borrow-interest').textContent = formatTokenQuantity(result.borrowInterest, 2) + ' USDC';
    // The slider ends at the prices the model accepts: a very high or low start reaches past them.
    const [least, most] = LOAN_LIMITS.future;
    if (!keepScale) priceScale = { low: Math.max(least, Math.min(input.start * 0.25, input.future)), high: Math.min(most, Math.max(input.start * 1.75, input.future)) };
    renderLines(result);
    $('loan-slider').min = priceScale.low;
    $('loan-slider').max = priceScale.high;
    $('loan-slider').value = input.future;
    $('loan-slider').setAttribute('aria-valuetext', usd(input.future) + ' per ETH');
    $('loan-time-slider').value = input.days;
    $('loan-time-slider').setAttribute('aria-valuetext', counted(formatTokenQuantity(input.days, 4), 'day') + '; ETH price stays at ' + usd(input.future));
    renderAfter(result);
    renderExplanations({ ...input, budget: result.input.budget }, result);
    // Keep the loan and its liquidation assumptions together, only after a valid edit.
    if (!save || !current) return;
    const lessonExample = isLendingLessonExample();
    const liquidation = readLiquidation(), hash = loanHash(current.input, liquidation);
    if (lessonExample || readLoanHash(location.hash).status !== 'none') followSetup(hash);
    if (lessonExample) return;
    const resumable = saveExperimentLocation(LOAN_MODEL, hash);
    $('loan-storage').textContent = saveLoanDraft(input) && saveLiquidationDraft(liquidation)
      ? 'Working setup kept in this browser.' + (resumable ? ' Home can resume these inputs.' : '') + ' Save a named experiment to keep alternatives.'
      : 'Browser saving is unavailable. Copy a setup link to keep this setup.';
  }
  // Home's link and a reload name the loan this browser already has.
  function isKept({ input, liquidation = LIQUIDATION_DEFAULTS }) {
    const own = readLoanDraft();
    return own.status === 'ready' && loanHash(own.input, readLiquidationDraft()) === loanHash(input, liquidation);
  }
  function restoreLocation() {
    const shared = readLoanHash(location.hash);
    $('loan-route-note').hidden = shared.status !== 'invalid';
    if (shared.status === 'ready') {
      after = null;
      writeInputs(shared.input);
      writeLiquidation(shared.liquidation || LIQUIDATION_DEFAULTS);
      render();
      $('loan-storage').textContent = linkedSetupNote(isKept(shared) && KEPT_SETUP);
    }
  }
  function focusField(key) {
    const field = $('loan-' + key);
    for (let parent = field.parentElement; parent; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS') parent.open = true;
    }
    requestAnimationFrame(() => {
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
  }
  writeInputs(stored.input);
  writeLiquidation(readLiquidationDraft());
  render();
  $('loan-storage').textContent = isLendingLessonExample() ? linkedSetupNote()
    : stored.status === 'unavailable'
    ? 'The previous draft could not be read. Default inputs are shown; copy a link to keep your work.'
    : stored.status === 'ready' ? KEPT_SETUP : '';
  restoreLocation();
  if (matchMedia('(max-width: 750px)').matches) $('loan-setup').open = false;
  // A lesson's link names the part of the lab its subject is on. Its answer links also bring a
  // question, shown beside the control it names. The page lands there once.
  const leaveLesson = () => { $('loan-lesson-prompt').hidden = true; };
  if (arrival?.lab === 'loan' && isLendingLessonExample() && readLoanHash(location.hash).status === 'ready') {
    const section = id => $(id).closest('section');
    const places = { price: section('loan-conditions-title'), loan: $('loan-borrow').closest('.scenario-field'), time: $('loan-accrual'),
      health: $('loan-risk'), balances: section('loan-balances-title'), responses: section('loan-responses-title') };
    const beside = { price: document.querySelector('#lending-experiment .loan-condition-fields'), loan: places.loan,
      time: document.querySelector('#loan-accrual .loan-accrual-control'), responses: $('loan-after-slider').closest('.loan-after-move') }[arrival.place];
    const prompt = lendingPrompt(arrival.ask);
    if (arrival.place === 'loan') $('loan-setup').open = true;
    if (prompt && beside) showLessonPrompt($('loan-lesson-prompt'), prompt, beside);
    else landOnLessonPlace(places[arrival.place]);
  }
  for (const key of keys) $('loan-' + key).addEventListener('input', () => render(true));
  for (const key of liquidationKeys) $('liquidation-' + key).addEventListener('input', () => render(true));
  $('loan-collateralEnabled').addEventListener('change', () => render(true));
  $('loan-slider').addEventListener('input', () => { $('loan-future').value = pickedPrice(Number($('loan-slider').value), priceScale); render(true, { keepScale: true }); });
  // The same price, beside the choices it is for. What it changes stands above, and some of it opens or closes there:
  // the page follows, so the slider stays under the reader's finger.
  $('loan-choose-slider').addEventListener('input', () => {
    const slider = $('loan-choose-slider'), { top } = slider.getBoundingClientRect();
    $('loan-future').value = pickedPrice(Number(slider.value), priceScale); render(true, { keepScale: true });
    const moved = slider.getBoundingClientRect().top - top;
    if (moved) scrollBy({ top: moved, behavior: 'instant' });
    sayChoices(after.price);
  });
  $('loan-after-slider').addEventListener('input', () => moveAfter(pickedPrice(Number($('loan-after-slider').value), afterScale)));
  for (const button of document.querySelectorAll('[data-loan-after]')) button.addEventListener('click', () => moveAfter(afterPreset(button)));
  // A drag picks whole days. A typed part of a day stays as typed.
  $('loan-time-slider').addEventListener('input', () => { $('loan-days').value = Math.round($('loan-time-slider').value); render(true); });
  for (const button of document.querySelectorAll('[data-loan-price]')) button.addEventListener('click', () => {
    $('loan-future').value = readNumber($('loan-start')) * Number(button.dataset.loanPrice); render(true);
  });
  $('loan-edit-rates').addEventListener('click', () => focusField('supplyAPR'));
  $('loan-open-compounding').addEventListener('click', () => {
    $('loan-compounding').open = true;
    $('loan-compounding').querySelector('summary').focus();
    $('loan-compounding').scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  $('loan-fix-input').addEventListener('click', () => { if (firstInvalid) focusField(firstInvalid); });
  $('loan-show-result').addEventListener('click', () => {
    if (firstInvalid) { focusField(firstInvalid); return; }
    $('loan-risk').focus({ preventScroll: true });
    $('loan-risk').scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  $('loan-reset').addEventListener('click', () => {
    leaveLesson();
    after = null;
    writeInputs(LOAN_DEFAULTS);
    writeLiquidation(LIQUIDATION_DEFAULTS);
    render(true);
    $('loan-share-status').textContent = 'Default loan restored.';
  });
  $('loan-share').addEventListener('click', async () => {
    if (!current) return;
    const url = new URL(location.pathname, location.origin); url.hash = loanHash(current.input, readLiquidation());
    const copiedRevision = revision;
    $('loan-share-url').value = url.href;
    try {
      await navigator.clipboard.writeText(url.href);
      if (revision === copiedRevision) $('loan-share-status').textContent = 'Setup link copied.';
    }
    catch {
      if (revision !== copiedRevision) return;
      $('loan-share-url').hidden = false;
      $('loan-share-status').textContent = 'Select and copy this experiment link.';
      $('loan-share-url').focus(); $('loan-share-url').select();
    }
  });
  window.addEventListener('hashchange', () => { leaveLesson(); restoreLocation(); });
  return {
    restoreLocation,
    getExperimentDraft() {
      return current ? validateExperimentDraft({ model: LOAN_MODEL, inputs: current.input, liquidation: readLiquidation() }) : null;
    },
    setExperiment(entry) {
      const draft = validateExperimentDraft(entry);
      after = null;
      writeInputs(draft.inputs); writeLiquidation(draft.liquidation); render(true);
      $('loan-save-status').textContent = 'Opened “' + entry.name + '” as a working copy. Save again to keep a variation.';
    },
  };
}
