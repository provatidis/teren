import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LST_DEFAULTS, calculateLST } from '../../public/models/lst-loop-v2.js';
import { LST_DEFAULTS as LEGACY_DEFAULTS } from '../../public/models/lst-loop-v1.js';
import { lstHash, readLSTHash } from '../../public/lib/lst-links.js';
import { fmt } from '../../public/lib/format.js';
import { daysToMatch } from '../../public/models/lst-holding-time.js';
import { dragRangeToMax } from './touch-range.js';

export async function checkLSTComparison({ evaluate, click, fill, text, navigate, reload, base, call, downloadFile }) {
  await navigate(base + 'lending.html#lst-loops');
  const keys = ['teren-lst-loop-draft-v1', 'teren-experiment-location-v1', 'degenerator-experiments-v1', 'teren-loop-draft-v1'];
  const saved = await evaluate(`${JSON.stringify(keys)}.map(key=>[key,localStorage.getItem(key)])`);
  const draft = () => evaluate("JSON.parse(localStorage.getItem('teren-lst-loop-draft-v1'))");
  const value = id => evaluate(`document.getElementById(${JSON.stringify(id)}).value`);
  const card = kind => evaluate(`(()=>{const el=document.querySelector('[data-lst-comparison="${kind}"]');return el?{state:el.dataset.state,counterfactual:el.dataset.counterfactual,exitStatus:el.dataset.exitStatus,fields:Object.fromEntries([...el.querySelectorAll('[data-comparison-field]')].map(field=>[field.dataset.comparisonField,field.textContent]))}:null})()`);
  const pairLink = (input = LST_DEFAULTS, targetExposure = 2, view = 'hold') => base + 'lending.html' + lstHash(input, view, { targetExposure });
  const keyboard = async (key, code, keyCode) => {
    for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keyCode });
  };
  try {
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
    await click('lst-reset'); await click('lst-view-hold');
    assert.equal(await evaluate("document.getElementById('lst-compare-toggle').checked"), false);
    assert.equal(await card('primary'), null, 'A standalone setup does not silently acquire a reference.');
    await click('lst-compare-toggle'); await fill('lst-reference-target', '2');
    const primary = await card('primary'), reference = await card('reference');
    const originalInput = (await draft()).input;
    assert.equal(primary.state, 'ready'); assert.equal(reference.state, 'ready');
    assert.notEqual(primary.fields['before-exit'], reference.fields['before-exit']);
    await fill('lst-reference-target', '5');
    assert.deepEqual(await card('primary'), primary, 'Editing the reference cannot alter the main setup or its outcomes.');
    assert.deepEqual((await draft()).input, originalInput);
    assert.deepEqual((await draft()).comparison, { targetExposure: 5 });
    await fill('lst-reference-target', '3');
    assert.deepEqual((await card('primary')).fields, (await card('reference')).fields, 'Equal targets have equal balances, risk and exits.');
    await navigate(pairLink({ ...LST_DEFAULTS, targetExposure: 2 }, 3));
    assert.deepEqual((await card('primary')).fields, reference.fields, 'Swapping target sizes swaps outcomes without changing the benchmark.');
    assert.deepEqual((await card('reference')).fields, primary.fields);

    await navigate(pairLink(LST_DEFAULTS, 5));
    const healthy = [await card('primary'), await card('reference')];
    await fill('lst-discount-input', '10');
    const discounted = [await card('primary'), await card('reference')];
    for (let i = 0; i < 2; i++) {
      assert.equal(discounted[i].fields.health, healthy[i].fields.health, 'Conversion-rate valuation ignores a sale discount for loan health.');
      assert.notEqual(discounted[i].fields['before-exit'], healthy[i].fields['before-exit'], 'Both setups still lose market value.');
    }
    await click('lst-oracle-market');
    for (const [i, kind] of ['primary', 'reference'].entries()) {
      assert.ok(Number((await card(kind)).fields.health) < Number(discounted[i].fields.health), 'Market-oracle health falls for both setups.');
    }
    await fill('lst-days-input', '180.25'); await fill('lst-stakingAPY', '4');
    const updated = await draft();
    assert.equal(updated.input.days, 180.25); assert.equal(updated.input.stakingAPY, 4);
    assert.deepEqual(updated.comparison, { targetExposure: 5 }, 'All other assumptions remain shared rather than copied into a second model input.');
    assert.notEqual((await card('reference')).fields['before-exit'], discounted[1].fields['before-exit']);
    await click('lst-view-exit'); await click('lst-exit-wsteth'); await click('lst-view-hold');
    for (const kind of ['primary', 'reference']) {
      assert.match((await card(kind)).fields['exit-value'], / wstETH$/);
      assert.match((await card(kind)).fields['exit-difference'], / wstETH$/);
    }
    await click('lst-view-exit'); await click('lst-exit-weth'); await click('lst-view-hold');
    for (const kind of ['primary', 'reference']) assert.match((await card(kind)).fields['exit-value'], / WETH$/);
    console.log('PASS: live LST comparisons keep the original setup, share conditions, agree at equal targets and distinguish oracle health from sale value');

    const recovered = { ...LST_DEFAULTS, days: 730, stakingAPY: 20, borrowAPR: 100, rateChange: true, laterAPR: 0, changeDay: 90 };
    await navigate(pairLink(recovered, 5));
    const recoveredReference = await card('reference');
    assert.ok(Number(recoveredReference.fields.health) > 1, 'This fixture recovers above the boundary at the endpoint.');
    assert.match(recoveredReference.fields['before-exit'], /^\+/);
    assert.equal(recoveredReference.counterfactual, 'true');
    assert.equal(recoveredReference.exitStatus, 'boundary');
    assert.match(recoveredReference.fields['earlier-boundary'], /day.*no liquidation/i);
    assert.equal(recoveredReference.fields['exit-value'], 'Exit not run');
    assert.equal(recoveredReference.fields['exit-difference'], 'Unavailable');
    assert.equal((await card('primary')).exitStatus, 'complete');
    assert.equal(await evaluate("(()=>{const card=document.querySelector('[data-lst-comparison=reference]');const amount=card.querySelector('[data-comparison-field=before-exit]');return getComputedStyle(amount).color===getComputedStyle(card).color&&!card.querySelector('.gain,.positive,.success')})()"), true, 'A positive counterfactual is not styled as a successful realized return.');
    await navigate(pairLink({ ...LST_DEFAULTS, exitAvailable: false }, 2));
    for (const kind of ['primary', 'reference']) {
      assert.equal((await card(kind)).exitStatus, 'unavailable');
      assert.equal((await card(kind)).fields['exit-value'], 'Exit not run');
    }
    const personal = await draft();
    await navigate(pairLink(LST_DEFAULTS, 50));
    assert.equal((await card('primary')).state, 'ready');
    assert.equal((await card('reference')).state, 'unavailable');
    assert.match((await card('reference')).fields.unavailable, /maximum LTV/);
    assert.equal(await value('lst-reference-target'), '50', 'An infeasible reference is not silently reduced.');
    assert.deepEqual(await draft(), personal, 'A linked comparison leaves the current draft untouched.');
    await fill('lst-days-input', '11');
    assert.deepEqual((await draft()).comparison, { targetExposure: 50 });
    assert.equal(await evaluate("document.getElementById('lst-share').disabled"), false, 'A declared but infeasible reference can still be reproduced.');

    await navigate(pairLink());
    const valid = await draft(), validHash = await evaluate('location.hash'), mainNet = await text('lst-net');
    for (const invalid of ['', '0', '51']) {
      await fill('lst-reference-target', invalid);
      assert.equal(await evaluate("document.getElementById('lst-reference-target').getAttribute('aria-invalid')"), 'true');
      assert.ok((await text('lst-reference-target-error')).length > 0);
      assert.equal(await evaluate("document.getElementById('lst-share').disabled&&document.getElementById('lst-save').disabled"), true);
      assert.deepEqual(await draft(), valid); assert.equal(await evaluate('location.hash'), validHash);
      assert.equal(await text('lst-net'), mainNet, 'An invalid reference does not erase the valid main setup.');
      assert.equal(await evaluate("document.getElementById('lst-hold-results').hidden"), false);
    }
    await click('lst-view-exit');
    assert.equal(await evaluate("document.getElementById('lst-invalid').hidden"), false, 'An invalid reference remains discoverable outside Hold.');
    await click('lst-fix');
    assert.equal(await evaluate('document.activeElement.id'), 'lst-reference-target');
    assert.equal(await evaluate("document.getElementById('lst-hold').hidden"), false);
    assert.deepEqual(await draft(), valid); assert.equal(await evaluate('location.hash'), validHash);
    await fill('lst-reference-target', '2.123456');
    assert.equal(await evaluate("document.getElementById('lst-share').disabled||document.getElementById('lst-save').disabled"), false);
    assert.deepEqual((await draft()).comparison, { targetExposure: 2.123456 });
    await reload(); assert.equal(await value('lst-reference-target'), '2.123456');
    await click('lst-reset');
    assert.equal(await evaluate("document.getElementById('lst-compare-toggle').checked"), false);
    assert.equal((await draft()).comparison, undefined);
    await navigate(base + 'lending.html' + lstHash({ ...LEGACY_DEFAULTS, rounds: 2 }, 'hold'));
    assert.equal(await value('lst-buildMode'), 'rounds');
    assert.equal(await value('lst-rounds'), '2');
    assert.equal(await evaluate("document.getElementById('lst-compare-toggle').disabled"), true);
    assert.equal((await draft()).comparison, undefined);
    await click('lst-comparison-build');
    assert.equal(await evaluate('document.activeElement.id'), 'lst-buildMode');
    assert.equal(await value('lst-buildMode'), 'rounds', 'Reviewing the build does not reinterpret existing rounds as a target.');
    console.log('PASS: earlier boundaries and unavailable references remain explicit; invalid reference edits preserve the valid draft, link and original setup');

    await navigate(pairLink({ ...LST_DEFAULTS, rateChange: true, laterAPR: 8, changeDay: 90 }));
    assert.equal(await text('lst-average-apr'), '6.52%');
    assert.equal(await evaluate("document.getElementById('lst-borrowAPR').closest('.lst-fields').nextElementSibling.id"), 'lst-carry-threshold', 'Break-even is beside the rate being edited.');
    await fill('lst-borrowAPR', '');
    assert.equal(await evaluate("document.getElementById('lst-carry-threshold').hidden"), true);
    await fill('lst-borrowAPR', '2');
    assert.equal(await evaluate("document.getElementById('lst-carry-threshold').hidden"), false);
    await click('lst-check-exit');
    assert.equal(await evaluate("document.getElementById('lst-view-exit').getAttribute('aria-pressed')"), 'true');

    const none = ' More exposure changes none of these, but makes the gain or loss larger and the health factor lower.', both = 'Above either percentage, or before day 58, the loop ends behind holding.' + none, days = result => { const { from } = daysToMatch(result); return from === null ? 'None' : fmt(from, 0); };
    for (const [changes, name, apr, discount, line, note] of [
      [{}, 'Borrow APR', ['2.81%', '2.00%'], ['0.80%', '0.00%'], both, ''],
      [{ targetExposure: 8 }, 'Borrow APR', ['2.81%', '2.00%'], ['0.80%', '0.00%'], both, ''],
      [{ days: 180 }, 'Borrow APR', ['2.65%', '2.00%'], ['0.32%', '0.00%'], both, ''],
      [{ discount: 5 }, 'Borrow APR', ['−2.32%', '2.00%'], ['0.80%', '5.00%'], 'Above either percentage, the loop ends behind holding. At your discount, it does not catch up within five years.' + none, 'Matching holding would require a borrowing subsidy at these assumptions.'],
      [{ borrowAPR: 3.5 }, 'Borrow APR', ['2.81%', '3.50%'], ['None', '0.00%'], 'Even with no discount, the loop ends behind holding. It does not catch up within five years.', ''],
      [{ days: 30 }, 'Borrow APR', ['1.13%', '2.00%'], ['None', '0.00%'], 'Even with no discount, the loop ends behind holding. It catches up on day 58.', ''],
      [{ days: 1, discount: 5 }, 'Borrow APR', ['−1,924%', '2.00%'], ['None', '5.00%'], 'Even with no discount, the loop ends behind holding. It does not catch up within five years.', 'Matching holding would require a borrowing subsidy at these assumptions.'],
      [{ rateChange: true, changeDay: 300 }, 'Average borrow APR', ['2.81%', '3.07%'], ['None', '0.00%'], 'Even with no discount, the loop ends behind holding. It is ahead only from day 58 to day 345.', ''],
      [{ rateChange: true, laterAPR: 3, changeDay: 180 }, 'Average borrow APR', ['2.81%', '2.51%'], ['0.30%', '0.00%'], both, ''],
      [{ lendingAPY: 1 }, 'Borrow APR', null, null, 'Above either percentage, or before day 23, the loop ends behind holding.', ''],
      [{ days: 0, swapCost: 0, buildFlashFee: 0, discount: 1 }, 'Borrow APR', ['None', '2.00%'], ['0.00%', '1.00%'], 'Above this discount, the loop ends behind holding.', 'A break-even borrow rate needs a loan and time for interest to accrue.'],
      [{ targetExposure: 1 }, 'Borrow APR', ['None', '2.00%'], ['None', '0.00%'], 'With no loan, this is the same as holding.', ''],
      [{ targetExposure: 1, lendingAPY: 1 }, 'Borrow APR', ['None', '2.00%'], ['None', '0.00%'], 'With no loan, the additional lending yield puts this ahead of holding.', ''],
    ]) {
      const setup = { ...LST_DEFAULTS, ...changes }, result = calculateLST(setup), figure = value => value === null || value < 0 ? 'None' : fmt(value) + '%';
      await navigate(base + 'lending.html' + lstHash(setup, 'hold'));
      const shown = await evaluate("({ heads: [...document.querySelectorAll('#lst-break-even thead th')].map(cell => cell.textContent), rows: [...document.querySelectorAll('#lst-break-even tbody tr')].map(row => [...row.cells].map(cell => cell.textContent)), line: document.getElementById('lst-break-even-line').textContent.replaceAll('\\u00a0', ' '), note: document.getElementById('lst-break-even-note').hidden ? '' : document.getElementById('lst-break-even-note').textContent })");
      assert.deepEqual(shown, { heads: ['Break-even', 'Yours'], rows: [[name, ...(apr ?? [fmt(result.breakEvenAPR) + '%', '2.00%'])], ['Market discount', ...(discount ?? [figure(result.breakEvenDiscount), '0.00%'])], ['Days held', days(result), fmt(setup.days, 0)]], line, note }, 'The break-evens for ' + JSON.stringify(changes));
      assert.equal(shown.rows[1][1], figure(result.breakEvenDiscount), 'The break-even discount is the calculator’s own.');
    }
    // Set the discount to its break-even and the loop ends level with holding.
    await navigate(base + 'lending.html' + lstHash({ ...LST_DEFAULTS, discount: calculateLST(LST_DEFAULTS).breakEvenDiscount }, 'hold'));
    assert.match(await text('lst-carry-value'), /^(0|[+−]<0\.0001) WETH/);
    // Hold for the day it shows and the loop is level or ahead. A day less and it is behind.
    await navigate(base + 'lending.html' + lstHash(LST_DEFAULTS, 'hold'));
    const day = Number(await text('lst-break-even-days')); assert.equal(day, 58);
    await fill('lst-days-input', String(day)); assert.match(await text('lst-carry-value'), /^\+/);
    await fill('lst-days-input', String(day - 1)); assert.match(await text('lst-carry-value'), /^−/); assert.equal(await text('lst-current-days'), '57');
    // The line under the days slider gives that day and the one after exit costs, whatever the days chosen. Between the two, the steps disagree.
    const ahead = () => evaluate("(line => line.checkVisibility() ? document.getElementById('lst-ahead-line').textContent.replaceAll('\u00a0', ' ') : null)(document.getElementById('lst-ahead'))");
    assert.equal(await ahead(), 'Ahead of holding from day 58. After exit costs, from day 192.');
    assert.equal(await evaluate("document.getElementById('lst-ahead').previousElementSibling.id"), 'lst-days-error', 'It stands under the slider');
    await fill('lst-days-input', '100');
    assert.deepEqual([await text('lst-carry-value'), await text('lst-exit-weth-versus'), await ahead()], ['+0.0135 WETH', '0.0288 WETH less than holding and then selling.', 'Ahead of holding from day 58. After exit costs, from day 192.']);
    // An unfinished field empties the line, which keeps its room.
    const room = () => evaluate("document.getElementById('lst-ahead').getBoundingClientRect().height"), before = await room();
    await fill('lst-days-input', '');
    assert.equal(await evaluate("document.getElementById('lst-carry-threshold').hidden"), true);
    assert.ok(before > 0); assert.deepEqual([await ahead(), await room()], ['', before]);
    await fill('lst-days-input', '365');
    for (const [changes, line] of [
      [{ exitMode: 'wsteth' }, 'Ahead of holding from day 58. After exit costs, from day 201.'], [{ exitCost: 5 }, 'Ahead of holding from day 58. After exit costs, not within five years.'],
      [{ borrowAPR: 3 }, 'Not ahead of holding within five years.'], [{ exitAvailable: false }, 'Ahead of holding from day 58, before exit costs.'],
      [{ collateral: .001, gas: .01 }, 'Ahead of holding from day 58, before exit costs.'], [{ targetExposure: 1 }, null],
    ]) {
      await navigate(base + 'lending.html' + lstHash({ ...LST_DEFAULTS, ...changes }, 'hold'));
      assert.equal(await ahead(), line, 'Under the days slider for ' + JSON.stringify(changes));
    }
    await navigate(base + 'lending.html' + lstHash(LST_DEFAULTS, 'hold')); await click('lst-compare-toggle');
    assert.equal(await ahead(), null, 'One line cannot speak for two targets');
    await click('lst-compare-toggle'); assert.match(await ahead(), /^Ahead of holding from day 58\./);
    console.log('PASS: the break-even borrow rate, market discount and days held stand beside your own, with one line for each case, and the days slider names the day before and after exit costs');

    const exitBox = "(() => { const box = document.getElementById('lst-exit-threshold'); return box.checkVisibility() && { title: box.querySelector('.eyebrow').textContent, heads: [...box.querySelectorAll('thead th')].map(cell => cell.textContent), rows: [...box.querySelectorAll('tbody tr')].map(row => [...row.cells].map(cell => cell.textContent)), line: document.getElementById('lst-exit-break-even-line').textContent.replaceAll('\\u00a0', ' ') }; })()";
    const sold = 'you end with less WETH than holding and then selling.', kept = 'you end with less wstETH than you started with.', costs = (end, rest = '') => 'Above either percentage after costs, ' + rest + end, even = 'Even with no discount, ', never = ' You do not catch up within five years.', late = ' At your discount, you do not catch up within five years.';
    for (const [changes, name, rate, discount, held, line] of [
      [{}, 'Borrow APR', ['2.81%', '2.46%', '2.00%'], ['0.80%', '0.45%', '0.00%'], ['58', '192', '365'], costs(sold, 'or before day 192, ')],
      [{ exitMode: 'wsteth' }, 'Borrow APR', ['2.81%', '2.43%', '2.00%'], ['0.80%', '0.43%', '0.00%'], ['58', '201', '365'], costs(kept, 'or before day 201, ')],
      [{ days: 180 }, 'Borrow APR', ['2.65%', '1.94%', '2.00%'], ['0.32%', 'None', '0.00%'], ['58', '192', '180'], even + sold + ' You catch up on day 192.'],
      [{ rateChange: true, changeDay: 300 }, 'Average borrow APR', ['2.81%', '2.46%', '3.07%'], ['None', 'None', '0.00%'], ['58', '192', '365'], even + sold + ' You are ahead only from day 192 to day 320.'],
      [{ collateral: .1, exitMode: 'wsteth' }, 'Borrow APR', ['2.81%', '1.23%', '2.00%'], ['0.80%', 'None', '0.00%'], ['58', '649', '365'], even + kept + ' You catch up on day 649.'],
      [{ discount: 5 }, 'Borrow APR', ['−2.32%', '−2.67%', '2.00%'], ['0.80%', '0.45%', '5.00%'], ['None', 'None', '365'], costs(sold) + late],
      [{ rateChange: true, laterAPR: 3, changeDay: 180 }, 'Average borrow APR', ['2.81%', '2.46%', '2.51%'], ['0.30%', 'None', '0.00%'], ['58', 'None', '365'], even + sold + never],
      [{ days: 0, swapCost: 0, buildFlashFee: 0, exitCost: 0, flashFee: 0, discount: 1 }, 'Borrow APR', ['None', 'None', '2.00%'], ['0.00%', '0.00%', '1.00%'], ['384', '384', '0'], 'Above this discount, ' + sold],
      // The sale cannot cover the debt, and the box shows how far past its break-even the discount is.
      [{ targetExposure: 9, discount: 12 }, 'Borrow APR', ['−9.98%', '−10.33%', '2.00%'], ['0.80%', '0.45%', '12.00%'], ['None', 'None', '365'], costs(sold) + late],
      // No loan, no exit to compare, and a holding sale that cannot cover its own costs.
      [{ targetExposure: 1 }], [{ exitAvailable: false }], [{ oracleMode: 'market', discount: 50 }], [{ collateral: .001, gas: .01 }],
    ]) {
      await navigate(base + 'lending.html' + lstHash({ ...LST_DEFAULTS, ...changes }, 'exit'));
      assert.deepEqual(await evaluate(exitBox), line ? { title: 'BREAK-EVENS AND EXIT COSTS', heads: ['Before', 'After', 'Yours'], rows: [[name, ...rate], ['Market discount', ...discount], ['Days held', ...held]], line } : false, 'Break-evens after exit costs for ' + JSON.stringify(changes));
    }
    // Each card says how its exit ends against holding, right under the amount.
    const cards = "['weth', 'wsteth'].map(exit => { const line = document.getElementById('lst-exit-' + exit + '-versus'); return [document.getElementById('lst-exit-' + exit + '-value').textContent, line.checkVisibility() && line.previousElementSibling.id === 'lst-exit-' + exit + '-value' ? line.textContent : '']; })";
    for (const [changes, sale, kept] of [
      [{}, ['6.2145 WETH', '0.056 WETH more than holding and then selling.'], ['5.043 wstETH', '0.043 wstETH more than you started with.']],
      [{ days: 180 }, ['6.0633 WETH', '0.0035 WETH less than holding and then selling.'], ['4.9946 wstETH', '0.0054 wstETH less than you started with.']],
      [{ targetExposure: 1 }, ['6.1585 WETH', 'The same as holding and then selling.'], ['4.9976 wstETH', '0.0024 wstETH less than you started with.']],
      [{ exitAvailable: false }, ['Exit not run', ''], ['Exit not run', '']],
    ]) {
      await navigate(base + 'lending.html' + lstHash({ ...LST_DEFAULTS, ...changes }, 'exit'));
      assert.deepEqual(await evaluate(cards), [sale, kept], 'The exit cards for ' + JSON.stringify(changes));
    }
    await navigate(base + 'lending.html' + lstHash(LST_DEFAULTS, 'exit'));
    await fill('lst-gas', ''); assert.deepEqual(await evaluate(cards), [['Check inputs', ''], ['Check inputs', '']]);
    await fill('lst-gas', '0.1'); assert.deepEqual((await evaluate(cards)).map(card => card[1]), ['0.056 WETH more than holding and then selling.', '0.0357 wstETH less than you started with.'], 'Only someone who keeps the tokens pays the flat cost alone.');
    // On a phone both cards fit one screen, and the first is in view where the button in Hold lands.
    await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 709, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'lending.html' + lstHash({ ...LST_DEFAULTS, days: 180 }, 'hold')); await click('lst-check-exit');
    const reach = await evaluate("(() => { const at = id => document.getElementById(id).getBoundingClientRect(); return { landed: at('lst-exit-weth-versus').bottom <= innerHeight, both: at('lst-exit-wsteth-card').bottom - at('lst-exit-weth-card').top <= innerHeight - 66 }; })()");
    assert.deepEqual(reach, { landed: true, both: true });
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
    console.log('PASS: each exit card says how much more or less it leaves than holding, in view where its button lands on a phone');

    // It answers to the costs above it, and to the exit being followed.
    await navigate(base + 'lending.html' + lstHash(LST_DEFAULTS, 'exit'));
    await fill('lst-exitCost', ''); assert.equal(await evaluate(exitBox), false);
    await fill('lst-exitCost', '1'); assert.deepEqual((await evaluate(exitBox)).rows, [['Borrow APR', '2.81%', '1.75%', '2.00%'], ['Market discount', '0.80%', 'None', '0.00%'], ['Days held', '58', '461', '365']]);
    await fill('lst-exitCost', '0.3'); await click('lst-exit-wsteth'); assert.equal((await evaluate(exitBox)).line, costs(kept, 'or before day 201, '));
    await click('lst-exitAvailable'); assert.equal(await evaluate(exitBox), false);
    // Every figure fits its box at every width, also the long rates of a short hold.
    for (const [changes, view, box, table] of [[{ rateChange: true, laterAPR: 60, changeDay: 180, stakingAPY: 30, discount: 12.25 }, 'exit', 'lst-exit-threshold', 'lst-exit-break-even'], ...[['hold', 'lst-carry-threshold', 'lst-break-even'], ['exit', 'lst-exit-threshold', 'lst-exit-break-even']].flatMap(place => [{ days: 1, discount: 5 }, { days: 2, discount: 50 }, { days: 1825, discount: 3 }].map(changes => [changes, ...place]))]) {
      await navigate(base + 'lending.html' + lstHash({ ...LST_DEFAULTS, ...changes }, view));
      for (const width of [180, 240, 300, 320, 360, 375, 390, 430, 431, 600, 751, 768, 820, 900, 901, 1024, 1280]) {
        await call('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: width < 750 });
        const fits = await evaluate("(() => { const box = document.getElementById('" + box + "').getBoundingClientRect(), places = [...document.querySelectorAll('#" + table + " :is(th, td)')].filter(cell => cell.textContent && cell.closest('thead')?.offsetWidth !== 1).map(cell => { const range = document.createRange(); range.selectNodeContents(cell); return range.getBoundingClientRect(); }); return { inside: places.every(place => place.right <= box.right - 8), apart: places.every(a => places.every(b => a === b || b.left <= a.left || Math.abs(a.top - b.top) > 8 || b.left - a.right >= 1)) }; })()");
        assert.deepEqual(fits, { inside: true, apart: true }, 'The break-evens in ' + view + ' fit at ' + width + 'px for ' + JSON.stringify(changes));
      }
    }
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
    // Set the discount to the exit's own break-even and it ends level with holding.
    await navigate(base + 'lending.html' + lstHash({ ...LST_DEFAULTS, discount: calculateLST(LST_DEFAULTS).exit.breakEvenDiscount }, 'exit'));
    assert.match(await text('lst-exit-outcome'), /Loop minus holding after these exits\s*(0|[+−]<0\.0001) WETH/);
    console.log('PASS: Exit shows the break-evens before and after its costs, for the exit being followed, and only when there is one to compare');

    const savedInput = { ...LST_DEFAULTS, targetExposure: 3.123456, days: 90.25, exitMode: 'wsteth' };
    await navigate(pairLink(savedInput, 2.123456));
    await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Clipboard unavailable')}}})");
    await click('lst-share');
    const shared = await value('lst-share-url'), parsed = readLSTHash(new URL(shared).hash);
    assert.deepEqual(parsed.input, savedInput); assert.deepEqual(parsed.comparison, { targetExposure: 2.123456 });
    await click('lst-save'); await fill('experiment-name', 'Shared-condition LST pair'); await click('experiment-save-confirm');
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
    const entry = await evaluate("JSON.parse(localStorage.getItem('degenerator-experiments-v1')).experiments.find(e=>e.name==='Shared-condition LST pair')");
    assert.deepEqual(entry.inputs, savedInput); assert.deepEqual(entry.comparison, parsed.comparison);
    if (downloadFile) {
      await evaluate("document.getElementById('saved-experiments').open=true");
      const exported = JSON.parse(await readFile(await downloadFile('experiments-export'), 'utf8'));
      assert.deepEqual(exported.experiments.find(item=>item.id===entry.id).comparison, parsed.comparison);
    }
    await fill('lst-reference-target', '4');
    await navigate(base + 'liquidity.html#saved=' + entry.id);
    assert.equal(await value('lst-targetExposure'), '3.123456'); assert.equal(await value('lst-reference-target'), '2.123456');
    assert.equal(await value('lst-exitMode'), 'wsteth');
    await reload(); assert.deepEqual((await draft()).comparison, parsed.comparison);
    await navigate(base);
    const resume = await evaluate("document.getElementById('home-experiment').href");
    assert.deepEqual(readLSTHash(new URL(resume).hash).comparison, parsed.comparison);
    await navigate(resume);
    assert.equal((await card('reference')).state, 'ready');
    assert.deepEqual((await draft()).input, savedInput);
    assert.equal(await evaluate("localStorage.getItem('teren-loop-draft-v1')"), saved.find(([key])=>key==='teren-loop-draft-v1')[1]);
    console.log('PASS: average-rate guidance, both exit units, exact pair links, named saves, exports, cross-topic opening and Home resumption');

    for (const width of [390, 320]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
      await navigate(base + 'lending.html' + lstHash(LST_DEFAULTS, 'hold'));
      await evaluate("document.getElementById('lst-compare-toggle').focus()");
      await keyboard(' ', 'Space', 32);
      assert.equal(await evaluate('document.activeElement.id'), 'lst-reference-target');
      assert.equal(await evaluate("document.getElementById('lst-compare-toggle').checked"), true);
      await fill('lst-reference-target', '2.123456');
      assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'), 'Comparison fits the phone viewport.');
      assert.equal(await text('lst-carry-value'), (await card('primary')).fields['before-exit']);
      assert.equal(await text('lst-reference-carry-value'), (await card('reference')).fields['before-exit']);
      assert.equal(await text('lst-carry-health'), (await card('primary')).fields.health);
      assert.equal(await text('lst-reference-carry-health'), (await card('reference')).fields.health);
      assert.equal(await evaluate("document.getElementById('lst-reference-preview').hidden"), false, 'Both results are visible beside the mobile controls.');
      assert.notEqual(await text('lst-carry-label'), await text('lst-reference-carry-label'), 'The compact results distinguish the original setup and reference.');
      assert.ok(await evaluate("document.getElementById('lst-reference-target').getBoundingClientRect().height>=44"));
      assert.ok(await evaluate("document.querySelector('label[for=lst-reference-target]')&&document.getElementById('lst-reference-target').getAttribute('aria-describedby').includes('lst-reference-target-error')"));
      assert.ok(await evaluate("[...document.querySelectorAll('[data-lst-comparison]')].every(card=>card.getBoundingClientRect().width<=innerWidth)"));
      await fill('lst-reference-target', '');
      assert.equal(await evaluate("document.getElementById('lst-reference-target-error').hidden"), false);
      await fill('lst-reference-target', '2.123456');
      assert.equal((await card('reference')).state, 'ready');
      await keyboard('Tab', 'Tab', 9);
      assert.equal(await evaluate('document.activeElement.id'), 'lst-days-input', 'Keyboard focus continues into the shared conditions.');
      assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
      await fill('lst-reference-target', '50');
      assert.match(await text('lst-reference-carry-value'), /unavailable/i);
      assert.equal(await evaluate("document.getElementById('lst-reference-carry-health-row').hidden"), true);
      assert.equal(await text('lst-carry-value'), (await card('primary')).fields['before-exit']);
      await navigate(pairLink(recovered, 5));
      assert.equal(await evaluate("document.getElementById('lst-preview-warning').hidden"), false, 'A recovered endpoint must retain the earlier-boundary warning beside its mobile preview.');
      assert.match(await text('lst-preview-warning'), /boundary|liquidation/i);
      assert.equal((await card('reference')).counterfactual, 'true');
      assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'));
      await click('lst-primary-details-summary');
      await evaluate("document.getElementById('lst-chart-details').open=true");
      assert.ok(await evaluate("(()=>{const svg=document.getElementById('lst-health-chart'), bounds=svg.getBoundingClientRect();return [...svg.querySelectorAll('.chart-label')].every(label=>{const r=label.getBoundingClientRect();return r.left>=bounds.left-.5&&r.right<=bounds.right+.5})})()"), 'Both chart endpoints remain fully readable in the narrower detail column.');
      await navigate(pairLink({ ...LST_DEFAULTS, oracleMode: 'market' }, 5));
      await dragRangeToMax({ evaluate, call, fill }, 'lst-discount');
      assert.equal((await draft()).input.discount, 50);
      assert.equal(await value('lst-discount-input'), '50');
      assert.equal((await card('primary')).counterfactual, 'true');
      assert.equal((await card('reference')).counterfactual, 'true');
      assert.deepEqual([await text('lst-carry-status'), await text('lst-reference-status'), await evaluate("document.getElementById('lst-preview-warning').hidden")],
        ['Eligible for liquidation', 'Eligible for liquidation', true], 'Each card says its loan is eligible, without a second sentence under them.');
    }
    console.log('PASS: LST comparison keyboard operation, labelled exact targets, invalid-edit repair and 390px/320px layouts');
  } finally {
    await evaluate(`${JSON.stringify(saved)}.forEach(([key,value])=>value===null?localStorage.removeItem(key):localStorage.setItem(key,value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
