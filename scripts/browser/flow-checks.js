import assert from 'node:assert/strict';

const settle = evaluate => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');

export async function checkExperimentFlow({ evaluate, click, fill, text, navigate, base, call }) {
  await navigate(base + 'liquidity.html#experiment');
  await click('nav-inspect');
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.workspace-links a')].filter(a=>!a.hidden).map(a=>a.textContent)"), ['Uniswap v2 pool', 'Uniswap v3 position', 'Historical cases', 'Back to experiments']);
  await click('nav-experiment');
  await click('example-start'); await settle(evaluate);
  assert.equal(await text('scenario-lp-value'), '$5,000.00');
  assert.equal(await text('scenario-hold-value'), '$5,000.00');
  assert.equal(await evaluate('document.activeElement.id'), 'scenario-controls');
  await fill('scenario-future', '4500');
  await click('example-start'); await settle(evaluate);
  assert.equal(await evaluate("document.getElementById('scenario-future').value"), '2000', 'Reopening the simple example must restore its assumptions even with the same fragment.');
  assert.equal(await evaluate("document.querySelector('.quick-changes').open"), false);
  assert.equal(await evaluate("document.querySelector('.scenario-share-card').compareDocumentPosition(document.getElementById('scenario-results')) & Node.DOCUMENT_POSITION_PRECEDING"), NodePositionPreceding);

  for (const [width, height] of [[390, 844], [320, 740]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    for (const [fragment, prefix, field, value] of [['lp-lab', 'scenario', 'scenario-future', '4500'], ['range-lab', 'cl', 'cl-future', '2400']]) {
      await navigate(base + 'liquidity.html#' + fragment);
      await evaluate(`document.getElementById('${prefix === 'cl' ? 'cl-setup-details' : 'scenario-controls'}').open=true`);
      // Align the input below its scroll margin so the summary is in its sticky state.
      await evaluate(`document.getElementById('${field}').focus();document.getElementById('${field}').scrollIntoView({block:'start'})`);
      await fill(field, value); await settle(evaluate);
      const bounds = await evaluate(`(() => {
        const feedback=document.getElementById('${prefix}-quick-result').getBoundingClientRect();
        const input=document.getElementById('${field}').getBoundingClientRect();
        return {feedbackTop:feedback.top,feedbackBottom:feedback.bottom,inputTop:input.top,inputBottom:input.bottom,height:innerHeight,headerBottom:document.querySelector('.topbar').getBoundingClientRect().bottom};
      })()`);
      assert.ok(bounds.feedbackTop >= bounds.headerBottom + 6 && bounds.feedbackBottom <= 220, 'Mobile navigation and feedback leave room for the working inputs: ' + JSON.stringify({width,prefix,...bounds}));
      assert.ok(bounds.inputTop >= bounds.feedbackBottom + 5 && bounds.inputBottom <= bounds.height, 'The summary must not cover the focused price field.');
      assert.ok((await text(prefix + '-quick-values')).includes(await text(prefix === 'cl' ? 'cl-value' : 'scenario-lp-value')), 'Compact and full outcomes agree after an edit.');
      await fill(prefix + '-investment', '');
      assert.match(await text(prefix + '-investment-error'), /Enter the investment/);
      assert.equal(await text(prefix + '-quick-gap'), 'Check the inputs');
      assert.equal(await evaluate(`document.getElementById('${prefix}-results').hidden`), true);
      // With a highlighted field the summary's button leads back to it, as the loan lab's does.
      assert.deepEqual(await evaluate(`(() => { const b = document.getElementById('${prefix}-show-results'); return [b.textContent.trim(), b.disabled]; })()`), ['Check inputs ↑', false]);
      await evaluate(`document.getElementById('${prefix}-invalid').scrollIntoView({ block: 'center', behavior: 'instant' })`);
      await click(prefix + '-show-results'); await settle(evaluate);
      const back = await evaluate(`(() => { const f = document.getElementById('${prefix}-investment').getBoundingClientRect(), box = document.getElementById('${prefix}-show-results').getBoundingClientRect(); return { focus: document.activeElement.id, top: f.top, bottom: f.bottom, boxBottom: box.bottom, height: innerHeight }; })()`);
      assert.equal(back.focus, prefix + '-investment');
      assert.ok(back.top >= back.boxBottom && back.bottom <= back.height, 'The highlighted field is in view below the summary: ' + JSON.stringify({ width, prefix, ...back }));
      await fill(prefix + '-investment', '5000');
      assert.equal(await evaluate(`document.getElementById('${prefix}-investment-error').hidden`), true);
      assert.equal(await text(prefix + '-show-results'), 'Full results ↓');
      await click(prefix + '-show-results'); await settle(evaluate);
      assert.equal(await evaluate('document.activeElement.id'), prefix + '-results');
      const resultsTop = await evaluate(`document.getElementById('${prefix}-results').getBoundingClientRect().top`);
      const tabsBottom = await evaluate("document.querySelector('.topbar').getBoundingClientRect().bottom");
      assert.ok(resultsTop >= tabsBottom + 10, 'The full-result handoff clears sticky navigation.');
      if (prefix === 'cl') await evaluate("document.getElementById('cl-comparison-card').open=true");
      const body = prefix === 'cl' ? 'cl-comparisons' : 'scenario-comparisons';
      assert.ok(await evaluate(`[...document.querySelectorAll('#${body} tr')].every(row=>row.scrollWidth<=row.clientWidth && [...row.querySelectorAll('td')].every(cell=>getComputedStyle(cell).display!=='none'))`), 'Every comparison value is visible without sideways scrolling.');
      await evaluate(`document.querySelector('#${body} button').focus()`);
      await call('Input.dispatchKeyEvent', { type:'keyDown', key:'Enter', code:'Enter', windowsVirtualKeyCode:13, text:'\r' });
      await call('Input.dispatchKeyEvent', { type:'keyUp', key:'Enter', code:'Enter', windowsVirtualKeyCode:13 });
      assert.ok(await evaluate(`document.activeElement.matches('#${body} .selected-scenario button')`));
      assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false);
    }
    await navigate(base + 'about.html'); await navigate(base + 'liquidity.html#experiment'); await click('scenario-setup-summary'); await settle(evaluate);
    // phone-start-checks.js asks for the first input on the first screen of an iPhone 17. A smaller phone fits the row and the input on one screen.
    assert.ok(await evaluate("document.getElementById('scenario-investment').getBoundingClientRect().bottom - document.getElementById('scenario-setup-summary').getBoundingClientRect().top <= innerHeight - document.querySelector('.topbar').getBoundingClientRect().bottom"), 'The setup row and the first input fit on one screen.');
  }
  await navigate(base + 'liquidity.html#historical-case');
  assert.equal(await evaluate("document.getElementById('nav-inspect').getAttribute('aria-current')"), 'page');
  assert.equal(await text('workspace-eyebrow'), 'UNISWAP V3 · CHECKED AT CAPTURE');
  const progress = await evaluate("localStorage.getItem('degenerator-learning-liquidity-v1')");
  await evaluate("localStorage.removeItem('degenerator-learning-liquidity-v1')");
  await navigate(base + 'learn.html#lesson=swap-impact');
  assert.equal(await text('learn-resume'), 'Start lesson 1 ↓');
  await evaluate("document.querySelector('input[name=learn-prediction][value=less]').click()");
  await click('learn-reveal');
  assert.equal(await evaluate("document.getElementById('learn-takeaway')"),null,'No takeaway line repeats the finding and explanation.');
  assert.ok(await evaluate("['learn-prediction-feedback','foundation-why','learn-pitfall'].every(id=>{const element=document.getElementById(id);return element.checkVisibility()&&element.textContent.trim().length>20})"),'The observed result still has a visible finding, explanation and relevant pitfall.');
  assert.ok(await evaluate("(()=>{const finding=document.getElementById('learn-prediction-feedback').getBoundingClientRect(),explanation=document.getElementById('foundation-why').getBoundingClientRect(),pitfall=document.getElementById('learn-pitfall').getBoundingClientRect(),assessment=document.getElementById('learn-assessment').getBoundingClientRect();return finding.bottom<=explanation.top+1&&explanation.bottom<=pitfall.top+1&&pitfall.bottom<=assessment.top+1})()"),'Interpretation follows the finding and precedes the understanding checks.');
  await navigate(base + 'learn.html#lesson=swap-impact');
  assert.match(await text('learn-resume'), /^Continue:/);
  await evaluate(progress === null ? "localStorage.removeItem('degenerator-learning-liquidity-v1')" : 'localStorage.setItem("degenerator-learning-liquidity-v1",' + JSON.stringify(progress) + ')');
  console.log('PASS: contextual tools, beginner entry, mobile live feedback, inline errors, result handoff and comparison cards');
}

// DOM position bit flags are read in the browser; keep the expected value explicit here.
const NodePositionPreceding = 2;
