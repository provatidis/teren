import assert from 'node:assert/strict';

export async function checkFeeContext({ evaluate, click, fill, text, navigate, base, call, nextEvent }) {
  const open = prefix => evaluate(`document.querySelector('#${prefix}-fee-context > summary').click()`);
  const records = prefix => evaluate(`document.querySelector('#${prefix}-fee-context .fee-context-records > summary').click()`);
  const window = (prefix, days) => prefix !== 'comparison' ? fill(prefix + '-fee-days', String(days)) : evaluate(`{const select=document.getElementById('${prefix}-fee-window');select.value='${days}';select.dispatchEvent(new Event('change',{bubbles:true}));}`);
  const wait = condition => evaluate(`new Promise((resolve,reject)=>{const until=Date.now()+10000;const check=()=>{if(${condition})resolve();else if(Date.now()>until)reject(new Error('Fee context did not settle'));else setTimeout(check,20)};check()})`);
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate(base + 'liquidity.html#lp-lab');
  await click('scenario-reset'); await fill('scenario-future', '4000'); await fill('scenario-fees', '100');
  await evaluate("{const original=window.fetch;window.feeRecordRequests=0;window.failFeeRecord=true;window.fetch=(url,options)=>{if(String(url).includes('/examples/uniswap-v3-position-')){window.feeRecordRequests++;if(window.failFeeRecord)return Promise.resolve({ok:false});}return original(url,options)};}");
  const hash = await evaluate('location.hash');
  await open('scenario'); await window('scenario', 7);
  assert.match(await text('scenario-fee-target'), /\$428.93 in total/);
  assert.match(await text('scenario-fee-assumption'), /Gap still to cover: \$328.93/);
  assert.match(await text('scenario-fee-daily'), /\$61.28 per day/);
  assert.equal(await evaluate('window.feeRecordRequests'), 0, 'No record fetch until the separate disclosure opens.');
  assert.equal(await evaluate('location.hash'), hash);
  assert.equal(await evaluate("document.getElementById('scenario-fees').value"), '100');
  await records('scenario');
  await wait("!document.querySelector('#scenario-fee-context .fee-context-records button').hidden");
  assert.match(await text('scenario-fee-context'), /hypothetical comparison still works/);
  await fill('scenario-fees', '500');
  assert.match(await text('scenario-fee-assumption'), /They cover the gap\.$/);
  await evaluate("window.failFeeRecord=false;document.querySelector('#scenario-fee-context .fee-context-records button').click()");
  await wait("document.querySelectorAll('#scenario-fee-context .fee-context-record').length===3");
  const body = await text('scenario-fee-context');
  const flows = await evaluate("Array.from(document.querySelectorAll('#scenario-fee-context .fee-record-flow')).map(flow=>Array.from(flow.children).map(step=>({label:step.querySelector('dt').textContent,value:step.querySelector('dd').textContent,detail:step.querySelector('.fee-record-detail').textContent})))");
  assert.deepEqual(flows[0].map(step=>step.label), ['Starting capital', 'Recorded time', 'New fees earned']);
  assert.deepEqual(flows[0].map(step=>step.value), ['$47,793.97', '1h 23m 12s', '$2.36']);
  assert.deepEqual(flows[1].map(step=>step.value), ['$5,022.44', '33h 27m 48s', '$0.45']);
  assert.deepEqual(flows[2].map(step=>step.value), ['$140.75', '7d', '$0.00']);
  assert.equal(flows[2][1].detail, '0.0% in range');
  assert.equal(flows[0][2].detail, '0.0049% of starting capital');
  assert.equal(flows[1][1].detail, '41.7% in range');
  assert.match(body, /not typical returns/);
  // Each record says how it ended, and the hurdle above is said to be this example's own.
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#scenario-fee-context .fee-record-outcome'), line => line.textContent)"),
    ['After fees, $2.27 ahead of holding, before costs.', 'After fees, $0.17 ahead of holding, before costs.', 'No fees, and level with holding. It held only ETH all week.']);
  assert.match(body, /Each recorded position had its own gap to cover\. The 8\.58% above belongs to this example\./);
  assert.match(body, /Over the same week, fees covered the gap for one position and fell short for the other\. Both lost value in dollars\./);
  assert.equal(await evaluate("document.querySelector('#scenario-fee-context .fee-context-method p').checkVisibility()"), false);
  await evaluate("document.querySelector('#scenario-fee-context .fee-context-record .fee-context-method > summary').click()");
  assert.equal(await evaluate("document.querySelector('#scenario-fee-context .fee-context-method p').checkVisibility()"), true);
  assert.match(body, /2026-10-11.*2026-10-12/s);
  const target = await text('scenario-fee-target');
  await click('scenario-share');
  const share = await evaluate("document.getElementById('scenario-share-url').value");
  await window('scenario', 90); await click('scenario-share');
  assert.equal(await text('scenario-fee-target'), target);
  assert.equal(await evaluate("document.querySelector('#scenario-fee-context .fee-record-flow dd').textContent"), '$47,793.97');
  assert.match(await text('scenario-fee-context'), /More time lowers the daily hurdle/);
  assert.notEqual(await evaluate("document.getElementById('scenario-share-url').value"), share);
  assert.match(await evaluate("document.getElementById('scenario-share-url').value"), /days=90/);
  console.log('PASS: fee hurdle, assumed gap, saved lab duration, lazy records, recoverable fetch failure and exact recorded context');

  await click('lab-range-tab'); await click('cl-reset'); await open('cl');
  await window('cl', 1);
  assert.match(await text('cl-fee-daily'), /Over 1 day,/);
  await records('cl');
  await wait("document.querySelectorAll('#cl-fee-context .fee-context-record').length===3");
  // The hurdle quoted with the records follows the setup.
  await fill('cl-future', '2400');
  const needed = /^[\d.]+%/.exec(await evaluate("document.querySelector('#cl-fee-context .fee-context-headline').textContent"))[0];
  assert.ok((await text('cl-fee-context')).includes('The ' + needed + ' above belongs to this example.'), needed);
  // Match holding in either fee mode: the panel and the verdict say the same.
  await click('cl-reset');
  await evaluate("(select => { select.value = 'apr'; select.dispatchEvent(new Event('change', { bubbles: true })); })(document.getElementById('cl-fee-mode'))");
  for (const price of ['2100', '1800', '1500', '2400']) {
    await fill('cl-future', price);
    assert.equal(await text('cl-match-fees'), 'Match holding');
    await click('cl-match-fees');
    assert.match(await text('cl-verdict'), /differ by less than half a cent/, price);
    assert.match(await text('cl-fee-assumption'), /They cover the gap\.$/, price);
  }
  // A gap under half a cent is small, not zero, in both labs. Lines about a daily hurdle go with it.
  const shows = prefix => evaluate(`[document.querySelector('#${prefix}-fee-context .fee-context-headline').textContent, document.getElementById('${prefix}-fee-daily').checkVisibility(), /More time lowers/.test(document.querySelector('#${prefix}-fee-context .fee-context-takeaway').innerText), /Actual fees still depend/.test(document.querySelector('#${prefix}-fee-context .fee-context-takeaway').innerText)]`);
  await click('cl-reset');
  await fill('cl-future', '2001');
  assert.deepEqual(await shows('cl'), ['Less than $0.01 needed', false, false, true]);
  assert.equal(await text('cl-fee-target'), 'Less than $0.01 in fees would match holding. The two are already within half a cent.');
  await fill('cl-fees', '50');
  assert.equal(await text('cl-fee-target'), 'Less than $0.01 in fees would match holding.');
  assert.match(await text('cl-fee-assumption'), /^Assumed fees: \$50\.00\. They cover the gap\.$/);
  await fill('cl-fees', '0'); await fill('cl-future', '2000');
  assert.deepEqual(await shows('cl'), ['0.00% of starting capital needed', false, false, true]);
  assert.equal(await text('cl-fee-assumption'), 'Assumed fees: $0.00.', 'The line above already says no fees are needed.');
  await fill('cl-future', '2100');
  assert.deepEqual((await shows('cl')).slice(1), [true, true, true]);
  await click('cl-reset');
  assert.equal(await evaluate("Array.from(document.querySelectorAll('[id]')).map(x=>x.id).length===new Set(Array.from(document.querySelectorAll('[id]')).map(x=>x.id)).size"), true);
  {
    await navigate(base + 'learn.html#lesson=fee-break-even');
    await click('learn-reveal');
    const before = await evaluate("localStorage.getItem('degenerator-learning-liquidity-v1')");
    // Lesson 5's fee context sits in its panel; the verdict is what must not change.
    const verdict = await text('learn-prediction-feedback');
    await open('comparison'); await window('comparison', 1); await records('comparison');
    await wait("document.querySelectorAll('#comparison-fee-context .fee-context-record').length===3");
    assert.equal(await text('learn-prediction-feedback'), verdict);
    assert.equal(await evaluate("localStorage.getItem('degenerator-learning-liquidity-v1')"), before);
    assert.equal(await evaluate("new URL(document.querySelector('#comparison-fee-context .fee-context-record a').href).pathname"), new URL(base + 'liquidity.html').pathname);
    assert.match(await evaluate("document.querySelector('#comparison-fee-context .fee-context-record a').hash"), /^#historical-case$/);
  }
  const loaded = nextEvent('Page.loadEventFired');
  await evaluate("document.querySelector('#comparison-fee-context .fee-context-record a').click()");
  await loaded;
  await wait("document.getElementById('period-result')&&!document.getElementById('period-result').hidden");
  assert.equal(await text('period-fees'), '$2.36');
  console.log('PASS: range and fee lessons share context without mutating questions or progress; lesson evidence links open Inspect');

  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 740, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'learn.html#lesson=fee-break-even');
    if (!await evaluate("document.getElementById('comparison-fee-context').checkVisibility()")) await click('learn-reveal');
    await open('comparison'); await records('comparison');
    await wait("document.querySelectorAll('#comparison-fee-context .fee-context-record').length===3");
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
    assert.equal(await evaluate("(()=>{const steps=document.querySelector('#comparison-fee-context .fee-record-flow').children;return steps[1].getBoundingClientRect().top>=steps[0].getBoundingClientRect().bottom})()"), true);
    assert.equal(await evaluate("document.getElementById('comparison-fee-window').labels.length"), 1);
    await evaluate("document.getElementById('comparison-fee-window').focus()");
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 });
    assert.equal(await evaluate("document.getElementById('comparison-fee-window').value"), '1');
    assert.match(await text('comparison-fee-daily'), /Over 1 day,/);
    assert.equal(await evaluate("document.getElementById('comparison-fee-window').getBoundingClientRect().height>=44"), true);
  }
  console.log('PASS: fee context at 390px and 320px, labeled native keyboard selection, 44px control and no page overflow');
}
