import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';
import { reduceMotion } from './motion-settled.js';

export async function checkLendingScenes({ evaluate, click, text, navigate, reload, base, call }) {
  const saved = () => evaluate("localStorage.getItem('teren-lending-learning-v1')");
  const isolated = () => evaluate("[localStorage.getItem('teren-lending-draft-v1'),localStorage.getItem('teren-loop-draft-v1'),localStorage.getItem('teren-loop-learning-v1')]");
  const stage = () => evaluate("document.querySelector('#lend-money-flow .scene-player').dataset.stage");
  const choose = (name, value) => evaluate(`document.querySelector('input[name="lend-${name}"][value="${value}"]').click()`);
  const enter = async id => {
    await evaluate(`document.getElementById('${id}').focus()`);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  };
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate(base + 'supply-and-collateral');
  const working = await isolated();
  const completed = JSON.parse(await saved()).completed;
  await evaluate(`(() => {
    const key = 'teren-lending-learning-v1', progress = JSON.parse(localStorage.getItem(key));
    // Saved before the lessons moved to one question: right for the question asked then.
    progress.drafts.borrow = { prediction: 'same', reason: 'liability', application: 'opening-limit', revealed: true, seed: 17, questionRevisions: { application: 2 } };
    localStorage.setItem(key, JSON.stringify(progress));
  })()`);
  await navigate(base + 'borrowing');
  assert.equal(await evaluate("document.querySelector('input[name=lend-application]:checked')"), null);
  assert.deepEqual(await evaluate("[document.querySelectorAll('#lend-form fieldset').length, document.querySelectorAll('input[name=lend-reason]').length]"), [1, 0], 'The essentials ask one question and no “why”.');
  assert.deepEqual(await evaluate("[document.getElementById('lend-check-title').textContent, document.getElementById('lend-check').textContent]"), ['Apply the idea', 'Check answer →']);
  assert.equal(await evaluate("document.querySelector('input[name=lend-prediction]:checked').value"), 'same');
  assert.deepEqual(JSON.parse(await saved()).completed, completed);
  assert.equal(JSON.parse(await saved()).drafts.borrow.questionRevisions.application, 3);
  for (const [id, questionStage, application, done] of [
    ['supply', '2', 'keep', 'Lesson 1 done.'], ['borrow', '1', 'liquidatable', 'Lesson 2 done.'],
  ]) {
    await navigate(base + lessonAddress('lending.html#lesson=' + id));
    await click('lend-retry');
    assert.equal(await stage(), '0');
    assert.equal(await evaluate("document.getElementById('lend-reveal').disabled"), false);
    assert.equal(await evaluate("document.querySelector('.scene-prediction input').checkVisibility()"), true);
    assert.equal(await evaluate("document.querySelector('.scene-prediction-question').textContent"), await text('lend-question'));
    const initial = await saved();
    await enter('loan-scene-next');
    assert.equal(await stage(), '1');
    if (id === 'supply') {
      assert.equal(await text('loan-scene-eth'), '0.00 ETH');
      assert.equal(await text('loan-scene-supply'), '5.00 ETH');
      assert.equal(await text('loan-scene-net'), '$10,000.00');
      await click('loan-scene-next');
      assert.equal(await text('loan-scene-supply'), '5.10 ETH');
      assert.equal(await text('loan-scene-capacity'), '$0.00');
      assert.equal(await text('loan-scene-net'), '$10,200.00');
      await click('loan-scene-next');
      assert.equal(await text('loan-scene-collateral'), 'Collateral on');
      assert.equal(await text('loan-scene-capacity'), '$7,650.00');
      assert.equal(await text('loan-scene-supply'), '5.10 ETH');
      assert.equal(await text('loan-scene-debt'), '0.00 USDC');
      assert.equal(await text('loan-scene-net'), '$10,200.00');
    } else {
      assert.equal(await text('loan-scene-cash'), '5,000.00 USDC');
      assert.equal(await text('loan-scene-debt'), '5,000.00 USDC');
      assert.equal(await text('loan-scene-supply'), '5.00 ETH');
      assert.equal(await text('loan-scene-capacity'), '$2,500.00');
      assert.equal(await text('loan-scene-net'), '$10,000.00');
      assert.match(await text('loan-scene-cue'), /^Pool → wallet:/);
    }
    const frame = await evaluate("document.querySelector('.loan-scene-figure').textContent");
    await click('loan-scene-replay'); await click('loan-scene-replay');
    assert.equal(await evaluate("document.querySelector('.loan-scene-figure').textContent"), frame);
    await evaluate("document.querySelector('.scene-jump > summary').click()");
    await evaluate("document.querySelector('.scene-jump [data-stage=\"0\"]').click()");
    assert.equal(await stage(), '0');
    assert.equal(await evaluate("document.querySelector('.scene-jump [data-stage=\"0\"]').getAttribute('aria-current')"), 'step');
    assert.equal(await evaluate("document.getElementById('loan-scene-previous').disabled"), true);
    assert.equal(await saved(), initial, 'Scene actions never alter saved answers.');
    await evaluate("document.querySelector('.scene-jump > summary').click()");
    // On a fresh lesson the button under the figure shows what happens, as the prediction's own button does.
    assert.equal(await text('lend-reveal'), 'See what happens ↑');
    await click('lend-reveal');
    assert.equal(await stage(), questionStage, 'The figure shows the question’s result.');
    assert.equal(await text('lend-reveal'), 'Continue ↓');
    assert.equal(await evaluate('document.activeElement.id'), 'lend-prediction-feedback', 'The first press moves to the outcome.');
    assert.equal(await evaluate("(r => r.top >= 0 && r.bottom <= innerHeight)(document.getElementById('lend-prediction-feedback').getBoundingClientRect())"), true, 'The outcome is on the screen.');
    // After that it leads on to the card and leaves an explored frame in place.
    await evaluate("document.querySelector('.scene-jump > summary').click()");
    await evaluate("document.querySelector('.scene-jump [data-stage=\"0\"]').click()");
    await click('lend-reveal');
    assert.equal(await stage(), '0', 'Continuing preserves the explored frame.');
    assert.equal(await evaluate('document.activeElement.id'), 'lend-observe-title');
    assert.match(await text('lend-observe-title'), id === 'supply' ? /one year with collateral off/ : /borrowing 5,000 USDC/);
    await evaluate("document.querySelector('#lend-money-flow .scene-prediction-show').click()");
    assert.equal(await stage(), questionStage);
    if (id === 'supply') assert.equal(await text('loan-scene-collateral'), 'Collateral off');
    if (id === 'borrow') {
      assert.equal(await text('lend-application-label'), 'Borrowing the maximum');
      // The panel holds the answer, so it stays closed until an answer is checked.
      assert.deepEqual(await evaluate("['lend-application-evidence', 'lend-answer-evidence'].map(id => document.getElementById(id).hidden)"), [true, true]);
      assert.doesNotMatch(await text('lend-assessment'), /1,875|6\.25|7,200/);
      // The card says what the 80% counts, the one thing the page had not said, and nothing the outcome and caption said.
      assert.equal(await text('lend-explanation'), 'The liquidation rule counts 80% of your ETH’s value against what you owe. In a liquidation, someone else repays some or all of your debt and takes ETH of yours worth that much, plus a bonus. That ETH does not come back if the price recovers.');
      assert.deepEqual(await evaluate("[document.getElementById('lend-takeaway').hidden, document.querySelector('#lend-observe .eyebrow'), document.getElementById('lend-observe').firstElementChild.id]"), [true, null, 'lend-observe-title']);
      await choose('application', 'solvent'); await click('lend-check');
      assert.equal(await evaluate("document.getElementById('lend-application-choices-feedback').dataset.state"), 'different');
      assert.match(await text('lend-application-choices-feedback'), /Being worth more than the debt is not the test/);
      assert.equal(await evaluate("document.getElementById('lend-feedback').hidden"), true, 'One question: its own feedback says what to review.');
      assert.equal(await evaluate("document.getElementById('lend-answer-evidence').hidden"), false);
      assert.ok(await evaluate("document.getElementById('lend-answer-evidence').compareDocumentPosition(document.getElementById('lend-application-choices-feedback')) & Node.DOCUMENT_POSITION_PRECEDING"), 'The panel follows the feedback.');
      assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#lend-answer-evidence dd')).map(value=>value.textContent)"), ['7,500 USDC', '$9,000', '$7,200', '6.25%']);
      assert.match(await text('lend-answer-evidence'), /1,875/);
      assert.match(await text('lend-answer-evidence'), /2,000/);
      assert.equal(await evaluate("document.querySelector('#lend-answer-evidence .learn-price-track').style.getPropertyValue('--price-boundary')"), '93.75%');
      // The question's own price is on the picture, past the boundary.
      assert.equal(await evaluate("document.querySelector('#lend-answer-evidence .learn-price-track').style.getPropertyValue('--price-later')"), '90%');
      assert.ok(await evaluate("document.querySelector('#lend-answer-evidence .learn-price-later').getBoundingClientRect().left < document.querySelector('#lend-answer-evidence .learn-price-boundary').getBoundingClientRect().left"));
      assert.match(await evaluate("document.querySelector('#lend-answer-evidence .learn-price-margin').textContent"), /Price after the fall: \$1,800\.00 Liquidation boundary: \$1,875\.00 Starting price: \$2,000\.00/);
      assert.equal(await evaluate("document.querySelector('#lend-answer-evidence .learn-price-track').getAttribute('aria-hidden')"), 'true', 'The decorative bar has equivalent readable price labels.');
      assert.equal(await evaluate("document.querySelector('#lend-answer-evidence .learn-explore').textContent"), 'Try a lower loan amount in the lab ↗');
      assert.deepEqual(await evaluate("(() => { const link = document.querySelector('#lend-answer-evidence .learn-explore'); const p = new URLSearchParams(new URL(link.href).hash.slice(1)); return [link.target, ...['borrow','start','future','days','maxLTV','threshold'].map(key=>Number(p.get(key)))]; })()"), ['_blank', 7500, 2000, 1800, 0, 75, 80]);
      await choose('application', 'cushion');
      assert.equal(await evaluate("document.getElementById('lend-answer-evidence').hidden"), true, 'A changed answer closes the panel until it is checked.');
    }
    assert.equal(await evaluate("document.querySelector('input[name=lend-prediction]:checked')===null"), true);
    await choose('application', application); await click('lend-check');
    assert.equal(await text('lend-feedback-title'), done);
    assert.equal(await evaluate("document.getElementById('lend-application-choices-feedback').dataset.state"), 'match');
    assert.equal(await evaluate('document.activeElement.id'), 'lend-application-choices-feedback', 'A right answer keeps its explanation in view; the done box follows.');
    const checked = await saved();
    const handoff = await evaluate("document.getElementById('lend-explore').href");
    assert.match(handoff, /loan=collateral-loan-v1/);
    assert.match(handoff, id === 'supply' ? /collateralEnabled=false/ : /borrow=5000/);
    assert.match(handoff, id === 'supply' ? /days=365/ : /days=0/);
    assert.equal(await text('lend-explore'), 'Open the lesson setup in the lab ↗');
    // Both lessons follow a checked answer with a lab link: the borrowing lesson’s price-room panel, and the supply lesson’s own case.
    assert.equal(await evaluate("document.getElementById('lend-answer-evidence').hidden"), false);
    if (id === 'supply') assert.deepEqual(await evaluate("[document.querySelector('#lend-answer-evidence h4').textContent, document.querySelector('#lend-answer-evidence .learn-question-note').textContent, document.querySelector('#lend-answer-evidence .learn-explore').textContent]"),
      ['See it in the lab', 'Opens the 5.1 ETH with collateral on, nothing borrowed and ETH at $1,000.', 'See the halved price in the lab ↗']);
    const evidence = await text('lend-answer-evidence');
    await click('loan-scene-next');
    assert.equal(await saved(), checked);
    assert.equal(await evaluate("document.getElementById('lend-explore').href"), handoff);
    assert.equal(await text('lend-answer-evidence'), evidence, 'Exploring Observe never changes the separate maximum-borrowing application.');
    await reload();
    assert.equal(await stage(), questionStage);
    assert.equal(await text('lend-feedback-title'), done);
    assert.equal(await text('lend-answer-evidence'), evidence, 'A finished lesson reopens with its answer and the figures behind it.');
    assert.equal(await evaluate("document.querySelector('input[name=lend-prediction]:checked')===null"), true);
    assert.equal(await evaluate("document.querySelector('.scene-prediction input').checkVisibility()"), true);
    assert.equal(await evaluate("document.getElementById('lend-prediction-field').checkVisibility()"), true);
    await choose('prediction', id === 'supply' ? 'more' : 'same');
    assert.equal(await evaluate("document.getElementById('lend-assessment').hidden"), false);
    assert.equal(await evaluate("document.getElementById('lend-feedback').hidden"), false);
    assert.equal(await text('lend-feedback-title'), done);
    assert.equal(await evaluate("document.querySelector('input[name=lend-application]:checked').value"), application);
    assert.equal(await stage(), questionStage, 'Choosing a prediction must not reset the explored scene.');
    await click('lend-reveal');
    assert.match(await text('lend-prediction-feedback'), /^Your prediction matches/);
  }
  assert.deepEqual(await isolated(), working, 'The working loan, loop and loop progress stay unchanged.');
  assert.deepEqual(JSON.parse(await saved()).completed, completed, 'Existing completion survives retrying a visual lesson.');
  await navigate(base + 'loop-price-fall');
  assert.equal(await evaluate("document.getElementById('lend-prediction-field').closest('.scene-prediction')===null"), false);
  assert.ok(await evaluate("document.querySelector('.scene-prediction-question').getBoundingClientRect().width") > 100);
  await navigate(base + 'borrowing-loop');
  assert.equal(await evaluate("document.querySelector('.loan-scene')===null"), true);
  assert.ok(await evaluate("document.querySelector('#lend-money-flow .scene-player')!==null"));
  console.log('PASS: supply/borrow scenes, exact balances, optional predictions, keyboard actions, completion, restoration and draft/handoff isolation');

  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 740, deviceScaleFactor: 1, mobile: true });
    for (const id of ['supply', 'borrow']) {
      await navigate(base + lessonAddress('lending.html#lesson=' + id));
      if (id === 'borrow') {
        await click('lend-reveal');
        await choose('application', 'liquidatable'); await click('lend-check');
        assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
        assert.equal(await text('lend-answer-evidence-value-3'), '6.25%');
        assert.ok(await evaluate("document.getElementById('lend-answer-evidence').getBoundingClientRect().width<=innerWidth"));
      }
      await evaluate("document.querySelector('.scene-jump > summary').click()");
      const count = await evaluate("document.querySelectorAll('.scene-jump [data-stage]').length");
      for (let i = 0; i < count; i++) {
        await evaluate(`document.querySelector('.scene-jump [data-stage="${i}"]').click()`);
        assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
        const size = await evaluate("({scene:document.getElementById('loan-scene-next').getBoundingClientRect().bottom-document.querySelector('.loan-scene-figure').getBoundingClientRect().top,available:innerHeight-Math.max(0,document.querySelector('.topbar').getBoundingClientRect().bottom)})");
        assert.ok(size.scene <= size.available, `${id}, stage ${i}, ${width}px: scene and primary action need ${size.scene}px; available ${size.available}px.`);
      }
      await reduceMotion({ call, evaluate });
      try {
        await click('loan-scene-replay');
        assert.equal(await evaluate("document.querySelector('.loan-scene-figure').getAnimations({subtree:true}).length"), 0);
        assert.ok(await evaluate("Array.from(document.querySelectorAll('.scene-actions button')).every(button=>button.getBoundingClientRect().height>=44)"));
      } finally { await call('Emulation.setEmulatedMedia', { features: [] }); }
    }
  }
  console.log('PASS: lending scenes at 390px/320px, short-screen balances and controls, direct steps and reduced motion');
}
