import assert from 'node:assert/strict';
import { managementAnswerEvidence } from '../../public/learning/choosing-ranges.js';

// The range-choice and recorded-case lessons hand the reader to the labs too.
// A replay link opens at the check its lesson is about, with that check's
// tokens in view. Two lessons carry a question: it shows beside the control it
// names, and the page lands there.
export async function checkLaterLessonHandoffs({ evaluate, click, fill, text, navigate, reload, base, call }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const frames = () => evaluate('new Promise(resolve => { let left = 8; const step = () => --left ? requestAnimationFrame(step) : resolve(); requestAnimationFrame(step); })');
  const replayReady = () => evaluate("new Promise((resolve,reject)=>{const end=Date.now()+8000;const check=()=>{const panel=document.getElementById('historical-case');if(panel.getAttribute('aria-busy')==='false'&&!document.getElementById('period-result').hidden)resolve();else if(Date.now()>end)reject(new Error('The recorded case did not open'));else setTimeout(check,25)};check()})");
  const prompt = id => evaluate(`(note => note.checkVisibility() ? note.textContent : null)(document.getElementById('${id}'))`);
  const onScreen = id => evaluate(`(() => { const under = document.querySelector('.topbar').getBoundingClientRect().bottom, box = document.getElementById('${id}').getBoundingClientRect(); return box.top >= under - 1 && box.top < innerHeight; })()`);
  // A fresh page each time: the labs read a lesson's marker once as they start, and the replay remembers the last check chosen while its page stays open.
  const open = async address => { await navigate(base + 'about.html'); await navigate(base + address); await frames(); };

  // The replay opens at the check a lesson names, and the number leaves the address once it is read.
  for (const [address, plain, current, holds, gap] of [
    ['liquidity.html#historical-case=range-return&check=1', '#historical-case=range-return', /^Checkpoint 1 of 17 · /, 'Position principal: 4,982.69 USDC + 0.0149 WETH. Its fees are counted separately.', '$0.00'],
    ['liquidity.html#historical-case=range-return&check=8', '#historical-case=range-return', /^Checkpoint 8 of 17 · /, 'Position principal: 5,022.53 USDC + 0 WETH. Its fees are counted separately.', '+$0.12'],
    ['liquidity.html#historical-case&check=1', '#historical-case', /^Checkpoint 1 of 9 · /, 'Position principal: 22,046.66 USDC + 10.2835 WETH. Its fees are counted separately.', '$0.00'],
  ]) {
    await open(address); await replayReady();
    assert.equal(await evaluate('location.hash'), plain, address);
    assert.match(await text('period-current'), current, address);
    assert.deepEqual([await text('period-holds'), await text('period-gap')], [holds, gap], address);
    assert.equal(await evaluate("document.getElementById('period-holds').checkVisibility()"), true);
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  }
  // At the eighth check the panel beside the result shows the step from the seventh: no time inside the range, no fee tokens added.
  await open('liquidity.html#historical-case=range-return&check=8'); await replayReady();
  assert.deepEqual([await text('period-interval-title'), await text('period-interval-range'), await text('period-interval-tokens')], ['Since the previous checkpoint', '0s of 2h 5m 24s', '0 WETH + 0 USDC']);
  assert.equal(await text('period-time-detail'), '14,856 of 52,680 elapsed seconds');
  // The line follows the slider, and the exact amounts stay under "Tokens and verification".
  await evaluate("(slider => { slider.value = '0'; slider.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('period-checkpoint'))");
  assert.equal(await text('period-holds'), 'Position principal: 4,982.69 USDC + 0.0149 WETH. Its fees are counted separately.');
  assert.equal(await evaluate("document.getElementById('period-principal').textContent"), '4982.691068 USDC + 0.014920139441099507 WETH');
  // A plain link, and a check the record does not have, open the last check.
  for (const address of ['liquidity.html#historical-case=range-return', 'liquidity.html#historical-case=range-return&check=99']) {
    await open(address); await replayReady();
    assert.match(await text('period-current'), /^Checkpoint 17 of 17 · /, address);
    assert.equal(await evaluate('location.hash'), '#historical-case=range-return', address);
  }
  // The link to the week comparison keeps its arrow with its last word.
  assert.equal(await evaluate("document.querySelector('#historical-case .period-reading a').textContent"), 'Compare two ranges over the same week →');

  // Compare with holding: the recorded range opens in the range lab with the lesson's question beside the price control.
  const range = 'liquidity.html?from=period-vs-holding#scenario=cl-range-v1&investment=5022.4394854013835&start=2664.0781447317654&future=2664.0781447317654&fees=0&lower=1399.738129812894&upper=2675.811693522979&fullfees=0';
  await open(range);
  assert.equal(await evaluate('location.search'), '');
  assert.equal(await prompt('cl-lesson-prompt'), '✦From Compare with holding: Lower the future ETH price by 10%, to about $2,398. How far behind holding does your position finish?');
  assert.equal(await evaluate("document.getElementById('cl-lesson-prompt').nextElementSibling.id"), 'cl-standing');
  assert.equal(await onScreen('cl-gap'), true, 'The answer to its question stands beside it.');
  assert.equal(await onScreen('cl-lesson-prompt'), true);
  assert.equal(await evaluate("document.activeElement.id"), 'cl-lesson-prompt');
  // The lab's answer is the figure in the lesson's Go deeper, about $48.
  await evaluate("(input => { input.value = '2398'; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); })(document.getElementById('cl-future'))");
  assert.match(await evaluate("document.getElementById('range-lab').innerText"), /Your position finishes \$47\.57 \(0\.95%\) behind holding its starting tokens\./);
  assert.equal(await evaluate("document.getElementById('cl-gap').textContent"), '$47.57 behind holding');
  assert.match(await prompt('cl-lesson-prompt'), /^✦From Compare with holding:/, 'Moving the price is the task, so the note stays.');
  await click('cl-reset');
  assert.equal(await prompt('cl-lesson-prompt'), null);

  // Fee tiers and APR: Follow the fees opens with both ranges earning, the batch settings open and the question above them.
  const fees = 'liquidity.html?from=fee-tiers#width=cl-width-fees-v2&capital=5000&start=2000&price=2000&a=20&b=100&flow=%5Btrue%2C1000000%2C1000000%2C3000%2C6%2C%5B%5D%2C100%5D';
  await open(fees);
  assert.equal(await evaluate('location.search'), '');
  assert.equal(await prompt('fee-flow-lesson-prompt'), '✦From Fee tiers and APR: Keep the trading the same and double the other LPs’ capital. What happens to your share of the fees?In the lesson all the liquidity doubled, so your share halved. Here only the other LPs’ capital doubles, so it falls a little less than half.');
  assert.deepEqual([await evaluate("document.getElementById('fee-flow-assumptions').open"), await evaluate("document.getElementById('fee-flow-lesson-prompt').nextElementSibling.className")], [true, 'fee-flow-settings']);
  assert.equal(await evaluate("document.getElementById('compare-widths').classList.contains('width-show-fees')"), true);
  assert.equal(await onScreen('fee-flow-lesson-prompt'), true);
  assert.equal(await evaluate("document.getElementById('fee-flow-competition').getBoundingClientRect().bottom <= innerHeight"), true, 'The control the prompt names is on the same screen.');
  const shares = async () => (await evaluate("[...document.querySelectorAll('#fee-flow-quotes [aria-live]')].map(share => share.textContent).join('|')")).split('|').map(value => Number(value.replace('% of LP fees', '')));
  const before = await shares();
  assert.ok(before.every(share => share > 0), 'Both ranges earn at the starting price.');
  await evaluate("(input => { input.value = '2000000'; input.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('fee-flow-competition'))");
  const after = await shares();
  for (const index of [0, 1]) assert.ok(after[index] < before[index] && after[index] >= before[index] / 2, 'A little less than half: ' + before[index] + ' to ' + after[index]);
  assert.match(await prompt('fee-flow-lesson-prompt'), /^✦From Fee tiers and APR:/, 'Changing the capital is the task, so the note stays.');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
  await click('width-reset');
  assert.equal(await prompt('fee-flow-lesson-prompt'), null);

  // The lab's own entries, an ordinary shared link and a marker on the wrong lab show no prompt.
  for (const plain of ['liquidity.html#follow-fees', 'liquidity.html#compare-widths', fees.replace('?from=fee-tiers', ''), fees.replace('from=fee-tiers', 'from=period-vs-holding'), range.replace('from=period-vs-holding', 'from=fee-tiers'),
    'liquidity.html?from=fee-tiers#width=cl-width-v1&capital=5000&start=2000&price=2000&a=20&b=100']) {
    await open(plain);
    assert.equal(await evaluate('location.search'), '', plain);
    assert.equal(await evaluate("document.querySelectorAll('.from-lesson:not([hidden])').length"), 0, plain);
  }

  // A link with a setup lands on its lab, also when the page has been read (DOMContentLoaded) but has not finished loading
  // as the lab starts. Three lesson links and every shared setup used to stay at the top of the page then.
  const early = await call('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(document, 'readyState', { get: () => 'interactive' });" });
  try {
    for (const [width, height] of [[390, 844], [1280, 800]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 });
      for (const [link, lab] of [[managementAnswerEvidence('range-width').explore[0].href, 'range-lab'], [managementAnswerEvidence('range-management').explore[0].href, 'range-lab'],
        [range.replace('from=period-vs-holding', 'from=claim-tokens'), 'range-lab'], ['liquidity.html#scenario=cp50-v1&investment=5000&start=2000&future=4000&fees=0', 'lp-lab'], ['liquidity.html#pool-lab', 'pool-lab']]) {
        await open(link);
        // Its own place is where asking for the lab once more leaves the page.
        const place = await evaluate("(() => { const at = scrollY; document.getElementById('" + lab + "').scrollIntoView({ block: 'start', behavior: 'instant' }); return [Math.round(at), Math.round(scrollY)]; })()");
        assert.ok(place[0] > 0 && Math.abs(place[0] - place[1]) <= 2, 'The page lands on its lab at ' + width + 'px: ' + link + ' ' + place.join(' against '));
      }
    }
  } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: early.identifier }); }
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });

  // A reload reopens the example without its prompt. Further edits still belong
  // to that example alone. An ordinary link in the same tab can still be edited.
  const keys = ['teren-liquidity-draft-v1', 'teren-width-comparison-v1', 'teren-experiment-location-v1'];
  const storage = () => evaluate(`${JSON.stringify(keys)}.map(key => [key, localStorage.getItem(key)])`);
  const initial = await storage();
  const visit = link => navigate(base + link, { revisit: true });
  const value = id => evaluate(`document.getElementById('${id}').value`);
  try {
    await visit('liquidity.html#lp-lab');
    await fill('scenario-investment', '12345'); await click('lab-range-tab'); await fill('cl-investment', '7777');
    await visit('liquidity.html#follow-fees'); await fill('width-a', '12'); await click('fee-flow-example');
    assert.equal(await text('fee-flow-ledger-count'), '(2)');
    const own = await storage();
    const full = 'liquidity.html?from=lesson-5#scenario=cp50-v1&investment=5000&start=2000&future=4000&fees=100';
    const narrow = managementAnswerEvidence('range-width').explore[0].href;
    for (const [link, field] of [[fees, 'fee-flow-competition'], [full, 'scenario-future'], [narrow, 'cl-future']]) {
      await visit(link);
      assert.equal(await evaluate('location.search'), '');
      await fill(field, '2460');
      await reload();
      assert.equal(await value(field), '2460', link);
      assert.equal(await evaluate("document.querySelectorAll('.from-lesson:not([hidden])').length"), 0);
      if (link === fees) {
        await evaluate("new Promise(resolve => { addEventListener('hashchange', resolve, {once:true}); location.hash = '#compare-widths'; })");
        await fill('width-a', '17');
        await reload();
        assert.equal(await value('width-a'), '17');
      }
      await fill(field, '2461');
      assert.deepEqual(await storage(), own, link);
    }

    await evaluate("new Promise(resolve => { addEventListener('hashchange', resolve, {once:true}); location.hash = location.hash.replace('future=2461', 'future=2600'); })");
    await fill('cl-future', '2601');
    const changed = await storage();
    assert.match(changed[2][1], /future=2601/);
    await evaluate("new Promise(resolve => { addEventListener('hashchange', resolve, {once:true}); history.back(); })");
    assert.equal(await value('cl-future'), '2461');
    await fill('cl-future', '2500');
    assert.deepEqual(await storage(), changed, 'Back to a lesson leaves the newer personal setup alone.');
  } finally {
    await evaluate(`${JSON.stringify(initial)}.forEach(([key, value]) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value))`);
  }
  console.log('PASS: full-range, range and fee lesson edits stay separate from personal setups through reload and Back');
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  console.log('PASS: a link with a setup lands on its lab at 390 and 1280px while the page is still loading');
  console.log('PASS: recorded lessons open the replay at their check with its tokens in view; two later lessons hand a question to the range lab and to Follow the fees');
}
