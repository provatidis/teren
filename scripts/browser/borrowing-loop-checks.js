import assert from 'node:assert/strict';

const settle = evaluate => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');

export async function checkBorrowingLoops({ evaluate, click, fill, text, navigate, base, call }) {
  const checkPresetValidation = async () => {
    const selected = type => evaluate(`Array.from(document.querySelectorAll('[data-loop-${type}][aria-pressed=true]')).map(button=>button.getAttribute('data-loop-${type}'))`);
    const saved = await evaluate("sessionStorage.getItem('teren-loop-draft-v1')");
    assert.deepEqual(await selected('price'), ['1']);
    assert.deepEqual(await selected('rounds'), ['1']);
    for (const id of ['loop-future', 'loop-start']) {
      await fill(id, '');
      assert.deepEqual(await selected('price'), [], 'Incomplete prices cannot retain a selected price shortcut.');
      assert.deepEqual(await selected('rounds'), ['1'], 'Valid rounds remain selected while a price is incomplete.');
      assert.equal(await evaluate("document.getElementById('loop-results').hidden && document.getElementById('loop-share').disabled"), true);
      assert.equal(await evaluate("sessionStorage.getItem('teren-loop-draft-v1')"), saved);
      await fill(id, '2000');
      assert.deepEqual(await selected('price'), ['1']);
    }
    for (const rounds of ['', '1.5']) {
      await fill('loop-rounds', rounds);
      assert.deepEqual(await selected('rounds'), [], 'An incomplete or fractional round count cannot select an example.');
      assert.deepEqual(await selected('price'), ['1']);
      assert.equal(await evaluate("document.getElementById('loop-results').hidden && document.getElementById('loop-share').disabled"), true);
      assert.equal(await evaluate("sessionStorage.getItem('teren-loop-draft-v1')"), saved, 'Invalid edits preserve the last valid loop draft.');
    }
    await fill('loop-rounds', '1');
    assert.deepEqual(await selected('rounds'), ['1']);
    assert.equal(await evaluate("document.getElementById('loop-results').hidden"), false);
    await fill('loop-days', ''); await fill('loop-future', '1500'); await fill('loop-rounds', '3');
    assert.deepEqual(await selected('price'), ['0.75']);
    assert.deepEqual(await selected('rounds'), ['3'], 'Valid presets still update while elapsed time is incomplete.');
    assert.equal(await evaluate("sessionStorage.getItem('teren-loop-draft-v1')"), saved);
    await fill('loop-future', '2000'); await fill('loop-rounds', '1'); await fill('loop-days', '0');
  };
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  const oldLoan = await evaluate("sessionStorage.getItem('teren-lending-draft-v1')");
  const oldLearning = await evaluate("localStorage.getItem('teren-lending-learning-v1')");
  await navigate(base + 'lending.html#loops');
  assert.equal(await evaluate("document.getElementById('lending-experiment').hidden"), true);
  assert.equal(await evaluate("document.getElementById('lending-loops').hidden"), false);
  // Start this default-case check independently of preceding saved-draft checks.
  await click('loop-reset');
  await checkPresetValidation();
  assert.equal(await text('loop-net'), '$9,985.00');
  assert.equal(await text('loop-debt'), '$5,000.00');
  assert.equal(await evaluate("document.querySelectorAll('#loop-ledger details[open]').length"), 0);
  assert.match(await text('loop-ledger-context'), /starting price/);
  await click('loop-round-down');
  assert.equal(await evaluate("document.getElementById('loop-rounds').value"), '0');
  assert.equal(await evaluate("document.getElementById('loop-round-down').disabled"), true);
  assert.equal(await evaluate('document.activeElement.id'), 'loop-rounds');
  assert.match(await text('loop-outcome-title'), /Supply only/);
  assert.match(await text('loop-difference'), /Matches holding/);
  assert.match(await text('loop-unwind-net-label'), /no unwind needed/);
  assert.equal(await evaluate("document.getElementById('loop-ledger-help').hidden"), true);
  await click('loop-round-up');
  assert.equal(await evaluate("document.getElementById('loop-rounds').value"), '1');
  await evaluate("document.querySelector('#loop-ledger summary').click()");
  await fill('loop-future', '1900');
  assert.equal(await evaluate("document.querySelector('#loop-ledger details').open"), true);
  assert.match(await text('loop-ledger'), /USDC is spent/);
  await fill('loop-rounds', '3');
  assert.equal(await evaluate("document.querySelectorAll('#loop-ledger details').length"), 3);
  await fill('loop-future', '1500');
  assert.equal(await evaluate("document.getElementById('loop-difference').dataset.relation"), 'behind');
  await fill('loop-future', '100');
  assert.equal(await evaluate("document.getElementById('loop-liquidation-warning').hidden"), false);
  assert.match(await text('loop-unwind-status'), /preview stops/);
  assert.match(await text('loop-unwind-net-label'), /before liquidation/);
  assert.equal(await text('loop-unwind-cost'), 'Not run');
  assert.notEqual(await text('loop-unwind-debt'), '$0.00');
  await fill('loop-future', '2000');
  assert.equal(await text('loop-unwind-debt'), '$0.00');
  assert.match(await text('loop-unwind-cost-note'), /while building, plus/);
  await fill('loop-rounds', '4');
  await click('loop-round-up');
  assert.equal(await evaluate("document.getElementById('loop-rounds').value"), '5');
  assert.equal(await evaluate("document.getElementById('loop-round-up').disabled"), true);
  assert.equal(await evaluate('document.activeElement.id'), 'loop-rounds');
  await fill('loop-rounds', '1.5');
  assert.equal(await evaluate("document.getElementById('loop-results').hidden"), true);
  assert.equal(await evaluate("document.getElementById('loop-share').disabled"), true);
  await click('loop-fix-input'); await settle(evaluate);
  assert.equal(await evaluate('document.activeElement.id'), 'loop-rounds');
  await fill('loop-rounds', '3');
  await fill('loop-days', '365');
  const compound = await text('loop-debt');
  await evaluate("{ document.getElementById('loop-rates').open=true; const field=document.getElementById('loop-interestMode');field.value='simple';field.dispatchEvent(new Event('change',{bubbles:true})); }");
  assert.notEqual(await text('loop-debt'), compound);
  await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Clipboard unavailable')}}})");
  await click('loop-share');
  const shared = await evaluate("document.getElementById('loop-share-url').value");
  assert.match(shared, /loop=borrowing-loop-v1/);
  assert.equal(await evaluate('document.activeElement.id'), 'loop-share-url');
  await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise((resolve,reject)=>{window.rejectLoopCopy=reject})}})");
  await click('loop-share');
  await fill('loop-days', '30');
  await evaluate("window.rejectLoopCopy(new Error('Delayed clipboard failure'))");
  await settle(evaluate);
  assert.equal(await evaluate("document.getElementById('loop-share-url').hidden"), true);
  await navigate(shared);
  assert.equal(await evaluate("document.getElementById('loop-rounds').value"), '3');
  assert.equal(await evaluate("document.getElementById('loop-interestMode').value"), 'simple');
  await navigate(base + 'lending.html#loop=unsupported');
  assert.equal(await evaluate("document.getElementById('loop-route-note').hidden"), false);
  assert.equal(await evaluate("document.getElementById('loop-rounds').value"), '3');
  await click('lending-tool-loan');
  assert.equal(await evaluate("document.getElementById('lending-loops').hidden"), true);
  assert.equal(await evaluate("sessionStorage.getItem('teren-lending-draft-v1')"), oldLoan);
  await click('lending-tool-loops');
  assert.equal(await evaluate("document.getElementById('loop-days').value"), '365');

  await click('loop-reset');
  await fill('loop-rounds', '3');
  await fill('loop-future', '1500');
  await click('loop-compare-toggle');
  assert.equal(await evaluate("document.getElementById('loop-reference-rounds').value"), '1');
  assert.equal(await text('loop-reference-difference'), '$942.16 less than the reference');
  assert.match(await text('loop-compare-rows'), /\$5,296.59/);
  assert.match(await text('loop-compare-rows'), /\$6,238.75/);
  await click('loop-show-result'); await settle(evaluate);
  assert.equal(await evaluate('document.activeElement.id'), 'loop-round-comparison');
  await fill('loop-future', '100');
  assert.equal(await evaluate("document.getElementById('loop-compare-warning').hidden"), false);
  assert.match(await text('loop-compare-rows'), /Eligible for liquidation/);
  await fill('loop-future', '1500');
  await evaluate("{ const field=document.getElementById('loop-reference-rounds');field.value='3';field.dispatchEvent(new Event('change',{bubbles:true})); }");
  assert.equal(await text('loop-reference-difference'), 'Matches the reference');
  assert.match(await text('loop-round-comparison-takeaway'), /same construction choices/);
  await evaluate("{ const field=document.getElementById('loop-reference-rounds');field.value='0';field.dispatchEvent(new Event('change',{bubbles:true})); }");
  await fill('loop-days', '365');
  assert.equal(await text('loop-reference-label'), 'Supply only');
  assert.match(await text('loop-compare-rows'), /No debt/);
  await navigate(base + 'lending.html#loops');
  assert.equal(await evaluate("document.getElementById('loop-reference-rounds').value"), '0');
  assert.equal(await evaluate("document.getElementById('loop-compare-options').hidden"), false);
  await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Clipboard unavailable')}}})");
  await click('loop-share');
  const comparisonLink = await evaluate("document.getElementById('loop-share-url').value");
  assert.match(comparisonLink, /compare=0/);
  await click('loop-reset');
  assert.equal(await evaluate("document.getElementById('loop-round-comparison').hidden"), true);
  await navigate(comparisonLink);
  assert.equal(await text('loop-reference-label'), 'Supply only');
  await navigate(comparisonLink + '&compare=1');
  assert.equal(await evaluate("document.getElementById('loop-route-note').hidden"), false);
  assert.equal(await text('loop-reference-label'), 'Supply only');
  await navigate(shared);
  assert.equal(await evaluate("document.getElementById('loop-round-comparison').hidden"), true);

  const choose = (group, value) => evaluate(`document.querySelector('input[name="lend-${group}"][value="${value}"]').click()`);
  const flowIndex = () => evaluate("document.querySelector('.scene-player').dataset.stage");
  const jumpFlow = stage => evaluate(`document.querySelector('.scene-jump [data-stage="${stage}"]').click()`);
  const moveFlow = async key => {
    if (key === 'Home') return jumpFlow(0);
    if (key === 'End') return evaluate("Array.from(document.querySelectorAll('.scene-jump [data-stage]')).at(-1).click()");
    const id = key === 'ArrowRight' ? 'loop-flow-next' : 'loop-flow-previous';
    if (await evaluate(`document.getElementById('${id}').disabled`)) return;
    await evaluate(`document.getElementById('${id}').focus()`);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  };
  const lessons = [['build', 'more', 'buy-eth', 'supplied'], ['stress', 'same', 'exposure', 'backing-not-profit'], ['unwind', 'sell', 'backing', 'debt-remains']];
  for (const [index, [id, prediction, reason, application]] of lessons.entries()) {
    await navigate(base + 'lending.html#loop-lesson=' + id);
    assert.equal(await evaluate("document.querySelectorAll('#lending-learn input[type=number]').length"), 0);
    assert.equal(await text('lend-number'), 'LESSON ' + (index + 1) + ' OF 3');
    assert.equal(await evaluate("document.getElementById('lend-visual').hidden"), false);
    if (id !== 'stress') {
      // Exploration stays optional; the explicit outcome button restores the question frame.
      assert.equal(await evaluate("document.getElementById('lend-reveal').disabled"), false);
      assert.equal(await evaluate("document.getElementById('lend-observe').hidden"), true);
      assert.equal(await evaluate("document.getElementById('loop-flow-next').checkVisibility()"), true);
      assert.equal(await evaluate("document.querySelector('.scene-prediction input').checkVisibility()"), true);
      assert.equal(await evaluate("document.querySelectorAll('#loop-flow-slider').length"), 0);
      await moveFlow('ArrowRight');
    }
    await choose('prediction', prediction); await evaluate("document.querySelector('#lend-money-flow .scene-prediction-show').click()");
    assert.match(await text('lend-prediction-feedback'), /^The result differs from your prediction\./);
    assert.equal(await evaluate("document.getElementById('lend-money-flow').hidden"), false);
    if (id !== 'stress') {
      assert.equal(await flowIndex(), '3');
      await moveFlow('Home');
    }
    if (id === 'build') {
      assert.equal(await text('lend-application-label'), 'After buying, before supplying');
      assert.equal(await text('lend-application-evidence-title'), 'Where the ETH is now');
      assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#lend-application-evidence dd')).map(value=>value.textContent)"), ['5 ETH', '2.5 ETH', '5,000 USDC']);
      const questionEvidence = await text('lend-application-evidence');
      assert.equal(await text('loop-flow-supplied'), '5 ETH');
      assert.equal(await text('loop-flow-debt'), '0 USDC');
      assert.equal(await evaluate("document.querySelectorAll('.scene-jump [data-stage]').length"), 4);
      await moveFlow('ArrowRight');
      assert.match(await text('loop-flow-wallet'), /5,000 USDC/);
      assert.equal(await text('loop-flow-debt'), '5,000 USDC');
      assert.match(await text('loop-flow-debt-change'), /\+5,000 USDC owed/);
      assert.equal(await text('loop-flow-supplied-change'), 'Unchanged');
      assert.equal(await evaluate("document.getElementById('loop-flow-route-debt').dataset.active"), 'false', 'Borrowed tokens must not appear to come from the debt card.');
      await moveFlow('ArrowRight');
      assert.match(await text('loop-flow-wallet'), /2.5 ETH/);
      assert.equal(await text('loop-flow-supplied'), '5 ETH');
      assert.equal(await text('loop-flow-net'), 'Assets minus debt: $10,000.00');
      assert.equal(await text('loop-flow-wallet-change'), '5,000 USDC → 2.5 ETH');
      assert.equal(await text('loop-flow-debt-change'), 'Unchanged');
      await moveFlow('End');
      assert.equal(await text('lend-application-evidence'), questionEvidence, 'Exploring a completed round does not change the paused application balances.');
      assert.equal(await text('loop-flow-supplied'), '7.5 ETH');
      assert.equal(await text('loop-flow-debt'), '5,000 USDC');
      assert.ok(await evaluate("document.getElementById('loop-flow-next').checkVisibility()"));
      assert.match(await text('loop-flow-selected'), /Supply · 4 \/ 4/);
      assert.equal(await text('loop-flow-supplied-change'), '+2.5 ETH moved in');
      assert.equal(await evaluate("document.getElementById('loop-flow-route-supplied').dataset.direction"), 'down');
      assert.equal(await evaluate("document.getElementById('loop-flow-route-supplied').dataset.active"), 'true');
      const beforeReplay = await text('loop-flow-wallet');
      await click('loop-flow-replay');
      assert.equal(await flowIndex(), '3');
      assert.equal(await text('loop-flow-wallet'), beforeReplay);
      await moveFlow('Home');
      assert.equal(await text('loop-flow-debt'), '0 USDC');
      assert.equal(await text('loop-flow-wallet-change'), 'Starting balance');
      await moveFlow('ArrowLeft');
      assert.equal(await flowIndex(), '0');
      await click('loop-flow-next'); await click('loop-flow-next'); await click('loop-flow-next');
      assert.ok(await evaluate("document.getElementById('loop-flow-next').checkVisibility()"));
      await click('loop-flow-previous');
      assert.match(await text('loop-flow-wallet'), /2.5 ETH/);
      assert.equal(await text('loop-flow-wallet-change'), '5,000 USDC → 2.5 ETH');
      assert.equal(await text('loop-flow-net'), 'Assets minus debt: $10,000.00');
      assert.equal(await evaluate("document.querySelector('.loop-flow-balances').dataset.motion"), 'false', 'Revisiting an earlier stage is not an animated undo.');
    } else if (id === 'unwind') {
      assert.equal(await evaluate("document.querySelectorAll('.scene-jump [data-stage]').length"), 8);
      assert.equal(await text('loop-flow-debt'), '8,735.01 USDC');
      assert.equal(await text('loop-flow-supplied'), '9.354403 ETH');
      await moveFlow('ArrowRight');
      assert.match(await text('loop-flow-wallet'), /3.70027 ETH/);
      assert.equal(await text('loop-flow-debt'), '8,735.01 USDC');
      assert.match(await text('loop-flow-health'), /1.04/);
      assert.equal(await evaluate("document.getElementById('loop-flow-route-supplied').dataset.direction"), 'up');
      await moveFlow('ArrowRight');
      assert.match(await text('loop-flow-wallet'), /7,378.34 USDC/);
      assert.equal(await text('loop-flow-debt'), '8,735.01 USDC');
      assert.match(await text('loop-flow-costs'), /\$22.20/);
      assert.equal(await text('loop-flow-net'), 'Assets minus debt: $9,951.59');
      await moveFlow('ArrowRight');
      assert.equal(await text('loop-flow-debt'), '1,356.67 USDC');
      assert.equal(await text('loop-flow-wallet'), '0 USDC 0 ETH');
      assert.match(await text('loop-flow-health'), /6.67/);
      assert.equal(await evaluate("document.getElementById('loop-flow-route-debt').dataset.active"), 'true');
      assert.equal(await text('loop-flow-net'), 'Assets minus debt: $9,951.59');
      await moveFlow('ArrowRight'); await moveFlow('ArrowRight');
      assert.equal(await text('loop-flow-debt'), '1,356.67 USDC');
      assert.match(await text('loop-flow-wallet'), /1,356.67 USDC/);
      assert.match(await text('loop-flow-costs'), /\$26.28/);
      await moveFlow('ArrowRight');
      assert.equal(await text('loop-flow-debt'), '0 USDC');
      assert.equal(await text('loop-flow-wallet'), '0 USDC 0 ETH');
      assert.equal(await text('loop-flow-supplied'), '4.973756 ETH');
      assert.match(await text('loop-flow-health'), /No debt/);
      await moveFlow('End');
      assert.match(await text('loop-flow-wallet'), /4.973756 ETH/);
      assert.equal(await text('loop-flow-supplied'), '0 ETH');
      assert.equal(await text('loop-flow-net'), 'Assets minus debt: $9,947.51');
      assert.match(await text('loop-flow-selected'), /Withdraw rest · 8 \/ 8/);
      await click('loop-flow-previous');
      assert.equal(await text('loop-flow-supplied'), '4.973756 ETH');
      assert.equal(await text('loop-flow-wallet'), '0 USDC 0 ETH');
      await click('loop-flow-next');
      assert.ok(await evaluate("document.getElementById('loop-flow-next').checkVisibility()"));
      await moveFlow('Home');
      assert.equal(await text('loop-flow-net'), 'Assets minus debt: $9,973.79');
      assert.match(await text('loop-flow-costs'), /\$0.00/);
    }
    await click('lend-check');
    assert.equal(await text('lend-feedback-title'), 'Review your answers.');
    await choose('reason', reason); await choose('application', application); await click('lend-check');
    assert.equal(await text('lend-feedback-title'), 'Both answers are correct.');
    if (id === 'unwind') {
      assert.equal(await text('lend-application-label'), 'The same sale, with a cost');
      assert.match(await text('lend-application-evidence'), /Before this sale/);
      assert.match(await text('lend-application-evidence'), /Swap loss on this sale/);
      assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#lend-application-evidence dd')).map(value=>value.textContent)"), ['1,356.67 USDC', '1,356.67 USDC', '$2,000.00', '0.3%']);
      const connection = /Selling about 0\.6783 ETH would leave 4\.07 USDC unpaid.*walkthrough sells about 0\.6804 ETH in its last repayment pass/;
      assert.match(await text('lend-application-choices-feedback'), connection, 'Correct answers connect the hypothetical shortfall to the actual walkthrough.');
      assert.equal(await evaluate(`(() => {
        const evidence = document.getElementById('lend-application-evidence');
        const question = document.getElementById('lend-application-question').closest('fieldset');
        const hint = document.getElementById('lend-hint');
        // The panel that follows an answer belongs to the essentials: it stays closed here.
        const after = [...question.parentElement.children].slice([...question.parentElement.children].indexOf(question) + 1).find(node => !node.hidden);
        return Boolean(evidence.compareDocumentPosition(question) & Node.DOCUMENT_POSITION_FOLLOWING)
          && after === hint && document.getElementById('lend-answer-evidence').hidden;
      })()`), true, 'Evidence leads directly to the question and all its choices, then the hint.');
      assert.equal(await evaluate("document.getElementById('unwind-application')"), null, 'The last-pass cost question has no unrelated first-pass recap.');
      await choose('application', 'same-repayment');
      await click('lend-check');
      assert.equal(await text('lend-feedback-title'), 'Review your answers.');
      assert.match(await text('lend-application-choices-feedback'), /cost reduces.*USDC/);
      assert.match(await text('lend-application-choices-feedback'), connection, 'A wrong answer gets the same numerical connection to Observe.');
      await choose('application', 'retained-eth'); await click('lend-check');
      assert.match(await text('lend-application-choices-feedback'), /not taken separately from the ETH you keep/);
      assert.match(await text('lend-application-choices-feedback'), connection);
      await choose('application', application); await click('lend-check');
      assert.equal(await text('lend-feedback-title'), 'Both answers are correct.');
    }
    const priorAnswers = await evaluate(`['reason', 'application'].map(key => document.querySelector('input[name="lend-' + key + '"]:checked').value)`);
    await evaluate(`Array.from(document.querySelectorAll('input[name="lend-prediction"]')).find(input => !input.checked).click()`);
    assert.deepEqual(await evaluate(`['reason', 'application'].map(key => document.querySelector('input[name="lend-' + key + '"]:checked').value)`), priorAnswers);
    assert.equal(await evaluate("document.getElementById('lend-assessment').hidden"), false);
    assert.equal(await evaluate("document.getElementById('lend-feedback').hidden"), false);
    assert.equal(await text('lend-feedback-title'), 'Both answers are correct.');
    assert.equal(await evaluate("document.querySelector('#lend-money-flow .scene-prediction-show').textContent"), 'Show the outcome again ↓');
    await click('lend-reveal');
    assert.equal(await text('lend-feedback-title'), 'Both answers are correct.', 'Reading the explanation does not erase checked answers.');
    assert.equal(await text('lend-progress'), (index + 1) + ' of 3 done');
    assert.match(await evaluate("document.getElementById('lend-explore').href"), /loop=borrowing-loop-v1/);
    assert.equal(await evaluate("document.getElementById('lend-explore').target"), '_blank');
  }
  await navigate(base + 'lending.html#learn');
  assert.equal(await text('lend-number'), 'LESSON 3 OF 3');
  await click('lending-nav-experiment');
  assert.equal(await evaluate('location.hash'), '#loops');
  assert.equal(await evaluate("document.getElementById('loop-days').value"), '365');
  assert.equal(await evaluate("localStorage.getItem('teren-lending-learning-v1')"), oldLearning);
  assert.equal(await evaluate("sessionStorage.getItem('teren-lending-draft-v1')"), oldLoan);
  console.log('PASS: loop ledger, exposure, compounding, unwind blocking, strict links, independent drafts and three conceptual lessons');

  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  try {
    await navigate(base + 'lending.html#loop-lesson=unwind');
    await moveFlow('Home');
    await click('loop-flow-next');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('#loop-flow-route-supplied .loop-flow-traveller')).animationName"), 'none');
    assert.equal(await evaluate("getComputedStyle(document.getElementById('loop-flow-route-supplied')).visibility"), 'visible');
    assert.match(await text('loop-flow-copy'), /ETH moves to your wallet/);
    await navigate(base + 'lending.html#loop-lesson=build');
    await moveFlow('Home');
    await click('loop-flow-next');
    assert.equal(await evaluate("getComputedStyle(document.querySelector('[data-pocket=wallet]')).animationName"), 'none');
    assert.equal(await text('loop-flow-debt'), '5,000 USDC');
  } finally { await call('Emulation.setEmulatedMedia', { features: [] }); }
  console.log('PASS: visual lessons support optional predictions, restore assessed outcomes and explain transfers with reduced motion');

  for (const [width, height] of [[390, 844], [320, 740]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'lending.html#loops');
    await click('loop-reset');
    await checkPresetValidation();
    await click('loop-round-up');
    assert.equal(await evaluate("document.getElementById('loop-rounds').value"), '2');
    await click('loop-round-down');
    assert.equal(await evaluate("document.getElementById('loop-rounds').value"), '1');
    await click('loop-show-result'); await settle(evaluate);
    assert.equal(await evaluate('document.activeElement.id'), 'loop-outcome');
    assert.ok(await evaluate("document.getElementById('loop-outcome').getBoundingClientRect().top>=document.getElementById('loop-quick-result').getBoundingClientRect().bottom"));
    await click('loop-compare-toggle');
    await click('loop-show-result'); await settle(evaluate);
    assert.equal(await evaluate('document.activeElement.id'), 'loop-round-comparison');
    assert.ok(await evaluate("document.getElementById('loop-round-comparison').getBoundingClientRect().top>=document.getElementById('loop-quick-result').getBoundingClientRect().bottom"));
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'), false);
    await click('loop-compare-toggle');
    await fill('loop-rounds', '5');
    await evaluate("document.getElementById('loop-setup').open=true");
    await fill('loop-threshold', '70');
    await evaluate("document.getElementById('loop-setup').open=false");
    await click('loop-show-result'); await settle(evaluate);
    assert.equal(await evaluate('document.activeElement.id'), 'loop-threshold');
    assert.equal(await evaluate("document.getElementById('loop-setup').open"), true);
    await fill('loop-threshold', '80');
    await fill('loop-future', '1500');
    await evaluate("document.getElementById('loop-unwind-details').open=true;document.querySelector('#loop-ledger details').open=true");
    await settle(evaluate);
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'), false);
    assert.ok(await evaluate("Array.from(document.querySelectorAll('#loop-price-chart .chart-label')).every(e=>Number.parseFloat(getComputedStyle(e).fontSize)*document.getElementById('loop-price-chart').getBoundingClientRect().width/620>=11.9)"));
    const tapNext = async () => {
      await evaluate("document.getElementById('loop-flow-next').scrollIntoView({block:'center'})");
      await settle(evaluate);
      const point = await evaluate("(()=>{const r=document.getElementById('loop-flow-next').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,id:0}})()");
      assert.ok(await evaluate("document.getElementById('loop-flow-next').getBoundingClientRect().height>=44"));
      await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
      await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await settle(evaluate);
    };
    await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    try {
      await navigate(base + 'lending.html#loop-lesson=build');
      await moveFlow('Home');
      for (let stage = 1; stage <= 3; stage++) {
        await tapNext(); assert.equal(await flowIndex(), String(stage));
      }
      assert.equal(await text('loop-flow-supplied'), '7.5 ETH');
      assert.equal(await text('loop-flow-net'), 'Assets minus debt: $10,000.00');
      await tapNext(); assert.equal(await flowIndex(), '0', 'The final action starts a fresh visual pass.');
      assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'), false);
      await navigate(base + 'lending.html#loop-lesson=unwind');
      await click('lend-retry'); await click('lend-reveal');
      await moveFlow('Home');
      const progressBefore = await text('lend-progress');
      for (let stage = 1; stage <= 7; stage++) {
        await tapNext(); assert.equal(await flowIndex(), String(stage));
      }
      assert.equal(await text('loop-flow-debt'), '0 USDC');
      assert.match(await text('loop-flow-wallet'), /4.973756 ETH/);
      assert.equal(await text('lend-progress'), progressBefore);
      assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'), false);
    } finally { await call('Emulation.setTouchEmulationEnabled', { enabled: false }); }
    await choose('reason', 'backing'); await choose('application', 'debt-remains'); await click('lend-check'); await settle(evaluate);
    assert.equal(await evaluate('document.activeElement.id'), 'lend-feedback');
    assert.ok(await evaluate("document.getElementById('lend-next').getBoundingClientRect().bottom<=innerHeight"));
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'), false);
    assert.equal(await evaluate("document.getElementById('lend-application-scene')"), null);
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'), false);
  }
  console.log('PASS: loop results, invalid-field focus, expanded ledger/unwind, readable chart and lesson feedback at 390px/320px');
}
