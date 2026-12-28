import { readNumber } from '../lib/number-field.js';
import { followSetup, KEPT_SETUP, LINKED_SETUP } from '../lib/setup-address.js';
import { DEPOSIT, SPLIT_DEFAULTS, SPLIT_MODEL, splitDeposit, splitInputErrors } from '../models/split-yield-v1.js';
import { readSplitDraft, readSplitSetup, saveSplitDraft, splitHash } from '../data/split-yield-state.js';
import { saveExperimentLocation } from '../data/experiment-location.js';
import { fmt, shownDifference } from '../lib/format.js';
import { defaultYieldExit, yieldExitErrors } from '../models/split-yield-exit-v1.js';
import { showMaturity, showExit } from '../lib/split-yield-results.js';
import { drawYieldPath } from '../lib/split-yield-chart.js';
import { readYieldArrival, yieldExampleSource, yieldFromHome, yieldPrompt } from '../lib/yield-links.js';
import { showLessonPrompt, landOnLessonPlace } from '../lib/lesson-landing.js';
import { onPhone, phoneOrder } from '../lib/phone-order.js';

const fields = { ytPrice: 'split-price', days: 'split-days', firstApy: 'split-first', secondApy: 'split-second', budget: 'split-budget' };
const cash = value => fmt(value) + ' USDC';
const plain = value => value.toLocaleString('en-US', { maximumFractionDigits: 6 });
const dayCount = count => count + (count === 1 ? ' day' : ' days');
const $ = id => document.getElementById(id);
const setText = (id, value) => { $(id).textContent = value; };
// The lab’s own later rate, or its first rate where the reader is already at that one or above it.
const otherRate = rate => rate < SPLIT_DEFAULTS.secondApy ? SPLIT_DEFAULTS.secondApy : SPLIT_DEFAULTS.firstApy;

function showDeposit(input, stage) {
  const deposit = splitDeposit(input);
  const day = { purchase: 0, change: input.switchDay, maturity: input.days }[stage];
  const earned = drawYieldPath(input, day, deposit.ytCost);
  const difference = shownDifference(earned, deposit.ytCost);
  // With one rate for the whole term the slider changes nothing, so the line under it says so and offers another.
  const same = input.firstApy === input.secondApy;
  const rates = same ? 'Both rates are ' + plain(input.firstApy) + '%, so the day makes no difference.'
    : plain(input.firstApy) + '% APY for ' + dayCount(input.switchDay) + ', then '
    + plain(input.secondApy) + '% for ' + dayCount(input.days - input.switchDay) + '.';
  $('split-try-rate').hidden = !same;
  setText('split-try-rate', 'Try ' + otherRate(input.firstApy) + '% from that day →');
  setText('split-pt-cost', cash(deposit.ptCost));
  setText('split-yt-cost', cash(deposit.ytCost));
  setText('split-basis-cost', cash(deposit.ytCost));
  setText('split-cost-label', 'YT cost · ' + cash(deposit.ytCost));
  setText('split-switch-value', 'Day ' + input.switchDay);
  $('split-switch').setAttribute('aria-valuetext', 'Day ' + input.switchDay + ' of ' + input.days);
  setText('split-rates', rates);
  setText('split-end-label', 'Day ' + input.days + ' · maturity');
  const finalNote = day < input.days ? ' The path reaches ' + cash(deposit.netInterest) + ' at maturity.' : '';
  setText('yield-chart-description', rates + ' The YT cost ' + cash(deposit.ytCost) + '. Net interest earned by day '
    + day + ' is ' + cash(earned) + '.' + finalNote);
  let reading;
  if (stage === 'purchase') {
    // True at every rate, 0% included.
    reading = 'The YT buyer pays ' + cash(deposit.ytCost) + ' for the right to any interest the ' + plain(DEPOSIT) + ' USDC deposit earns before maturity.';
  } else {
    const moment = day === input.days ? 'At maturity' : 'By day ' + day;
    const gap = Math.abs(difference) < 0.005 ? 'matching the purchase price to the nearest cent.'
      : difference > 0 ? cash(difference) + ' above the purchase price.'
      : cash(-difference) + ' short of the purchase price.';
    reading = moment + ', YT has earned ' + cash(earned) + ' after fees, ' + gap;
    if (day === input.days) reading += ' PT can now redeem the 1,000 USDC principal.';
  }
  setText('split-reading', reading);
}

export function initSplitYield() {
  // A lesson's setup or the recorded sDAI month, opened as an example. Its link can name
  // where to land and which question to show. Both are read once and leave the address.
  // The marker stays: see lib/yield-links.js.
  const example = yieldExampleSource(location.search);
  const fromHome = yieldFromHome(location.search);
  const arrival = readYieldArrival(location.search);
  if (arrival.marked) history.replaceState(history.state, '', location.pathname + arrival.search + location.hash);
  const slider = $('split-switch');
  // The slider and what it decides, then the two tokens in full.
  phoneOrder([
    [$('split-title').parentElement, document.querySelector('.yield-path')],
    [$('split-reading'), $('split-try-rate')],
    // The exit day, what each strategy is then worth, and the market's rate.
    [$('exit-strategies'), $('split-exit-day').parentElement],
  ]);
  const exitDay = $('split-exit-day');
  const exitApy = $('split-exit-apy');
  const stages = [...document.querySelectorAll('[data-stage]')];
  let stage = 'maturity';
  let switchFraction;
  let exitFraction;
  let selling = false;
  let shareable = '';
  let copyRequest = 0;

  // Why the lab opened with something else than the reader asked for.
  function notice(message) {
    setText('yield-notice', message);
    $('yield-notice').hidden = !message;
    $('yield-notice').style.visibility = '';
  }
  function setStage(next) {
    stage = next;
    for (const button of stages) button.setAttribute('aria-pressed', String(button.dataset.stage === stage));
  }
  function setSelling(selected) {
    selling = selected;
    $('split-mode-exit').setAttribute('aria-pressed', String(selling));
    $('split-mode-maturity').setAttribute('aria-pressed', String(!selling));
    $('split-exit-controls').hidden = !selling;
  }
  // sale: the early-sale day and rate to start from while the maturity view is open.
  function fill(input, exit = null, sale = null) {
    for (const [key, id] of Object.entries(fields)) $(id).value = input[key];
    slider.max = input.days;
    slider.value = input.switchDay;
    switchFraction = input.switchDay / input.days;
    const setup = exit ?? sale ?? defaultYieldExit(input.days);
    exitDay.max = input.days;
    exitDay.value = setup.exitDay;
    exitApy.value = setup.exitApy;
    exitFraction = setup.exitDay / input.days;
    setSelling(Boolean(exit));
    setStage('maturity');
  }
  function render({ edited = false } = {}) {
    const input = {};
    for (const [key, id] of Object.entries(fields)) input[key] = readNumber($(id));
    input.switchDay = slider.valueAsNumber;
    const exit = selling ? { exitDay: exitDay.valueAsNumber, exitApy: readNumber(exitApy) } : null;
    const errors = splitInputErrors(input);
    const marketInvalid = Object.keys(errors).some(key => key !== 'budget');
    for (const [key, id] of Object.entries(fields)) {
      $(id).setAttribute('aria-invalid', String(Boolean(errors[key])));
      setText(id + '-error', errors[key] || '');
      $(id + '-error').hidden = !errors[key];
    }
    slider.disabled = marketInvalid;
    $('yield-plot-panel').hidden = marketInvalid;
    // On a phone the reading stands above the chart, outside its panel.
    $('split-reading').hidden = marketInvalid;
    $('yield-path-error').hidden = !marketInvalid;
    const exitErrors = selling ? yieldExitErrors(input, exit) : {};
    exitDay.disabled = Boolean(errors.days);
    exitApy.setAttribute('aria-invalid', String(Boolean(exitErrors.exitApy)));
    setText('split-exit-apy-error', exitErrors.exitApy || '');
    $('split-exit-apy-error').hidden = !exitErrors.exitApy;
    if (selling) {
      setText('exit-day-label', errors.days ? '—' : 'Day ' + exit.exitDay);
      setText('exit-time-left', errors.days ? 'Check the term above.' : dayCount(input.days - exit.exitDay) + ' until maturity.');
      exitDay.setAttribute('aria-valuetext', 'Day ' + exit.exitDay + ' of ' + exitDay.max);
    }
    const invalid = marketInvalid || Boolean(errors.budget) || Object.keys(exitErrors).length > 0;
    $('split-comparison-results').hidden = invalid || selling;
    $('split-exit-results').hidden = invalid || !selling;
    $('split-comparison-error').hidden = !invalid;
    // On a phone the three amounts stand above the rate. They stay there while it is being typed.
    if (selling && invalid) for (const id of ['pt', 'yt', 'hold']) { setText('exit-' + id + '-value', '—'); setText('exit-' + id + '-change', ''); }
    $('split-share').disabled = invalid;
    if (marketInvalid) {
      for (const id of ['split-pt-cost', 'split-yt-cost', 'split-basis-cost', 'split-switch-value', 'split-rates']) setText(id, '—');
      $('split-try-rate').hidden = true;
    } else showDeposit(input, stage);
    shareable = '';
    if (!invalid) {
      if (selling) showExit(input, exit);
      else showMaturity(input);
      shareable = splitHash(input, exit);
    }
    if (!edited) return;
    // The message goes with the first change. Its room stays, so the slider below it does too.
    $('yield-notice').style.visibility = 'hidden';
    copyRequest++;
    $('split-link-label').hidden = true;
    setText('split-action-status', '');
    if (!shareable) return;
    if (location.hash === '#early-exit' || new URLSearchParams(location.hash.slice(1)).has('yield')) {
      followSetup(shareable);
    }
    if (example) return;
    const saved = saveSplitDraft(shareable, undefined, { exitDay: exitDay.valueAsNumber, exitApy: readNumber(exitApy) });
    saveExperimentLocation(SPLIT_MODEL, shareable);
    setText('split-storage', saved ? KEPT_SETUP : 'This browser could not save your changes. Copy the setup link to keep them.');
  }

  // Returns what the address asked for: a setup of its own, and the early-sale comparison.
  function restore(arriving) {
    const draft = readSplitDraft();
    let inputs = draft.inputs || SPLIT_DEFAULTS;
    let exit = draft.exit ?? null, sale = draft.sale ?? null;
    let jumpToExit = location.hash === '#early-exit';
    if (jumpToExit) exit ??= sale ?? defaultYieldExit(inputs.days);
    let message = draft.status === 'invalid' ? 'Your previous setup could not be read. Showing the original example.' : '';
    // Whose setup is on screen. An example's edits are never the reader's own.
    let whose = draft.status === 'unavailable' ? 'Local saving is unavailable. You can explore and copy a setup link.'
      : draft.inputs && !example ? KEPT_SETUP : '';
    let shared = null;
    try {
      shared = readSplitSetup(location.hash);
      if (shared) {
        // Home's link and a reload name the reader's own setup, so its early sale comes back with it.
        if (example || !draft.inputs || splitHash(shared.inputs) !== splitHash(draft.inputs)) sale = null;
        inputs = shared.inputs;
        exit = shared.exit;
        jumpToExit = Boolean(exit);
        message = '';
        whose = example === 'case' ? 'Example from the recorded sDAI month. Explore in this tab, or copy a setup link to keep your changes.'
          : example ? 'Lesson example. Explore in this tab, or copy a setup link to keep your changes.'
          // Home's link and a reload name the setup this browser already has.
          : draft.inputs && splitHash(inputs, exit) === splitHash(draft.inputs, draft.exit) ? KEPT_SETUP
          : arriving && fromHome ? '' : LINKED_SETUP;
      }
    } catch {
      message = 'This yield setup link could not be read. Showing ' + (draft.inputs ? 'your last saved setup.' : 'the original example.');
    }
    fill(inputs, exit, sale);
    copyRequest++;
    $('split-link-label').hidden = true;
    setText('split-action-status', '');
    notice(message);
    setText('split-storage', whose);
    render();
    return { shared: Boolean(shared), jumpToExit };
  }
  const leaveLesson = () => { $('yield-lesson-prompt').hidden = true; };
  // arriving: the page has just opened. A landing and a lesson's question happen once.
  function open(arriving = false) {
    const { shared, jumpToExit } = restore(arriving);
    if (arriving && (example || fromHome) && shared && arrival.place === 'path') {
      // The panel with the slider: its heading under the site header, and an
      // answer link's question between the heading and the slider.
      const panel = document.querySelector('.yield-path'), prompt = yieldPrompt(arrival.ask);
      if (prompt) showLessonPrompt($('yield-lesson-prompt'), prompt, null, panel);
      else landOnLessonPlace(panel, $('path-title'));
    } else if (arriving && shared && arrival.place === 'split') {
      // A wider screen opens with the two buyers in view.
      if (onPhone.matches) landOnLessonPlace($('split-title').parentElement, $('split-title'));
    } else if (jumpToExit) landOnLessonPlace($('comparison'), $('comparison-title'));
  }
  for (const id of Object.values(fields)) $(id).addEventListener('input', () => {
    const days = readNumber($('split-days'));
    if (id === 'split-days' && !splitInputErrors({ ...SPLIT_DEFAULTS, days }).days) {
      slider.max = exitDay.max = days;
      slider.value = Math.round(days * switchFraction);
      exitDay.value = Math.round(days * exitFraction);
    }
    render({ edited: true });
  });
  slider.addEventListener('input', () => {
    switchFraction = slider.valueAsNumber / Number(slider.max);
    render({ edited: true });
  });
  $('split-try-rate').addEventListener('click', () => {
    $('split-second').value = otherRate(readNumber($('split-first')));
    render({ edited: true });
    // The button has done its work and is gone. The slider beside it now matters.
    slider.focus({ preventScroll: true });
  });
  exitDay.addEventListener('input', () => {
    exitFraction = exitDay.valueAsNumber / Number(exitDay.max);
    render({ edited: true });
  });
  exitApy.addEventListener('input', () => render({ edited: true }));
  for (const button of document.querySelectorAll('[data-exit-rate]')) button.addEventListener('click', () => {
    exitApy.value = button.dataset.exitRate;
    render({ edited: true });
  });
  for (const mode of ['maturity', 'exit']) $('split-mode-' + mode).addEventListener('click', () => {
    setSelling(mode === 'exit');
    render({ edited: true });
  });
  for (const button of stages) button.addEventListener('click', () => {
    setStage(button.dataset.stage);
    render();
  });
  $('yield-compare-link').addEventListener('click', event => {
    event.preventDefault();
    $('comparison-title').focus({ preventScroll: true });
    $('comparison').scrollIntoView({ block: 'start' });
  });
  $('split-share').addEventListener('click', async () => {
    if (!shareable) return;
    const request = ++copyRequest;
    const link = new URL(location.pathname, location.origin);
    link.hash = shareable;
    $('split-link').value = link.href;
    try {
      await navigator.clipboard.writeText(link.href);
      if (copyRequest === request) setText('split-action-status', 'Setup link copied.');
    } catch {
      if (copyRequest !== request) return;
      $('split-link-label').hidden = false;
      setText('split-action-status', 'Copy this link to reopen the same assumptions.');
      $('split-link').focus();
      $('split-link').select();
    }
  });
  $('split-reset').addEventListener('click', () => {
    leaveLesson();
    fill(SPLIT_DEFAULTS);
    render({ edited: true });
    setText('split-action-status', 'Original 90-day example restored.');
  });
  window.addEventListener('hashchange', () => { leaveLesson(); open(); });
  open(true);
}
