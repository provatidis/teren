import { readNumber } from '../lib/number-field.js';
import { LST_MODEL, LST_DEFAULTS, LST_KEYS, validateLST, calculateLST, upgradeLST, targetExposureLimit } from '../models/lst-loop-v2.js';
import { daysToMatch } from '../models/lst-holding-time.js';
import { LST_VIEWS, lstHash, readLSTHash } from '../lib/lst-links.js';
import { readLSTDraft, saveLSTDraft } from '../data/lst-state.js';
import { readExperimentLocation, saveExperimentLocation } from '../data/experiment-location.js';
import { followSetup } from '../lib/setup-address.js';
import { isLendingLessonExample, linkedSetupNote, lendingPrompt } from '../lib/lending-links.js';
import { showLessonPrompt, landOnLessonPlace } from '../lib/lesson-landing.js';
import { createLSTScene } from '../lib/lst-scene.js';
import { healthLabel, loanStatus } from '../lib/lending-presentation.js';
import { counted, fmt, usd, formatTokenQuantity } from '../lib/format.js';
import { lstAheadLine, lstAheadVersions, lstBreakEvenLine, lstExitCopy, lstExitFacts, lstExitVersusHolding, noDiscount } from '../lib/lst-presentation.js';
import { validateLSTComparison, calculateLSTComparison } from '../models/lst-comparison.js';
import { createLSTComparisonView } from '../lib/lst-comparison-view.js';
import { keepRoom, longest, mostLetters } from '../lib/steady-lines.js';
import { initDiscountZone } from '../lib/lst-discount-zone.js';
import { onPhone } from '../lib/phone-order.js';

const tokens = (value, token = 'WETH') => formatTokenQuantity(value, 4) + ' ' + token;
const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '') + tokens(Math.abs(value));

// A day or two can put it thousands of percent below zero, where decimals say nothing and do not fit.
const breakEvenRate = value => value === null ? 'None' : ((Math.abs(value) >= 10000 ? value.toExponential(0) : fmt(value, Math.abs(value) >= 100 ? 0 : 2)) + '%').replace(/^-/, '−');
const breakEvenDiscount = value => noDiscount(value) ? 'None' : fmt(value) + '%';
const breakEvenDays = ({ from }) => from === null ? 'None' : fmt(from, 0);

const ORACLES = ['rate', 'market'];
// What each oracle makes of one wstETH.
const oraclePrices = ({ rate, end }) => ({ rate: tokens(rate), market: tokens(end.marketPrice) });

// Lines beside the two sliders, for one result.
const LINES = {
  'balance-label': ({ end }) => tokens(end.collateral, 'wstETH') + ' collateral = ' + tokens(end.collateralValue) + ' at the market price. Hatched: ' + tokens(end.debt) + ' debt.'
    + (end.debt > end.collateralValue ? ' Debt exceeds the collateral’s sale value.' : ''),
  'health-note': ({ input, end }) => loanStatus(end) + (input.oracleMode === 'rate' && input.discount > 0 ? '. The oracle ignores this market discount, but an exit still uses the lower sale price.' : '.'),
};

export function initLSTLoops({ arrival } = {}) {
  const $ = id => document.getElementById(id);
  const exactControls = { days: { unit: 'days', step: 1 }, discount: { unit: '% discount', step: 0.1 } };
  const inputField = key => $('lst-' + key + (Object.hasOwn(exactControls, key) ? '-input' : ''));
  const stored = readLSTDraft();
  let view = stored.view, current = null, firstInvalid = null, revision = 0;
  let comparison = null, comparisonError = null, showingComparison = false;
  const comparisonView = createLSTComparisonView($('lst-comparison-results')), zone = initDiscountZone();
  const buildScene = createLSTScene($('lst-build-scene'), 'build');
  const exitScene = createLSTScene($('lst-exit-scene'), 'exit');
  const active = () => location.hash === '#lst-loops' || readLSTHash(location.hash).status !== 'none';

  function writeComparison(value = null) {
    $('lst-compare-toggle').checked = !!value;
    $('lst-reference-target').value = value?.targetExposure ?? 2;
  }
  function readComparison(input) {
    const supported = input.buildMode === 'target';
    const toggle = $('lst-compare-toggle');
    toggle.disabled = !supported;
    if (!supported) toggle.checked = false;
    $('lst-comparison-unavailable').hidden = supported;
    $('lst-comparison-setup').hidden = !toggle.checked;
    $('lst-comparison-primary').textContent = 'Your setup · ' + (Number.isFinite(input.targetExposure) ? formatTokenQuantity(input.targetExposure, 6) + '×' : 'check target');
    comparisonError = null;
    comparison = null;
    if (toggle.checked) {
      try { comparison = validateLSTComparison(input, { targetExposure: readNumber($('lst-reference-target')) }); }
      catch (error) { comparisonError = error.message; }
    }
    $('lst-reference-target').setAttribute('aria-invalid', String(!!comparisonError));
    $('lst-reference-target-error').hidden = !comparisonError;
    $('lst-reference-target-error').textContent = comparisonError || '';
  }
  // waiting: an input needs checking while the comparison is on, so the two cards by the sliders keep their places.
  function displayComparison(pair = null, waiting = false) {
    const visible = !!pair?.comparison;
    if (visible) comparisonView.render(pair);
    else comparisonView.clear();
    const details = $('lst-primary-details');
    if (visible !== showingComparison) details.open = !visible;
    showingComparison = visible;
    details.dataset.comparing = String(visible);
    $('lst-primary-details-summary').hidden = !visible;
    if (!visible) details.open = true;
    $('lst-preview-warning').hidden = true;
    if (waiting) {
      $('lst-reference-carry-value').textContent = 'Check inputs';
      $('lst-reference-carry-health').textContent = 'Unavailable';
      return;
    }
    $('lst-carry-label').textContent = visible
      ? 'Your setup · ' + formatTokenQuantity(pair.primary.input.targetExposure, 6) + '× vs holding' : 'Loop minus holding';
    $('lst-reference-preview').hidden = !visible;
    if (visible) {
      const reference = pair.referenceOutcome;
      $('lst-reference-carry-label').textContent = 'Reference · ' + formatTokenQuantity(pair.comparison.targetExposure, 6) + '× vs holding';
      $('lst-reference-carry-value').textContent = reference ? compactDifference(reference.vsHolding) : 'Target unavailable';
      $('lst-reference-carry-value').title = reference ? signed(reference.vsHolding) : pair.reason;
      $('lst-reference-carry-health-row').hidden = !reference;
      $('lst-reference-carry-health').textContent = reference ? healthLabel(reference.healthFactor) : '';
      const affected = [pair.primaryOutcome.counterfactual ? 'Your setup' : null, reference?.counterfactual ? 'The reference' : null].filter(Boolean);
      // Each card shows its own state. This is for a boundary the rates alone reached earlier.
      $('lst-preview-warning').hidden = ![pair.primary, pair.reference].some(one => one && one.firstRateBoundary !== null && one.end.status === 'above');
      $('lst-preview-warning').textContent = affected.length === 2
        ? 'Both reach a liquidation boundary. These balances assume no liquidation.'
        : affected.length ? affected[0] + ' reaches a liquidation boundary. These balances assume no liquidation.' : '';
    }
  }
  function compactDifference(value) {
    return Math.abs(value) >= 1e6
      ? new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(value) + ' WETH'
      : signed(value);
  }

  function write(input) {
    if (!Object.hasOwn(input, 'buildMode')) input = upgradeLST(input);
    for (const key of LST_KEYS) {
      const field = inputField(key);
      if (field.type === 'checkbox') field.checked = input[key];
      else field.value = input[key];
    }
  }
  function read() {
    return Object.fromEntries(LST_KEYS.map(key => {
      const field = inputField(key);
      return [key, field.type === 'checkbox' ? field.checked : ['oracleMode', 'buildMode', 'exitMode'].includes(key) ? field.value : readNumber(field)];
    }));
  }
  function pairs(id, entries) {
    $(id).replaceChildren(...entries.map(([label, value]) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = value; row.append(dt, dd); return row;
    }));
  }
  function displayView() {
    for (const name of LST_VIEWS) {
      $('lst-' + name).hidden = name !== view;
      $('lst-view-' + name).setAttribute('aria-pressed', String(name === view));
    }
  }
  const KEPT = 'Working setup kept in this browser. Save a named experiment or copy its link to keep a variation.';
  function persist(input) {
    const lessonExample = isLendingLessonExample();
    if (active()) {
      const hash = lstHash(input, view, comparison);
      followSetup(hash);
      if (!lessonExample) saveExperimentLocation(LST_MODEL, hash);
    }
    if (lessonExample) {
      $('lst-storage').textContent = linkedSetupNote();
      return;
    }
    const saved = saveLSTDraft(input, view, undefined, comparison);
    $('lst-storage').textContent = saved ? KEPT : 'Browser saving is unavailable. Copy the link to keep this setup.';
  }
  // Each line keeps the room it needs across both sliders, so a drag moves nothing around it.
  let roomsFor = null;
  function renderLines(result) {
    for (const [name, text] of Object.entries(LINES)) $('lst-' + name).textContent = text(result);
    const setup = JSON.stringify({ ...result.input, days: null, discount: null });
    if (setup === roomsFor) return;
    roomsFor = setup;
    const reach = [0, 365, Number($('lst-days').max)].flatMap(days => [0, 7.3, Number($('lst-discount').max)].map(discount => ({ ...result.input, days, discount })))
      .filter(input => !Object.keys(validateLST(input)).length).map(calculateLST);
    for (const [name, text] of Object.entries(LINES)) keepRoom($('lst-' + name), ...longest([result, ...reach].map(text)));
    $('lst-oracle-choice').style.setProperty('--letters', mostLetters([result, ...reach].flatMap(one => Object.values(oraclePrices(one)))));
  }
  // Under the days slider. Its days depend on the discount, never on the days chosen, so it keeps room for every discount the other slider reaches.
  // One line cannot speak for two targets, so it leaves while they are compared.
  let aheadRoomFor = null;
  function renderAhead(r, held, after, comparing) {
    const { input, start } = r, shown = start.debt > 0 && !comparing;
    $('lst-ahead').hidden = !shown;
    $('lst-ahead-line').textContent = shown ? lstAheadLine(held, input.exitAvailable && !(input.exitMode === 'weth' && r.holdingAfterExit < 0) ? after : null) : '';
    const setup = JSON.stringify({ ...input, days: null, discount: null });
    if (!shown || setup === aheadRoomFor) return;
    aheadRoomFor = setup;
    const top = Number($('lst-discount').max), last = Number($('lst-days').max);
    // Most of what changes the line happens at small discounts.
    const pairs = Array.from({ length: 25 }, (_, step) => ({ input: { ...input, discount: top * (step / 24) ** 3 }, start }))
      .map(one => [daysToMatch(one), input.exitAvailable ? daysToMatch(one, input.exitMode) : null]);
    keepRoom($('lst-ahead-line'), ...longest(lstAheadVersions(pairs, last, input.rateChange && input.laterAPR > input.borrowAPR)));
  }
  function chart(result) {
    const { input, end } = result;
    if (end.debt === 0) {
      $('lst-health-chart').hidden = true;
      $('lst-chart-caption').textContent = 'No WETH debt, so there is no loan liquidation boundary.';
      return;
    }
    $('lst-health-chart').hidden = false;
    const atRate = end.collateral * result.rate * input.threshold / 100 / end.debt;
    const ceiling = Math.max(1.2, atRate * 1.1), left = 65, right = 590, top = 20, bottom = 195;
    const y = health => bottom - health / ceiling * (bottom - top);
    $('lst-chart-market').setAttribute('d', `M${left} ${y(atRate)}L${right} ${y(atRate * 0.5)}`);
    $('lst-chart-rate').setAttribute('d', `M${left} ${y(atRate)}H${right}`);
    $('lst-chart-boundary').setAttribute('d', `M${left} ${y(1)}H${right}`);
    $('lst-chart-dot').setAttribute('cx', left + input.discount / 50 * (right - left));
    $('lst-chart-dot').setAttribute('cy', y(end.healthFactor));
    $('lst-chart-top').textContent = fmt(ceiling, 1);
    $('lst-chart-caption').textContent = 'At ' + formatTokenQuantity(input.discount, 6) + '% discount, the selected oracle gives health factor ' + healthLabel(end.healthFactor) + '. Boundary oracle price: ' + tokens(result.boundaryPrice) + ' per wstETH.';
    $('lst-health-chart').setAttribute('aria-label', $('lst-chart-caption').textContent + ' Market-oracle health falls with the discount; conversion-rate-oracle health stays constant.');
  }
  function render(save = false, resetScenes = false) {
    revision++;
    $('lst-share-url').hidden = true;
    $('lst-share-status').textContent = '';
    $('lst-save-status').textContent = '';
    const input = read(), errors = validateLST(input);
    readComparison(input);
    $('lst-target-settings').hidden = input.buildMode !== 'target';
    $('lst-round-settings').hidden = input.buildMode !== 'rounds';
    $('lst-build-flash-setting').hidden = input.buildMode !== 'target';
    const targetLimit = ['maxLTV', 'swapCost', 'buildFlashFee'].some(key => errors[key]) ? null : targetExposureLimit(input);
    for (const mode of ORACLES) $('lst-oracle-' + mode).setAttribute('aria-pressed', String(input.oracleMode === mode));
    $('lst-target-limit').textContent = targetLimit === null ? 'Check the build costs and maximum LTV to calculate the limit.'
      : 'Target limit: ' + formatTokenQuantity(Math.min(50, Math.floor((targetLimit + 1e-12) * 1000) / 1000), 3) + '× at these costs and maximum LTV.';
    $('lst-target-execution-note').hidden = input.buildMode !== 'target';
    for (const button of document.querySelectorAll('[data-lst-target]')) {
      const target = Number(button.dataset.lstTarget);
      button.disabled = targetLimit === null || target > targetLimit + 1e-12;
      button.setAttribute('aria-pressed', String(input.targetExposure === target));
    }
    for (const destination of ['weth', 'wsteth']) {
      $('lst-exit-' + destination).setAttribute('aria-pressed', String(input.exitMode === destination));
      $('lst-exit-' + destination + '-card').dataset.selected = String(input.exitMode === destination);
    }
    firstInvalid = LST_KEYS.find(key => errors[key]);
    for (const key of LST_KEYS) {
      inputField(key).setAttribute('aria-invalid', String(!!errors[key]));
      $('lst-' + key + '-error').hidden = !errors[key];
      $('lst-' + key + '-error').textContent = errors[key] || '';
    }
    $('lst-invalid').hidden = !firstInvalid && !comparisonError;
    $('lst-save').disabled = !!firstInvalid || !!comparisonError;
    $('lst-share').disabled = !!firstInvalid || !!comparisonError;
    $('lst-rate-change-fields').hidden = !input.rateChange && !errors.changeDay && !errors.laterAPR;
    $('lst-rounds-value').textContent = Number.isFinite(input.rounds) ? counted(fmt(input.rounds, 0), 'round') : 'Check value';
    for (const [key, { unit }] of Object.entries(exactControls)) {
      const slider = $('lst-' + key);
      if (!errors[key]) slider.value = input[key];
      slider.setAttribute('aria-invalid', String(!!errors[key]));
      slider.setAttribute('aria-valuetext', errors[key] ? 'Check the entered value' : formatTokenQuantity(input[key], 6) + ' ' + unit);
    }
    displayView();
    for (const id of ['lst-build-scene', 'lst-hold-results', 'lst-accounting', 'lst-chart-details', 'lst-exit-scene', 'lst-exit-outcome']) $(id).hidden = !!firstInvalid;
    $('lst-carry-threshold').hidden = !!firstInvalid;
    if (firstInvalid) $('lst-ahead-line').textContent = '';
    $('lst-break-even-note').hidden = !!firstInvalid;
    if (firstInvalid) {
      $('lst-exit-threshold').hidden = true;
      displayComparison(null, !!comparison);
      zone.clear();
      current = null;
      $('lst-build-summary').textContent = 'Check the inputs to calculate this loop.';
      $('lst-build-risk').textContent = '';
      for (const mode of ORACLES) $('lst-oracle-' + mode + '-price').textContent = 'Check inputs';
      $('lst-carry-value').textContent = 'Check inputs';
      $('lst-carry-health').textContent = 'Unavailable';
      $('lst-exit-status').textContent = 'Exit preview unavailable until the inputs are valid.';
      $('lst-exit-status').dataset.state = 'unavailable';
      $('lst-exit-comparison-note').textContent = 'Check the highlighted assumptions to compare the exits.';
      for (const destination of ['weth', 'wsteth']) {
        $('lst-exit-' + destination + '-value').textContent = 'Check inputs';
        $('lst-exit-' + destination + '-versus').hidden = true;
        $('lst-exit-' + destination + '-note').textContent = 'No outcome is shown until the assumptions are valid.';
      }
      $('lst-liquidation').hidden = !['repayPercent', 'bonus'].includes(firstInvalid);
      $('lst-liquidation-results').hidden = true;
      return;
    }
    current = calculateLST(input);
    const pair = comparison ? calculateLSTComparison(input, comparison) : null;
    displayComparison(pair);
    zone.render(current, pair?.reference ?? null, !!pair);
    const r = current, p = r.end;
    $('lst-build-summary').textContent = (r.start.debt === 0 ? 'No borrowing: ' : input.buildMode === 'target' ? 'Flash-assisted build: ' : 'After all rounds: ') + formatTokenQuantity(r.exposure, 3) + '× starting wstETH · ' + tokens(r.start.collateral, 'wstETH') + ' supplied · ' + tokens(r.start.debt) + ' owed.';
    $('lst-build-risk').textContent = 'Starting LTV: ' + fmt(r.start.debt / r.start.collateralValue * 100, 2) + '% · Health factor: ' + healthLabel(r.start.healthFactor) + '. Collateral / net equity after build costs: ' + fmt(r.start.collateralValue / r.start.net, 3) + '×.';
    $('lst-target-help').textContent = formatTokenQuantity(input.targetExposure, 6) + '× means ' + tokens(input.collateral * input.targetExposure, 'wstETH') + ' from your original ' + tokens(input.collateral, 'wstETH') + ', before interest. This measures staked-token holdings, not net ETH price exposure.';
    buildScene.render(r, resetScenes);
    exitScene.render(r, resetScenes);
    $('lst-net').textContent = tokens(p.net);
    $('lst-usd').textContent = usd(p.net * input.ethUSD) + ' at ' + usd(input.ethUSD) + '/ETH';
    $('lst-holding').textContent = tokens(r.holding);
    $('lst-difference').textContent = signed(r.vsHolding);
    $('lst-carry-value').textContent = compactDifference(r.vsHolding);
    $('lst-carry-value').title = signed(r.vsHolding);
    $('lst-carry-health').textContent = healthLabel(p.healthFactor);
    $('lst-health').textContent = healthLabel(p.healthFactor);
    $('lst-debt').textContent = tokens(p.debt);
    const balanceScale = Math.max(p.collateralValue, p.debt);
    $('lst-collateral-bar').setAttribute('width', balanceScale > 0 ? p.collateralValue / balanceScale * 500 : 0);
    const debtWidth = balanceScale > 0 ? p.debt / balanceScale * 500 : 0;
    for (const id of ['lst-debt-bar', 'lst-debt-pattern']) $(id).setAttribute('width', debtWidth);
    renderLines(r);
    $('lst-balance-chart').setAttribute('aria-label', $('lst-balance-label').textContent);
    $('lst-health-state').dataset.state = p.status;
    for (const mode of ORACLES) $('lst-oracle-' + mode + '-price').textContent = oraclePrices(r)[mode];
    $('lst-path-note').hidden = r.firstRateBoundary === null;
    $('lst-path-note').textContent = r.firstRateBoundary === null ? '' : 'The assumed rates reach the liquidation boundary around day ' + fmt(r.firstRateBoundary, 1) + ', even before applying the endpoint discount. Later balances are a no-liquidation thought experiment; an actual position may already have changed.';
    $('lst-conversion').textContent = tokens(r.rate, 'stETH / wstETH');
    $('lst-market').textContent = tokens(p.marketPrice, 'WETH / wstETH');
    $('lst-oracle').textContent = tokens(p.oraclePrice, 'WETH / wstETH');
    $('lst-rate-summary').textContent = 'Borrow APR compounds continuously: ' + fmt((Math.exp(input.borrowAPR / 100) - 1) * 100) + '% equivalent APY at the initial rate.' + (input.rateChange ? ' The rate changes on day ' + input.changeDay + '.' : ' It stays fixed in this scenario.');
    pairs('lst-ledger', [
      ['Starting wstETH value', tokens(r.initialValue)], ['Build swap losses', signed(-r.buildCosts)],
      ...(input.buildMode === 'target' ? [['Build flash loan fee', signed(-r.buildFlashCost)]] : []),
      ['Staking growth · through conversion rate', signed(r.stakingGain)],
      ['Additional collateral lending growth', signed(r.lendingGain)],
      ['WETH borrowing interest', signed(-r.borrowInterest)], ['Market discount on all collateral', signed(-r.discountLoss)],
      ['Assets minus debt', tokens(p.net)],
    ]);
    for (const id of ['lst-break-even-name', 'lst-exit-break-even-name']) $(id).textContent = input.rateChange ? 'Average borrow APR' : 'Borrow APR';
    for (const id of ['lst-break-even-value', 'lst-exit-rate-before']) $(id).textContent = breakEvenRate(r.breakEvenAPR);
    for (const id of ['lst-average-apr', 'lst-exit-rate-yours']) $(id).textContent = fmt(r.averageBorrowAPR) + '%';
    for (const id of ['lst-break-even-discount', 'lst-exit-discount-before']) $(id).textContent = breakEvenDiscount(r.breakEvenDiscount);
    for (const id of ['lst-current-discount', 'lst-exit-discount-yours']) $(id).textContent = fmt(input.discount) + '%';
    const held = daysToMatch(r), exitHeld = daysToMatch(r, input.exitMode);
    renderAhead(r, held, exitHeld, !!pair);
    for (const id of ['lst-break-even-days', 'lst-exit-days-before']) $(id).textContent = breakEvenDays(held);
    for (const id of ['lst-current-days', 'lst-exit-days-yours']) $(id).textContent = formatTokenQuantity(input.days, 1);
    $('lst-break-even-line').textContent = p.debt === 0
      ? (r.vsHolding > 0 ? 'With no loan, the additional lending yield puts this ahead of holding.' : 'With no loan, this is the same as holding.')
      : lstBreakEvenLine(r, held);
    const rateNote = p.debt === 0 ? '' : r.breakEvenAPR === null ? 'A break-even borrow rate needs a loan and time for interest to accrue.'
      : r.breakEvenAPR < 0 ? 'Matching holding would require a borrowing subsidy at these assumptions.' : '';
    $('lst-break-even-note').hidden = !rateNote;
    $('lst-break-even-note').textContent = rateNote;
    chart(r);
    $('lst-liquidation').hidden = !r.liquidation;
    $('lst-liquidation-results').hidden = false;
    if (r.liquidation) {
      const l = r.liquidation;
      const weth = amount => formatTokenQuantity(amount, 5) + ' WETH';
      pairs('lst-liquidation-results', [
        ['WETH repaid by the liquidator', weth(l.repay)], ['wstETH removed', tokens(l.seized, 'wstETH')],
        ['Bonus at oracle valuation', weth(l.bonusAtOracle)], ['Market value of all removed collateral', weth(l.marketValueTaken)],
        ['wstETH remaining', tokens(l.remaining.collateral, 'wstETH')], ['WETH debt remaining', weth(l.remaining.debt)],
        ['Net market value after this event', weth(l.remaining.net)],
      ]);
    }
    $('lst-exit-status').textContent = lstExitCopy(r);
    $('lst-exit-status').dataset.state = r.exit.status;
    pairs('lst-exit-outcome', lstExitFacts(r));
    // Break-evens need a loan, an exit that is not blocked, and a holding sale that covers its own costs.
    $('lst-exit-threshold').hidden = p.debt === 0 || !['complete', 'shortfall'].includes(r.exit.status) || input.exitMode === 'weth' && r.holdingAfterExit < 0;
    $('lst-exit-rate-after').textContent = breakEvenRate(r.exit.breakEvenAPR);
    $('lst-exit-discount-after').textContent = breakEvenDiscount(r.exit.breakEvenDiscount);
    $('lst-exit-days-after').textContent = breakEvenDays(exitHeld);
    $('lst-exit-break-even-line').textContent = lstBreakEvenLine(r, exitHeld, input.exitMode);
    $('lst-exit-comparison-note').textContent = r.exit.status === 'complete'
      ? (p.debt > 0 ? 'Both routes clear the debt. ' : 'There is no debt to repay. ') + 'Keeping wstETH avoids selling the retained tokens, which still carry staking exposure and market risk. Its displayed WETH value is a valuation at this price.'
      : 'Neither exit runs under these assumptions. Review the reason below; no collateral moves and no debt is cleared in the preview.';
    for (const destination of ['weth', 'wsteth']) {
      const e = r.exits[destination], complete = e.status === 'complete';
      $('lst-exit-' + destination + '-value').textContent = !complete ? 'Exit not run'
        : destination === 'weth' ? tokens(e.cash) : tokens(e.retained, 'wstETH');
      const versus = $('lst-exit-' + destination + '-versus');
      versus.textContent = lstExitVersusHolding(r, destination);
      versus.hidden = !versus.textContent;
      $('lst-exit-' + destination + '-note').textContent = !complete ? 'The position and debt remain in place.'
        : destination === 'weth' ? 'After repayment and costs. No wstETH or loan remains.'
          : 'Market value now: ' + tokens(e.remaining.net) + '. No loan remains; the unsold tokens stay invested.';
    }
    if (save && !comparisonError) persist(input);
  }
  function changeView(next) {
    const previous = view;
    view = next;
    displayView();
    if (!current || comparisonError || !active()) return;
    // Looking through an older link follows the stage in this tab only. A stage
    // change can update Home and the draft only for the reader's current setup.
    const { input } = current;
    const hash = lstHash(input, view, comparison);
    followSetup(hash);
    if (isLendingLessonExample()) return;
    const draft = readLSTDraft();
    if (draft.status === 'ready' && lstHash(draft.input, view, draft.comparison) === hash) {
      saveLSTDraft(input, view, undefined, comparison);
      if (readExperimentLocation()?.route === 'lending.html' + lstHash(input, previous, comparison)) saveExperimentLocation(LST_MODEL, hash);
    }
  }
  for (const name of LST_VIEWS) $('lst-view-' + name).addEventListener('click', () => changeView(name));
  for (const [id, target] of [['lst-to-hold', 'hold'], ['lst-to-exit', 'exit'], ['lst-check-exit', 'exit']]) $(id).addEventListener('click', () => {
    changeView(target);
    $('lst-view-' + target).focus();
    $('lending-lst').scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  $('lst-compare-toggle').addEventListener('change', () => {
    render(true);
    if ($('lst-compare-toggle').checked) $('lst-reference-target').focus();
  });
  $('lst-reference-target').addEventListener('input', () => render(true));
  for (const id of ['lst-comparison-edit', 'lst-comparison-build']) $(id).addEventListener('click', () => {
    changeView('build');
    $(id === 'lst-comparison-edit' ? 'lst-targetExposure' : 'lst-buildMode').focus();
  });
  for (const key of LST_KEYS) inputField(key).addEventListener('input', () => {
    if (key === 'buildMode') {
      // Leave an invalid, unsaved edit behind when switching construction modes.
      // Valid preferences are retained and saved, including the inactive mode.
      const inactive = $('lst-buildMode').value === 'rounds'
        ? [['targetExposure', 1, 50], ['buildFlashFee', 0, 5]] : [['rounds', 0, 8], ['borrowPercent', 1, 95]];
      for (const [name, min, max] of inactive) {
        const field = $('lst-' + name), value = readNumber(field);
        if (!Number.isFinite(value) || value < min || value > max || name === 'rounds' && !Number.isInteger(value)) field.value = LST_DEFAULTS[name];
      }
    }
    render(true, key === 'buildMode');
  });
  for (const [key, { step }] of Object.entries(exactControls)) {
    const slider = $('lst-' + key);
    slider.addEventListener('input', () => {
      // Pointer movement uses comfortable increments; typed and restored values
      // keep the model's full supported precision.
      inputField(key).value = Math.round(Number(slider.value) / step) / (1 / step);
      render(true);
    });
    slider.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (!direction && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      const minimum = Number(slider.min), maximum = Number(slider.max);
      const next = event.key === 'Home' ? minimum : event.key === 'End' ? maximum
        : Number((Number(slider.value) + direction * step).toPrecision(12));
      inputField(key).value = Math.max(minimum, Math.min(maximum, next));
      render(true);
    });
  }
  for (const mode of ORACLES) $('lst-oracle-' + mode).addEventListener('click', () => { $('lst-oracleMode').value = mode; render(true); });
  for (const button of document.querySelectorAll('[data-lst-target]')) button.addEventListener('click', () => {
    $('lst-targetExposure').value = button.dataset.lstTarget; render(true);
  });
  for (const destination of ['weth', 'wsteth']) $('lst-exit-' + destination).addEventListener('click', () => {
    $('lst-exitMode').value = destination; render(true, true);
    if (current) {
      $('lst-exit-scene-title').focus({ preventScroll: true });
      $('lst-exit-scene').scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  });
  $('lst-fix').addEventListener('click', () => {
    const field = firstInvalid ? inputField(firstInvalid) : comparisonError ? $('lst-reference-target') : null;
    if (!field) return;
    const panel = field.closest('.lst-panel');
    changeView(panel.id.replace('lst-', ''));
    for (let parent = field.parentElement; parent; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
    field.focus();
  });
  const leaveLesson = () => { $('lst-lesson-prompt').hidden = true; };
  $('lst-reset').addEventListener('click', () => {
    leaveLesson();
    view = 'build'; write(LST_DEFAULTS); writeComparison(); render(true, true);
    $('lst-view-build').focus({ preventScroll: true });
    $('lending-lst').scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  $('lst-share').addEventListener('click', async () => {
    if (!current || comparisonError) return;
    const currentRevision = revision, url = new URL(location.pathname, location.origin);
    url.hash = lstHash(current.input, view, comparison);
    try {
      await navigator.clipboard.writeText(url.href);
      if (currentRevision === revision) $('lst-share-status').textContent = 'Setup link copied with all assumptions.';
    } catch {
      if (currentRevision !== revision) return;
      $('lst-share-url').value = url.href; $('lst-share-url').hidden = false;
      $('lst-share-url').focus(); $('lst-share-url').select();
      $('lst-share-status').textContent = 'Copy the selected link.';
    }
  });
  // Home's link and a reload name the setup this browser already has.
  function isKept(link) {
    const own = readLSTDraft();
    return own.status === 'ready' && lstHash(own.input, own.view, own.comparison) === lstHash(link.input, link.view, link.comparison);
  }
  function loadRoute() {
    const link = readLSTHash(location.hash);
    $('lst-route-note').hidden = link.status !== 'invalid';
    if (link.status === 'ready') {
      write(link.input); writeComparison(link.comparison); view = link.view; render(false, true);
      $('lst-storage').textContent = linkedSetupNote(isKept(link) && KEPT);
    }
    return link;
  }
  write(stored.input);
  writeComparison(stored.comparison);
  render();
  if (stored.status === 'invalid') $('lst-storage').textContent = 'The saved working copy could not be read. Defaults are shown; the stored copy is unchanged until you edit.';
  else if (stored.status === 'unavailable') $('lst-storage').textContent = 'Browser saving is unavailable. Copy a link to keep your setup.';
  else if (stored.status === 'ready' && !isLendingLessonExample()) $('lst-storage').textContent = KEPT;
  const initial = loadRoute();
  // A lesson's link names the part of the lab its subject is on: the market discount, with its health
  // factor on the same screen (above the slider on a phone, under it elsewhere), or one liquidation. Its answer
  // links also bring a question, shown beside the control it names. The page lands there once.
  if (arrival?.lab === 'lst' && isLendingLessonExample() && initial.status === 'ready' && initial.view === 'hold' && current) {
    const prompt = lendingPrompt(arrival.ask), discount = $('lst-discount').closest('.lst-slider-field');
    if (arrival.place === 'liquidation' && current.liquidation) {
      $('lst-primary-details').open = true; $('lst-liquidation').open = true;
      if (prompt) showLessonPrompt($('lst-lesson-prompt'), prompt, $('lst-liquidation').querySelector('.lst-fields'));
      else landOnLessonPlace($('lst-liquidation-summary'));
    } else if (arrival.place === 'discount') {
      if (prompt) showLessonPrompt($('lst-lesson-prompt'), prompt, $('lst-carry-preview'));
      else landOnLessonPlace(onPhone.matches ? $('lst-carry-preview') : discount, discount);
    }
  }
  window.addEventListener('hashchange', () => { leaveLesson(); loadRoute(); });
  return {
    getExperimentDraft: () => current && !comparisonError ? { model: LST_MODEL, inputs: { ...current.input }, origin: null, ...(comparison ? { comparison: { ...comparison } } : {}) } : null,
    setExperiment(entry) { write(entry.inputs); writeComparison(entry.comparison); view = 'hold'; render(false, true); if (current && !comparisonError) persist(current.input); },
  };
}
