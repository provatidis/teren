import assert from 'node:assert/strict';
import { motionSettled, reduceMotion } from './motion-settled.js';

const settle = evaluate => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');

export async function checkLoanResponseLesson({ evaluate, click, fill, text, navigate, reload, base, call }) {
  const saved = () => evaluate("localStorage.getItem('teren-lending-learning-v1')");
  const working = () => evaluate("[sessionStorage.getItem('teren-lending-draft-v1'),sessionStorage.getItem('teren-loop-draft-v1'),localStorage.getItem('teren-loop-learning-v1')]");
  const choose = (name, value) => evaluate(`document.querySelector('input[name="lend-${name}"][value="${value}"]').click()`);
  const key = async name => {
    await evaluate("document.getElementById('response-budget').focus()");
    const code = { Home: 36, End: 35, ArrowLeft: 37, ArrowRight: 39 }[name];
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code });
  };
  const shortcut = label => evaluate(`Array.from(document.querySelectorAll('.response-scene .scene-shortcut')).find(button=>button.textContent.startsWith('${label}')).click()`);
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate(base + 'lending.html#lesson=respond');
  await click('lend-retry');
  const initial = await saved(), drafts = await working();
  const handoff = await evaluate("document.getElementById('lend-explore').href");
  assert.match(handoff, /future=1500&days=0/);
  assert.match(handoff, /budget=1000/);
  assert.equal(await text('lend-flow-title'), 'Where does the extra money go?');
  assert.equal(await evaluate("document.getElementById('lend-reveal').disabled"), false);
  assert.equal(await evaluate("document.querySelector('.scene-prediction-question').textContent"), await text('lend-question'));
  assert.equal(await evaluate("document.querySelector('.scene-prediction input').checkVisibility()"), true);
  assert.equal(await text('response-repay-health'), '1.20');
  assert.equal(await text('response-add-health'), '1.20');
  await shortcut('Question');
  assert.equal(await text('response-repay-backing'), '$6,000.00');
  assert.equal(await text('response-add-backing'), '$6,800.00');
  assert.equal(await text('response-repay-debt'), '$4,000.00');
  assert.equal(await text('response-add-debt'), '$5,000.00');
  assert.equal(await text('response-repay-health'), '1.50');
  assert.equal(await text('response-add-health'), '1.36');
  await motionSettled(evaluate);
  const bars = await evaluate("Array.from(document.querySelectorAll('.response-fill')).map(bar=>bar.getBoundingClientRect().width)");
  assert.ok(Math.abs(bars[0] / bars[2] - 1.5) < .01, 'Repay backing and debt have the same scale.');
  assert.ok(Math.abs(bars[1] / bars[3] - 1.36) < .01, 'Add backing and debt have the same scale.');
  await shortcut('Repay all');
  assert.equal(await text('response-repay-health'), 'No debt');
  assert.equal(await text('response-repay-eth'), '5.000 ETH');
  assert.equal(await text('response-repay-unused'), '$0.00');
  assert.equal(await text('response-add-debt'), '$5,000.00');
  assert.match(await text('response-copy'), /stays supplied.*no loan to liquidate/);
  await key('ArrowLeft');
  assert.equal(await text('response-repay-debt'), '$50.00');
  await key('ArrowRight');
  assert.equal(await text('response-repay-debt'), '$0.00');
  await key('End');
  assert.equal(await text('response-repay-unused'), '$1,000.00');
  assert.equal(await text('response-add-unused'), '$0.00');
  assert.equal(await text('response-add-eth'), '9.000 ETH');
  await key('Home');
  assert.equal(await text('response-repay-health'), '1.20', 'Exploration does not accumulate repayments.');
  assert.equal(await saved(), initial);
  assert.deepEqual(await working(), drafts);
  assert.equal(await evaluate("document.getElementById('lend-explore').href"), handoff);
  // On a fresh lesson the button under the figure shows what happens, as the prediction's own button does.
  assert.equal(await text('lend-reveal'), 'See what happens ↑');
  await click('lend-reveal');
  assert.equal(await evaluate("document.getElementById('response-budget').value"), '1000', 'The figure shows the question’s result.');
  assert.equal(await text('lend-reveal'), 'Continue ↓');
  assert.equal(await evaluate('document.activeElement.id'), 'lend-prediction-feedback', 'The first press moves to the outcome.');
  assert.equal(await evaluate("(r => r.top >= 0 && r.bottom <= innerHeight)(document.getElementById('lend-prediction-feedback').getBoundingClientRect())"), true, 'The outcome is on the screen.');
  // After that it leads on to the card and leaves an explored figure in place.
  await key('Home'); await click('lend-reveal');
  assert.equal(await evaluate("document.getElementById('response-budget').value"), '0', 'Continuing preserves the explored budget.');
  assert.equal(await evaluate('document.activeElement.id'), 'lend-observe-title');
  assert.equal(await text('lend-observe-title'), 'With $1,000.00 per choice');
  await evaluate("document.querySelector('#lend-money-flow .scene-prediction-show').click()");
  assert.equal(await evaluate("document.getElementById('response-budget').value"), '1000');
  assert.equal(await evaluate("document.querySelector('input[name=lend-prediction]:checked')===null"), true);
  assert.equal(await text('lend-application-label'), 'After the choice');
  assert.match(await text('lend-application-context'), /Repaying leaves 5 ETH backing 4,000 USDC of debt\. Adding ETH leaves 5\.67 ETH backing 5,000 USDC\. ETH now falls another 10%/);
  assert.equal(await text('lend-application-question'), 'Which loan loses more dollar value from that fall?');
  assert.equal(await evaluate("document.querySelectorAll('#lend-form fieldset').length"), 1, 'One question follows the figure.');
  // The lab link names the idea the question asks for, so it waits for an answer.
  assert.equal(await evaluate("document.getElementById('lend-answer-evidence').hidden"), true);
  assert.doesNotMatch(await text('lend-observe') + await text('lend-application-context'), /exposed/);
  // One caution on the card. The recovery after a partial liquidation is optional reading.
  assert.equal(await text('lend-pitfall'), 'If the loan is already eligible for liquidation, a liquidator may act before your response goes through.');
  assert.match(await text('lend-explanation'), /^Repaying takes \$1,000 off the debt\..*does not make either action a profit\.$/);
  assert.match(await evaluate("document.getElementById('lend-deeper-copy').textContent"), /After a partial liquidation, a price recovery raises the value of the ETH you still hold\. It does not return the ETH already taken\./);
  await choose('application', 'repaid'); await click('lend-check');
  assert.match(await text('lend-application-choices-feedback'), /\$750 from 5 ETH, against \$850 from 5\.67 ETH/);
  assert.equal(await evaluate("document.getElementById('lend-application-choices-feedback').dataset.state"), 'different');
  assert.equal(await evaluate("document.getElementById('lend-feedback').hidden"), true);
  assert.equal(await evaluate("document.querySelector('#lend-answer-evidence .learn-explore').textContent"), 'At $1,500, compare how much ETH each choice leaves exposed ↗');
  assert.match(await text('lend-answer-evidence'), /does not run this second fall/);
  assert.deepEqual(await evaluate("(() => { const link = document.querySelector('#lend-answer-evidence .learn-explore'); const p = new URLSearchParams(new URL(link.href).hash.slice(1)); return [link.target, new URL(link.href).searchParams.get('from'), ...['borrow','future','budget'].map(key=>Number(p.get(key)))]; })()"), ['_blank', 'lesson', 5000, 1500, 1000]);
  await choose('application', 'added-eth'); await click('lend-check');
  assert.equal(await text('lend-feedback-title'), 'Lesson 4 done.');
  assert.match(await text('lend-application-choices-feedback'), /With 5\.67 ETH that is \$850\. With 5 ETH it is \$750\./);
  await key('End'); await reload();
  assert.equal(await evaluate("document.getElementById('response-budget').value"), '1000');
  assert.equal(await text('lend-feedback-title'), 'Lesson 4 done.');
  assert.equal(await evaluate("document.querySelector('input[name=lend-prediction]:checked')===null"), true);
  assert.equal(await evaluate("document.querySelector('.scene-prediction input').checkVisibility()"), true);
  await choose('prediction', 'add'); await click('lend-reveal');
  assert.match(await text('lend-prediction-feedback'), /^The result differs from your prediction\./);
  assert.match(await text('lend-prediction-feedback'), /Only \$800 of the new ETH counts as backing, and the whole debt stays\.$/, 'A different first answer is told what it missed.');
  await choose('application', 'added-eth'); await click('lend-check');
  await reload();
  assert.equal(await text('lend-feedback-title'), 'Lesson 4 done.');
  assert.equal(await evaluate("document.querySelector('input[name=lend-prediction]:checked').value"), 'add');
  assert.deepEqual(await working(), drafts);
  assert.equal(await evaluate("document.getElementById('lend-explore').href"), handoff);
  await evaluate(`{
    const progress = JSON.parse(localStorage.getItem('teren-lending-learning-v1'));
    // As 1.72.6 saved a finished lesson 4: right for the question asked then.
    progress.drafts.respond.reason = 'tradeoff';
    progress.drafts.respond.application = 'remaining-backing';
    progress.drafts.respond.questionRevisions = { reason: 1, application: 1 };
    localStorage.setItem('teren-lending-learning-v1', JSON.stringify(progress));
  }`);
  await reload();
  assert.equal(await evaluate("document.getElementById('lend-feedback').hidden"), true, 'An old completed answer does not show success for a revised question.');
  assert.equal(await evaluate("document.querySelector('input[name=lend-reason]')"), null);
  assert.equal(await evaluate("document.querySelector('input[name=lend-application]:checked')"), null);
  assert.equal(await evaluate("document.querySelector('input[name=lend-prediction]:checked').value"), 'add', 'The first question is the same one, reworded: its answer stays.');
  assert.ok(await evaluate("JSON.parse(localStorage.getItem('teren-lending-learning-v1')).completed.includes('respond')"), 'A finished lesson stays finished.');
  await choose('application', 'added-eth'); await click('lend-check');
  assert.equal(await text('lend-feedback-title'), 'Lesson 4 done.');
  await navigate(base + 'lending.html#loop-lesson=stress');
  assert.equal(await evaluate("document.getElementById('lend-prediction-field').closest('.scene-prediction')===null"), false);
  await navigate(base + 'lending.html#loop-lesson=build');
  assert.equal(await text('lend-flow-title'), 'Follow the money');
  assert.equal(await text('lend-flow-instruction'), 'Take one action, then look at what changed.');
  console.log('PASS: equal-budget response comparison, capped repayment, supplied ETH, unused cash, optional completion and restored answers/drafts/handoffs');

  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 740, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'lending.html#lesson=respond');
    for (const budget of [0, 1000, 4950, 5000, 6000]) {
      await fill('response-budget', String(budget));
      assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
      const size = await evaluate("({scene:document.getElementById('response-budget').getBoundingClientRect().bottom-document.querySelector('.response-figure').getBoundingClientRect().top,available:innerHeight-Math.max(0,document.querySelector('.topbar').getBoundingClientRect().bottom)})");
      assert.ok(size.scene <= size.available, `Response at ${width}px needs ${size.scene}px; available ${size.available}px.`);
    }
    await key('Home');
    await evaluate("document.getElementById('response-budget').scrollIntoView({block:'center'})");
    await settle(evaluate);
    const box = await evaluate("(()=>{const r=document.getElementById('response-budget').getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height}})()");
    assert.ok(box.height >= 44);
    const point = fraction => ({ x: box.left + 26 + (box.width - 52) * fraction, y: box.top + box.height / 2, id: 0 });
    await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    try {
      await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0)] });
      for (const fraction of [.2, .4, .6, .8, 1]) {
        await call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(fraction)] });
        await settle(evaluate);
        const top = await evaluate("document.getElementById('response-budget').getBoundingClientRect().top");
        assert.ok(Math.abs(top - box.top) < 1, `Response slider moved during a drag at ${width}px.`);
      }
      await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await call('Emulation.setTouchEmulationEnabled', { enabled: false }); }
    assert.equal(await evaluate("document.getElementById('response-budget').value"), '6000');
    await reduceMotion({ call, evaluate });
    try {
      await shortcut('Question');
      assert.equal(await evaluate("document.querySelector('.response-scene').getAnimations({subtree:true}).length"), 0);
      assert.ok(await evaluate("Array.from(document.querySelectorAll('.response-scene button')).every(button=>button.getBoundingClientRect().height>=44)"));
    } finally { await call('Emulation.setEmulatedMedia', { features: [] }); }
  }
  console.log('PASS: response comparison at 390px/320px, simultaneous columns, chart/control proximity, stable native touch dragging and reduced motion');
}
