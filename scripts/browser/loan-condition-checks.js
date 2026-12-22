import assert from 'node:assert/strict';
import { motionSettled, reduceMotion } from './motion-settled.js';

const settle = evaluate => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');

export async function checkLoanConditionLesson({ evaluate, click, fill, text, navigate, reload, base, call }) {
  const saved = () => evaluate("localStorage.getItem('teren-lending-learning-v1')");
  const working = () => evaluate("[localStorage.getItem('teren-lending-draft-v1'),localStorage.getItem('teren-loop-draft-v1'),localStorage.getItem('teren-loop-learning-v1')]");
  const choose = (name, value) => evaluate(`document.querySelector('input[name="lend-${name}"][value="${value}"]').click()`);
  const mode = () => evaluate("document.querySelector('.condition-scene').dataset.mode");
  const key = async (id, name) => {
    await evaluate(`document.getElementById('${id}').focus()`);
    const code = { Home: 36, End: 35, ArrowLeft: 37, ArrowRight: 39 }[name];
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code });
  };
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate(base + 'lending.html#lesson=conditions');
  await click('lend-retry');
  const initial = await saved(), drafts = await working();
  const handoff = await evaluate("document.getElementById('lend-explore').href");
  assert.match(handoff, /future=2000&days=365&supplyAPR=0&borrowAPR=10/);
  assert.equal(await text('lend-flow-title'), 'Watch the health factor');
  assert.equal(await evaluate("document.getElementById('lend-reveal').disabled"), false);
  assert.equal(await evaluate("document.querySelector('.scene-prediction-question').textContent"), await text('lend-question'));
  assert.equal(await evaluate("document.querySelector('.scene-prediction input').checkVisibility()"), true);
  assert.equal(await text('condition-backing'), '$8,000.00');
  assert.equal(await text('condition-debt'), '$5,000.00');
  assert.equal(await text('condition-health'), '1.60');
  // One day is a day. The line under the slider names the question's own year, and leaving it moves nothing below.
  await fill('condition-time', '365');
  const under = () => evaluate("[document.getElementById('condition-time-scope').textContent, Math.round(document.getElementById('condition-copy').getBoundingClientRect().top + scrollY)]");
  const [said, below] = await under();
  assert.equal(said, 'Showing the question: one year at the same ETH price.');
  await fill('condition-time', '1');
  assert.equal(await evaluate("document.getElementById('condition-time').getAttribute('aria-valuetext')"), '1 day; ETH price held at $2,000.00');
  assert.match(await evaluate("document.querySelector('.condition-scene .scene-price-control').textContent"), /1 day(?!s)/);
  assert.deepEqual(await under(), ['', below]);
  await fill('condition-time', '180');
  await click('condition-mode-time');
  assert.equal(await evaluate("document.getElementById('condition-time').value"), '180', 'Re-selecting the active mode preserves exploration.');
  await key('condition-time', 'End');
  assert.equal(await text('condition-backing'), '$8,000.00');
  assert.equal(await text('condition-debt'), '$5,500.00');
  assert.equal(await text('condition-health'), '1.45');
  await click('condition-mode-price');
  assert.equal(await mode(), 'price');
  assert.equal(await text('condition-debt'), '$5,500.00', 'Switching to price never accrues interest twice.');
  assert.equal(await text('condition-price-scope'), 'Time is fixed at one year.');
  assert.equal(await evaluate("document.getElementById('condition-price').value"), '2000');
  await evaluate("Array.from(document.querySelectorAll('.condition-scene .scene-shortcut')).find(button=>button.textContent.startsWith('Boundary')).click()");
  assert.equal(await evaluate("document.getElementById('condition-price').value"), '1375');
  assert.equal(await text('condition-health'), '1.00');
  await motionSettled(evaluate);
  const equal = await evaluate("Array.from(document.querySelectorAll('.condition-fill')).map(bar=>bar.getBoundingClientRect().width)");
  assert.equal(equal[0], equal[1], 'Both values use the same dollar scale.');
  await key('condition-price', 'ArrowLeft');
  assert.equal(await text('condition-health'), '< 1.00');
  assert.match(await text('condition-status'), /Eligible for liquidation.*before any liquidation/);
  await key('condition-price', 'ArrowRight'); await key('condition-price', 'ArrowRight');
  assert.equal(await text('condition-health'), '> 1.00');
  await key('condition-price', 'Home');
  assert.equal(await text('condition-backing'), '$4,000.00');
  assert.equal(await text('condition-debt'), '$5,500.00');
  assert.equal(await text('condition-health'), '0.73');
  await click('condition-mode-price');
  assert.equal(await evaluate("document.getElementById('condition-price').value"), '1000');
  await key('condition-price', 'End');
  assert.equal(await text('condition-backing'), '$12,000.00');
  assert.equal(await text('condition-debt'), '$5,500.00');
  assert.equal(await saved(), initial, 'Sliders and mode changes cannot change saved answers.');
  assert.deepEqual(await working(), drafts);
  assert.equal(await evaluate("document.getElementById('lend-explore').href"), handoff);
  // On a fresh lesson the button under the figure shows what happens, as the prediction's own button does.
  assert.equal(await text('lend-reveal'), 'See what happens ↑');
  await click('lend-reveal');
  assert.equal(await mode(), 'time', 'The figure shows the question’s result.');
  assert.equal(await evaluate("document.getElementById('condition-time').value"), '365');
  assert.equal(await text('lend-reveal'), 'Continue ↓');
  assert.equal(await evaluate('document.activeElement.id'), 'lend-prediction-feedback', 'The first press moves to the outcome.');
  assert.equal(await evaluate("(r => r.top >= 0 && r.bottom <= innerHeight)(document.getElementById('lend-prediction-feedback').getBoundingClientRect())"), true, 'The outcome is on the screen.');
  // After that it leads on to the card and leaves an explored figure in place.
  await click('condition-mode-price'); await key('condition-price', 'End'); await click('lend-reveal');
  assert.equal(await mode(), 'price', 'Continuing preserves the explored comparison.');
  assert.equal(await evaluate("document.getElementById('condition-price').value"), '3000');
  assert.equal(await evaluate('document.activeElement.id'), 'lend-observe-title');
  assert.equal(await text('lend-observe-title'), 'After one year at $2,000.00 per ETH');
  // The figure's own line says what a health factor below 1 allows. The card keeps one caution and repeats nothing.
  assert.match(await evaluate("document.querySelector('.condition-scene').textContent"), /Equal bars = health factor 1\. Below 1, the loan can be liquidated\. Dashed marks = comparison start\./);
  assert.deepEqual(await evaluate("['lend-takeaway', 'lend-explanation'].map(id => document.getElementById(id).hidden)"), [true, true]);
  assert.equal(await text('lend-pitfall'), 'This example uses simple interest. On a protocol like Aave, debt compounds: you also pay interest on earlier interest, so it grows faster than shown here.');
  await evaluate("document.querySelector('#lend-money-flow .scene-prediction-show').click()");
  assert.equal(await mode(), 'time');
  assert.equal(await evaluate("document.getElementById('condition-time').value"), '365');
  assert.equal(await text('condition-health'), '1.45');
  assert.equal(await evaluate("document.querySelector('input[name=lend-prediction]:checked')===null"), true);
  // Both questions use one scale, listed from falling to rising.
  assert.deepEqual(await evaluate("['prediction', 'application'].map(key => Array.from(document.querySelectorAll('input[name=lend-' + key + ']')).map(input => input.closest('label').textContent.trim()).join(' / '))"),
    ['It falls. / It stays the same. / It rises.', 'It falls. / It stays the same. / It rises.']);
  assert.equal(await evaluate("document.querySelectorAll('#lend-form fieldset').length"), 1);
  await choose('application', 'backing-faster'); await click('lend-check');
  assert.equal(await text('lend-feedback-title'), 'Lesson 3 done.');
  await click('condition-mode-price'); await fill('condition-price', '1000');
  await reload();
  assert.equal(await mode(), 'time');
  assert.equal(await evaluate("document.getElementById('condition-time').value"), '365');
  assert.equal(await text('lend-feedback-title'), 'Lesson 3 done.');
  assert.equal(await evaluate("document.querySelector('.scene-prediction input').checkVisibility()"), true);
  await choose('prediction', 'higher'); await click('lend-reveal');
  assert.match(await text('lend-prediction-feedback'), /^The result differs from your prediction\./);
  assert.match(await text('lend-prediction-feedback'), /“It rises” would be true if the debt had shrunk\. It grew by 500 USDC\.$/);
  assert.doesNotMatch(await text('lend-prediction-feedback'), /faster/, 'The note leaves the next question’s answer to the reader.');
  await choose('application', 'backing-faster'); await click('lend-check');
  assert.equal(await text('lend-feedback-title'), 'Lesson 3 done.');
  assert.deepEqual(await working(), drafts);
  await navigate(base + 'lending.html#loop-lesson=stress');
  assert.equal(await evaluate("document.getElementById('lend-prediction-field').closest('.scene-prediction')===null"), false);
  await navigate(base + 'lending.html#loop-lesson=build');
  assert.equal(await text('lend-flow-title'), 'Follow the money');
  assert.equal(await text('lend-flow-instruction'), 'Take one action, then look at what changed.');
  assert.equal(await evaluate("document.querySelector('.condition-scene')===null"), true);
  console.log('PASS: independent time/price comparisons, equal-bar boundary, truthful nearby health labels, optional completion, exact handoffs and restored progress');

  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 740, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'lending.html#lesson=conditions');
    for (const current of ['time', 'price']) {
      await click('condition-mode-' + current);
      const id = 'condition-' + current;
      await key(id, 'Home');
      assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
      const size = await evaluate(`({scene:document.getElementById('${id}').getBoundingClientRect().bottom-document.querySelector('.condition-figure').getBoundingClientRect().top,available:innerHeight-Math.max(0,document.querySelector('.topbar').getBoundingClientRect().bottom)})`);
      assert.ok(size.scene <= size.available, `${current} at ${width}px needs ${size.scene}px for chart and slider; available ${size.available}px.`);
      await evaluate(`document.getElementById('${id}').scrollIntoView({block:'center'})`);
      await settle(evaluate);
      const box = await evaluate(`(()=>{const r=document.getElementById('${id}').getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height}})()`);
      assert.ok(box.height >= 44);
      const point = fraction => ({ x: box.left + 26 + (box.width - 52) * fraction, y: box.top + box.height / 2, id: 0 });
      await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      try {
        await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
        for (const fraction of [.25, .5, .75, 1]) {
          await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(fraction)] });
          await settle(evaluate);
          const top = await evaluate(`document.getElementById('${id}').getBoundingClientRect().top`);
          assert.ok(Math.abs(top - box.top) < 1, `The ${current} slider moved during a drag at ${width}px.`);
        }
        await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } finally { await call('Emulation.setTouchEmulationEnabled', { enabled: false }); }
      assert.equal(await evaluate(`document.getElementById('${id}').value`), current === 'time' ? '365' : '3000');
      await reduceMotion({ call, evaluate });
      try {
        await key(id, 'Home');
        assert.equal(await evaluate("document.querySelector('.condition-scene').getAnimations({subtree:true}).length"), 0);
        assert.ok(await evaluate("Array.from(document.querySelectorAll('.condition-modes button')).every(button=>button.getBoundingClientRect().height>=44)"));
      } finally { await call('Emulation.setEmulatedMedia', { features: [] }); }
    }
  }
  console.log('PASS: time/price lesson at 390px/320px, chart/control proximity, stable native touch dragging, keyboard and reduced motion');
}
