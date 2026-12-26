import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';

// Lessons 3 to 7 hand a task to the full-range lab or the range lab. Each link
// lands beside the control the task needs, with the lesson's prompt there, and
// the lab can show what the task asks about on one phone screen.
export async function checkLabLessons({ evaluate, click, fill, text, navigate, base, call }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const frames = () => evaluate('new Promise(resolve => { let left = 8; const step = () => --left ? requestAnimationFrame(step) : resolve(); requestAnimationFrame(step); })');
  const offScreen = ids => evaluate(`(() => { const under = document.querySelector('.topbar').getBoundingClientRect().bottom;
    return ${JSON.stringify(ids)}.filter(id => { const node = document.getElementById(id), box = node.getBoundingClientRect(); return !node.checkVisibility() || !(box.top >= under - 1 && box.bottom <= innerHeight + 1); }); })()`);
  const covered = id => evaluate(`(() => { const note = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(), summary = document.getElementById('scenario-quick-result').getBoundingClientRect(); return summary.bottom > note.top + 1 && summary.top < note.bottom - 1; })()`);
  const lessonLink = async (lesson, variation = 0, prepare = async () => {}) => {
    await navigate(base + lessonAddress('learn.html#lesson=' + lesson));
    await evaluate("localStorage.removeItem('degenerator-learning-liquidity-v1')");
    await navigate(base + lessonAddress('learn.html#lesson=' + lesson));
    for (let i = 0; i < variation; i++) await click('learn-variation');
    await click('learn-reveal'); await prepare();
    return evaluate("document.getElementById('learn-explore').href");
  };
  const arrive = async link => { await navigate(link); await frames(); };
  const prompt = id => evaluate(`(note => note.checkVisibility() ? note.textContent : null)(document.getElementById('${id}'))`);
  const slide = position => evaluate(`(() => { const slider = document.getElementById('scenario-price-slider'); slider.value = ${position}; slider.dispatchEvent(new Event('input', { bubbles: true })); slider.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const tokens = () => evaluate("['scenario-explorer-price', 'scenario-lp-eth', 'scenario-lp-usdc', 'scenario-explorer-gap'].map(id => document.getElementById(id).textContent)");

  // A plain visit and an ordinary shared link show no prompt.
  for (const plain of ['liquidity.html#lp-lab', 'liquidity.html#scenario=cp50-v1&investment=5000&start=2000&future=4000&fees=0', 'liquidity.html#scenario=cl-range-v1&investment=5000&start=2000&future=2400&fees=0&lower=1800&upper=2200&fullfees=0']) {
    await navigate(base + plain); await frames();
    assert.equal(await evaluate("document.querySelectorAll('.from-lesson:not([hidden])').length"), 0, plain);
  }
  // On every screen the distance from holding, the slider and the token amounts are one group, before the figures
  // and the chart: phone-start-checks.js has the rest of the order.
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  await navigate(base + 'liquidity.html#scenario=cp50-v1&investment=5000&start=2000&future=4000&fees=0');
  assert.ok(await evaluate("Boolean(document.querySelector('#scenario-standing + #scenario-explorer .scenario-assets'))"));
  assert.ok(await evaluate("Boolean(document.querySelector('.scenario-assets').compareDocumentPosition(document.querySelector('.scenario-figure')) & Node.DOCUMENT_POSITION_FOLLOWING)"));
  assert.ok(await evaluate("Boolean(document.getElementById('scenario-explorer').compareDocumentPosition(document.querySelector('.scenario-metrics')) & Node.DOCUMENT_POSITION_FOLLOWING)"));
  assert.equal(await evaluate("document.querySelector('#lp-lab .allocation-bar, #scenario-explorer svg')"), null, 'No allocation bar: a full-range position stays 50/50 by value.');
  assert.equal(await text('scenario-quick-values'), 'Position $7,071.07 · Holding $7,500.00 · Invested $5,000.00');

  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

  // Lesson 3: prompt, slider and both token amounts on one phone screen.
  const third = await lessonLink('token-balances');
  assert.match(third, /\/liquidity\.html\?from=lesson-3#scenario=cp50-v1&investment=5000&start=2000&future=4000&fees=0$/);
  await arrive(third);
  assert.equal(await evaluate('location.search'), '', 'The marker leaves the address once read.');
  assert.equal(await prompt('scenario-lesson-prompt'), '✦From lesson 3: Move ETH away from its starting price, then bring it back. What happens to your claim?');
  assert.ok(await evaluate("Boolean(document.querySelector('#scenario-lesson-prompt + #scenario-standing + #scenario-explorer .scenario-assets'))"));
  assert.equal(await evaluate('document.activeElement.id'), 'scenario-lesson-prompt');
  assert.equal(await evaluate("document.querySelectorAll('.from-lesson:not([hidden])').length"), 1, 'The prompt appears once.');
  assert.deepEqual(await offScreen(['scenario-lesson-prompt', 'scenario-explorer-gap', 'scenario-price-slider', 'scenario-explorer-price', 'scenario-hold-eth', 'scenario-lp-eth', 'scenario-lp-usdc']), []);
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  // Away, and back: the starting tokens return exactly. Fees and costs do not move.
  assert.deepEqual(await tokens(), ['$4,000.00', '0.883883 ETH', '3,535.53 USDC', '$428.93 behind holding']);
  assert.equal(await evaluate("document.getElementById('scenario-price-slider').value"), '100');
  await slide(-100);
  assert.deepEqual(await tokens(), ['$1,000.00', '1.767767 ETH', '1,767.77 USDC', '$214.47 behind holding']);
  assert.equal(await evaluate("document.getElementById('scenario-future').value"), '1000', 'The slider and the price field are one price.');
  assert.equal(await text('scenario-explorer-change'), '−50.00% from the start');
  await click('scenario-explorer-start');
  assert.deepEqual(await tokens(), ['$2,000.00', '1.250000 ETH', '2,500.00 USDC', 'Level with holding']);
  assert.deepEqual(await evaluate("[document.getElementById('scenario-hold-eth').textContent, document.getElementById('scenario-hold-usdc').textContent]"), ['1.250000 ETH', '2,500.00 USDC']);
  assert.deepEqual(await evaluate("[document.getElementById('scenario-explorer-start').disabled, document.getElementById('scenario-price-slider').value, document.getElementById('scenario-explorer-change').textContent, document.activeElement.id]"), [true, '0', 'Starting price', 'scenario-price-slider']);
  assert.equal(await text('scenario-quick-note'), '$0.00 assumed fees · $0.00 costs');
  await slide(1);
  assert.deepEqual([(await tokens())[0], await evaluate("document.getElementById('scenario-explorer-start').disabled")], ['$2,010.00', false]);
  // Arrow keys: every press is a new price, also at the low end where prices are close together.
  await slide(-190);
  await evaluate("document.getElementById('scenario-price-slider').focus()");
  const pressed = [(await tokens())[0]];
  for (let i = 0; i < 3; i++) {
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
    pressed.push((await tokens())[0]);
  }
  assert.deepEqual(pressed, ['$536.00', '$540.00', '$543.00', '$547.00']);
  assert.equal(await evaluate("document.getElementById('scenario-price-slider').value"), '-187');
  // The field moves the slider; a typed price beyond the slider stays as typed.
  await fill('scenario-future', '1000');
  assert.equal(await evaluate("document.getElementById('scenario-price-slider').value"), '-100');
  await fill('scenario-future', '20000');
  assert.deepEqual([await evaluate("document.getElementById('scenario-price-slider').value"), await evaluate("document.getElementById('scenario-future').value"), (await tokens())[0]], ['200', '20000', '$20,000.00']);
  assert.match(await evaluate("document.getElementById('scenario-price-slider').getAttribute('aria-valuetext')"), /^\$20,000\.00, \+900\.00% from the starting price\. Your claim holds 0\.395285 ETH and 7,905\.69 USDC\.$/);
  // The address the reader now has does not bring the prompt back.
  await navigate(await evaluate('location.href')); await frames();
  assert.equal(await prompt('scenario-lesson-prompt'), null);

  // Lesson 4, both directions: the prompt sits beside the fees, under the summary that shows both comparisons.
  for (const [variation, expected, fees, summary] of [
    [0, '✦From lesson 4: Add fees. Can you gain on your initial investment and still trail holding?', '200', ['$228.93 behind holding', 'Position $7,271.07 · Holding $7,500.00 · Invested $5,000.00']],
    [1, '✦From lesson 4: Keep ETH at $750.00. Can fees put you ahead of holding while you’re still down on your initial investment?', '200', ['$71.32 ahead of holding', 'Position $2,321.32 · Holding $2,250.00 · Invested $3,000.00']],
  ]) {
    const link = await lessonLink('loss-vs-profit', variation);
    assert.match(link, /\?from=lesson-4#scenario=cp50-v1&/);
    await arrive(link);
    assert.equal(await prompt('scenario-lesson-prompt'), expected);
    assert.equal(await evaluate('location.search'), '');
    assert.ok(await evaluate("document.getElementById('scenario-lesson-prompt').nextElementSibling.classList.contains('lp-fee-mode')"));
    assert.deepEqual(await offScreen(['scenario-lesson-prompt', 'scenario-fees', 'scenario-quick-result']), [], 'variation ' + variation);
    assert.equal(await covered('scenario-lesson-prompt'), false, 'The sticky summary does not cover the prompt.');
    await fill('scenario-fees', fees);
    assert.deepEqual([await text('scenario-quick-gap'), await text('scenario-quick-values')], summary, 'The prompt can be answered yes from the summary beside it.');
    assert.equal(await prompt('scenario-lesson-prompt'), expected, 'Exploring the lesson’s own example keeps its note.');
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  }
  // The note is about the example the lesson opened. It goes when the reader loads a different one:
  // "Keep ETH at $750.00" must not sit beside an example at $2,000.
  await evaluate("location.hash = '#scenario=cp50-v1&investment=5000&start=2000&future=2000&fees=0'"); await frames();
  assert.equal(await evaluate("document.getElementById('scenario-future').value"), '2000');
  assert.equal(await prompt('scenario-lesson-prompt'), null, 'Another example carries no lesson note.');
  await arrive(await lessonLink('loss-vs-profit', 1));
  assert.match(await prompt('scenario-lesson-prompt'), /Keep ETH at \$750\.00/);
  await click('scenario-reset');
  assert.equal(await prompt('scenario-lesson-prompt'), null, 'Resetting the scenario leaves the lesson’s example too.');

  // Lesson 5: Match holding sits beside the figure it uses; the slider then shows whether the match holds.
  const fifth = await lessonLink('fee-break-even');
  await arrive(fifth);
  assert.equal(await prompt('scenario-lesson-prompt'), '✦From lesson 5: Match holding, then move the price. Does the match hold?');
  assert.ok(await evaluate("Boolean(document.querySelector('#scenario-lesson-prompt + .scenario-metrics + #scenario-standing + #scenario-explorer'))"));
  assert.deepEqual(await offScreen(['scenario-lesson-prompt', 'scenario-break-even', 'scenario-match-fees', 'scenario-price-slider', 'scenario-explorer-gap', 'scenario-hold-usdc', 'scenario-lp-usdc']), []);
  assert.deepEqual([await text('scenario-break-even'), await text('scenario-match-fees'), await text('scenario-explorer-gap')], ['$428.93', 'Match holding', '$328.93 behind holding']);
  // The prices at which it holds are the answer, so this visit neither shows them nor reads them out.
  const prices = () => evaluate("[document.getElementById('scenario-band').checkVisibility(), document.getElementById('scenario-band-key').checkVisibility(), document.getElementById('scenario-band-key').textContent]");
  assert.deepEqual(await prices(), [false, false, '']);
  await click('scenario-match-fees');
  assert.deepEqual(await prices(), [false, false, '']);
  assert.equal(await text('scenario-match-status'), 'Assumed fees set to $428.93. They stay fixed when the price moves.');
  assert.deepEqual([await text('scenario-explorer-gap'), await text('scenario-quick-gap')], ['Level with holding', 'Level with holding']);
  assert.deepEqual(await offScreen(['scenario-match-fees', 'scenario-match-status', 'scenario-price-slider', 'scenario-explorer-gap', 'scenario-lp-usdc']), [], 'After matching, the slider is still on the same screen.');
  // The field shows cents; the exact amount is what the lab uses, shares and reopens.
  assert.equal(await evaluate("document.getElementById('scenario-fees').value"), '428.93');
  // The line under the button stands above the slider here. It stays through a whole drag, and the slider stays under the finger.
  const line = 'Assumed fees set to $428.93. They stay fixed when the price moves.';
  for (const [width, height, mobile] of [[1440, 790, false], [375, 667, true], [390, 844, true]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }); await frames();
    assert.deepEqual(await evaluate(`(() => {
      const slider = document.getElementById('scenario-price-slider'), place = () => slider.getBoundingClientRect().top;
      const from = place(), kept = slider.value, moved = [];
      for (let value = Number(slider.min); value <= Number(slider.max); value += 5) {
        slider.value = value; slider.dispatchEvent(new Event('input', { bubbles: true }));
        if (Math.abs(place() - from) > .5 || document.getElementById('scenario-match-status').textContent !== ${JSON.stringify(line)}) moved.push([value, place() - from]);
      }
      slider.value = kept; slider.dispatchEvent(new Event('input', { bubbles: true }));
      return moved;
    })()`), [], width + 'px: the slider moves, or the line goes, while the price is dragged.');
  }
  await slide(50);
  assert.deepEqual([await text('scenario-explorer-price'), await text('scenario-explorer-gap'), await text('scenario-quick-note'), await text('scenario-match-status')], ['$2,830.00', '$339.12 ahead of holding', '$428.93 assumed fees · $0.00 costs', line]);
  await click('scenario-share');
  const shared = await evaluate("document.getElementById('scenario-share-url').value");
  assert.match(shared, /future=2830&fees=428\.93218813452404&/);
  assert.doesNotMatch(shared, /from=/);
  await navigate(shared); await frames();
  assert.equal(await prompt('scenario-lesson-prompt'), null, 'A shared link carries no lesson.');
  assert.deepEqual(await prices(), [true, true, 'Beats holding from $686.29 to $4,000.00'], 'Outside the lesson the lab names them.');
  assert.deepEqual([await evaluate("document.getElementById('scenario-fees').value"), await text('scenario-quick-gap')], ['428.93', '$339.12 ahead of holding']);
  await fill('scenario-future', '4000');
  assert.equal(await text('scenario-quick-gap'), 'Level with holding', 'Reopened, the exact amount still matches to the cent.');
  // Editing the field takes over from the kept amount.
  await click('scenario-match-fees');
  assert.equal(await text('scenario-match-status'), line);
  await fill('scenario-fees', '428.90');
  assert.deepEqual([await text('scenario-quick-gap'), await text('scenario-match-status')], ['$0.03 behind holding', ''], 'Other fees: the line no longer describes them.');

  // Lesson 7: the reader's own example opens with the costs beside the prompt.
  const seventh = await lessonLink('final-challenge', 0, () => click('liquidity-task-example'));
  assert.match(seventh, /\?from=lesson-7#scenario=cp50-v1&investment=5000&start=2000&future=1500&fees=44\.8729810778068$/, 'The link keeps the exact amount.');
  await arrive(seventh);
  assert.equal(await prompt('scenario-lesson-prompt'), '✦From lesson 7: Add a cost. How does your example compare with holding now?');
  assert.deepEqual([await evaluate("document.getElementById('scenario-cost-details').open"), await evaluate("document.getElementById('scenario-lesson-prompt').nextElementSibling.id")], [true, 'scenario-cost-details']);
  assert.deepEqual([await evaluate("document.getElementById('scenario-fees').value"), await text('scenario-quick-gap')], ['44.87', 'Level with holding']);
  assert.deepEqual(await offScreen(['scenario-lesson-prompt', 'scenario-opening-cost', 'scenario-closing-cost', 'scenario-quick-result']), []);
  assert.equal(await covered('scenario-lesson-prompt'), false);
  await fill('scenario-opening-cost', '10'); await fill('scenario-closing-cost', '10');
  assert.deepEqual([await text('scenario-quick-gap'), await text('scenario-quick-note'), await text('scenario-break-even')], ['$20.00 behind holding', '$44.87 assumed fees · $20.00 costs', '$64.87']);

  // Lesson 6: the range lab's slider says what the range holds, beside the prompt.
  const sixth = await lessonLink('range-boundaries');
  await arrive(sixth);
  assert.equal(await evaluate('location.search'), '');
  assert.equal(await prompt('cl-lesson-prompt'), '✦From lesson 6: Move the price past each edge. Where does your claim run out of a token?');
  assert.equal(await prompt('scenario-lesson-prompt'), null);
  assert.deepEqual(await offScreen(['cl-lesson-prompt', 'cl-explorer', 'cl-explorer-holds']), []);
  assert.equal(await text('cl-explorer-holds'), 'Above range · 0 ETH · 5,116.06 USDC');
  for (const [checkpoint, holds] of [['upper', 'At the upper edge · 0 ETH · 5,116.06 USDC'], ['start', 'In range · 1.188949 ETH · 2,622.10 USDC'], ['lower', 'At the lower edge · 2.570918 ETH · 0.00 USDC'], ['below', 'Below range · 2.570918 ETH · 0.00 USDC']]) {
    await evaluate(`document.querySelector('#range-lab [data-range-price="${checkpoint}"]').click()`);
    assert.equal(await text('cl-explorer-holds'), holds);
    assert.equal(await text('cl-explorer-holds'), (await evaluate("document.getElementById('cl-state').textContent.trim()")) + ' · ' + await text('cl-final-assets'), 'The slider’s line agrees with the result below it.');
  }
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  assert.match(await prompt('cl-lesson-prompt'), /^✦From lesson 6:/, 'Moving the price is the task, so the note stays.');
  await click('cl-reset');
  assert.equal(await prompt('cl-lesson-prompt'), null, 'Resetting the range scenario leaves the lesson’s example.');

  // A lesson's marker on the wrong lab's link shows nothing in either lab.
  for (const wrong of ['liquidity.html?from=lesson-6#scenario=cp50-v1&investment=5000&start=2000&future=4000&fees=0', 'liquidity.html?from=lesson-3#scenario=cl-range-v1&investment=5000&start=2000&future=2400&fees=0&lower=1800&upper=2200&fullfees=0', 'liquidity.html?from=lesson-3#lp-lab', 'liquidity.html?from=lesson-5#swap-sandbox']) {
    await navigate(base + wrong); await frames();
    assert.equal(await evaluate('location.search'), '', wrong);
    assert.equal(await evaluate("document.querySelectorAll('.from-lesson:not([hidden])').length"), 0, wrong);
  }

  // Both labs call the reader's own side "claim" and "position", as the lessons do, with everything open.
  // The longer names wrap inside their box on the narrowest phones; none is cut off or pushes the page wide.
  for (const width of [320, 360, 390]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    for (const [hash, id, result] of [['#lp-lab', 'lp-lab', 'scenario'], ['#range-lab', 'range-lab', 'cl']]) {
      await navigate(base + 'liquidity.html' + hash); await frames();
      await evaluate(`document.querySelectorAll('#${id} details:not(.model-details)').forEach(item => { item.open = true; })`); await frames();
      const shown = await evaluate(`(() => { const notes = [...document.querySelectorAll('#${id} .model-details')]; notes.forEach(item => { item.hidden = true; }); const words = document.getElementById('${id}').innerText; notes.forEach(item => { item.hidden = false; }); return words; })()`);
      assert.deepEqual(shown.match(/\b(LPs?|IL)\b/g), null, id + ' at ' + width);
      assert.match(shown, /Your claim before fees/); assert.match(shown, /Your position after fees & costs/);
      assert.deepEqual(await evaluate(`[...document.querySelectorAll('#${id} .label, #${id} .lp-flow dt, #${id} .chart-legend span, #${id} .cl-chart-legend span, #${id} .mobile-cell-label')].filter(item => item.checkVisibility() && (item.scrollWidth > item.clientWidth + 1 && getComputedStyle(item).display !== 'inline' || item.getBoundingClientRect().right > innerWidth)).map(item => item.textContent)`), [], id + ' at ' + width);
      assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, id + ' at ' + width);
      assert.match(await text(result + '-verdict'), /^Your position finishes /);
    }
  }
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  console.log('PASS: lessons 3 to 7 land beside their control; the full-range lab slides the price beside the token amounts and matches holding in place');
}
