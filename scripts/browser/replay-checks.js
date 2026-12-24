import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fontWidth } from './font-width.js';

const wait = (evaluate, condition) => evaluate('new Promise((resolve,reject)=>{const end=Date.now()+10000;const check=()=>{if(' + condition + ')resolve();else if(Date.now()>end)reject(new Error("Replay check timed out"));else setTimeout(check,20)};check()})');
const ready = (evaluate, id) => wait(evaluate, "document.getElementById('historical-case').getAttribute('aria-busy')==='false' && !document.getElementById('period-result').hidden && document.getElementById('period-title').textContent.includes(" + JSON.stringify(id) + ')');
const choose = (evaluate, id) => evaluate("(()=>{const select=document.getElementById('period-case');select.value=" + JSON.stringify(id) + ";select.dispatchEvent(new Event('change',{bubbles:true}))})()");

// The slider, every result it changes and, on a computer, the chart fit on one screen and hold still at every checkpoint.
async function checkSharedScreen({ evaluate, navigate, call, base }) {
  // A wider font needs a phone as much larger to show the same words.
  const wider = await fontWidth(evaluate);
  for (const [plainWidth, plainHeight] of [[320, 640], [375, 667], [390, 700], [402, 730], [768, 1024], [901, 800], [1440, 790]]) {
    const computer = plainWidth > 900, [width, height] = computer ? [plainWidth, plainHeight] : [Math.min(900, Math.ceil(plainWidth * wider)), Math.ceil(plainHeight * wider)];
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
    for (const [name, id] of [['in-range', '1382030'], ['range-return', '1375047'], ['one-week', '1375090']]) {
      await navigate(base + 'liquidity.html#historical-case' + (name === 'in-range' ? '' : '=' + name)); await ready(evaluate, id);
      const seen = await evaluate(`(() => {
        const $ = id => document.getElementById(id), box = element => element.getBoundingClientRect(), slider = $('period-checkpoint'), chart = document.querySelector('.period-figure');
        const results = document.querySelector('.period-results'), figures = [...results.querySelectorAll('strong')], places = new Set(), steps = [];
        let broken = 0;
        for (let step = 0; step <= Number(slider.max); step++) {
          slider.value = step; slider.dispatchEvent(new Event('input', { bubbles: true }));
          places.add([slider, results, $('period-time-detail'), $('period-chart'), $('period-milestones')].map(element => Math.round(box(element).top)).join());
          for (const figure of figures) {
            const range = document.createRange(); range.selectNodeContents(figure);
            // “Starting checkpoint” may take two lines; an amount may not.
            if (box(range).right > box(figure.parentElement).right + 1 || range.getClientRects().length > (step ? 1 : 2)) broken++;
          }
          steps.push(figures.map(figure => figure.textContent));
        }
        const top = box(slider).top;
        return { places: places.size, broken, steps, reach: box($('period-time-detail')).bottom - top, chart: box($('period-chart')).bottom - top, room: innerHeight - box(document.querySelector('.topbar')).bottom,
          beside: box(chart).left >= box(results).right, order: box($('period-milestones')).top >= Math.max(box(results).bottom, box(chart).bottom), wide: document.documentElement.scrollWidth > innerWidth };
      })()`);
      const at = width + 'x' + height + ' ' + name + ': ';
      assert.equal(seen.places, 1, at + 'the slider, the results, the chart or the buttons moved between checkpoints');
      assert.equal(seen.broken, 0, at + 'results that break or leave their column');
      assert.ok(seen.reach <= seen.room, at + 'from the slider to the last result takes ' + seen.reach + 'px of ' + seen.room);
      assert.equal(seen.beside, computer, at + 'the chart stands beside the results on a computer only');
      if (computer) assert.ok(seen.chart <= seen.room, at + 'the chart ends ' + seen.chart + 'px below the slider, of ' + seen.room);
      assert.ok(seen.order, at + 'the checkpoint buttons follow the results and the chart'); assert.equal(seen.wide, false, at + 'too wide');
      // What the slider is for: above the range fees stop, time in range falls and the position drops behind holding.
      if (name === 'range-return') assert.deepEqual([2, 5, 7].map(step => seen.steps[step].slice(2, 5)), [['$0.23', '+$0.05', '98.7%'], ['$0.23', '−$0.76', '39.5%'], ['$0.23', '+$0.12', '28.2%']], at + 'fees, holding and time in range');
    }
  }
}

export async function checkReplay({ evaluate, click, fill, text, navigate, base, downloadFile, call }) {
  await navigate(base + 'liquidity.html#historical-case=range-return'); await ready(evaluate, '1375047');
  const keys = ['defi-sandbox-v1','degenerator-learning-liquidity-v1','degenerator-experiments-v1','degenerator-pool-snapshot-v1','degenerator-v3-position-snapshot-v1'];
  const stored = await evaluate(JSON.stringify(keys) + '.map(key=>localStorage.getItem(key))');
  assert.equal(await text('period-fees'), '$0.45'); assert.equal(await text('period-range-time'), '41.7%');
  assert.equal(await text('period-outside-time'), '19h 30m 12s'); assert.equal(await text('period-gap'), '+$0.17');
  // The status above the slider speaks only while a case loads or fails. The dates stand with the record's other facts.
  assert.deepEqual([await text('period-status'), await text('period-recorded')], ['', '29 – 30 Sept 2026 · 17 checkpoints · checked at capture on 2026-10-12']);
  await fill('period-checkpoint', '3'); assert.equal(await text('period-interval-fees'), '$0.00');
  assert.match(await text('period-interval-explanation'), /no active seconds.*no tokens/);
  assert.match(await text('period-checkpoint-state'), /all USDC/);
  await evaluate("document.querySelector('#period-milestones button[data-index=\"8\"]').click()");
  assert.match(await text('period-interval-explanation'), /Both sampled endpoints are outside.*45m 24s/);
  assert.equal(await text('period-interval-fees'), '$0.02');
  await evaluate("document.getElementById('period-checkpoint').focus()");
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight' });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight' });
  assert.match(await text('period-current'), /Checkpoint 10 of 17/); assert.equal(await text('period-interval-fees'), '$0.00');
  await evaluate("document.querySelector('#period-milestones button[data-index=\"11\"]').click()");
  assert.match(await text('period-checkpoint-state'), /In range/); assert.ok(await evaluate("Number(document.getElementById('period-checkpoint').value)===11"));
  await fill('period-checkpoint', '0'); assert.equal(await text('period-lp'), await text('period-hold'));
  assert.equal(await text('period-fees'), '$0.00'); assert.equal(await evaluate("document.getElementById('period-interval-metrics').hidden"), true);
  await fill('period-checkpoint', '8');
  const exported = JSON.parse(await readFile(await downloadFile('period-export'), 'utf8'));
  assert.equal(exported.points.length, 17); assert.deepEqual(exported.validation.earnedRaw, ['274940','65624095827826']);
  await click('period-apply'); assert.match(await text('cl-origin'), /1375047.*26085000/);
  assert.equal(await evaluate("document.getElementById('cl-fees').value"), '0');
  await evaluate("document.querySelector('.tool-menu:not([hidden]) a[href=\"#historical-case\"]').click()"); await ready(evaluate, '1382030');
  assert.equal(await text('period-fees'), '$2.36');
  await choose(evaluate, 'range-return'); await ready(evaluate, '1375047');
  assert.match(await text('period-current'), /Checkpoint 9 of 17/, 'Each case keeps its selected checkpoint in the current document.');
  assert.deepEqual(await evaluate(JSON.stringify(keys) + '.map(key=>localStorage.getItem(key))'), stored);

  // A delayed response for the previous choice must not replace the latest case.
  await navigate(base + 'liquidity.html#historical-case'); await ready(evaluate, '1382030');
  await evaluate("(()=>{const original=window.fetch;window.restoreReplayFetch=()=>window.fetch=original;window.fetch=(url,options)=>String(url).endsWith('/uniswap-v3-position-range-return.json')?new Promise(resolve=>{window.releaseReplay=async()=>{const response=await original(url,options);await response.clone().text();resolve(response)}}):original(url,options)})()");
  await choose(evaluate, 'range-return'); await wait(evaluate, "typeof window.releaseReplay==='function'");
  await choose(evaluate, 'in-range'); await ready(evaluate, '1382030');
  await evaluate("window.releaseReplay()"); await evaluate("window.restoreReplayFetch()");
  await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  assert.equal(await evaluate("document.getElementById('period-case').value"), 'in-range');
  assert.match(await text('period-title'), /1382030/); assert.equal(await text('period-fees'), '$2.36');

  // Failed data loads hide old results, disable handoffs and allow an actual retry.
  await navigate(base + 'liquidity.html');
  await evaluate("(()=>{const original=window.fetch;let failed=false;window.restoreReplayFetch=()=>window.fetch=original;window.fetch=(url,options)=>{if(!failed&&String(url).endsWith('/uniswap-v3-position-range-return.json')){failed=true;return Promise.resolve({ok:false,status:503})}return original(url,options)}})()");
  await evaluate("document.querySelector('.tool-menu:not([hidden]) a[href=\"#historical-case\"]').click()"); await ready(evaluate, '1382030');
  await choose(evaluate, 'range-return'); await wait(evaluate, "!document.getElementById('period-retry').hidden");
  assert.equal(await evaluate("document.getElementById('period-result').hidden && document.getElementById('period-export').disabled && document.getElementById('period-apply').disabled"), true);
  await click('period-retry'); await ready(evaluate, '1375047'); await evaluate('window.restoreReplayFetch()');
  await navigate(base + 'liquidity.html#historical-case=unsupported'); await ready(evaluate, '1382030');
  assert.equal(await text('period-status'), 'That case is unavailable. Showing the baseline.');
  assert.ok(await evaluate("document.getElementById('period-status').getBoundingClientRect().bottom <= document.getElementById('period-checkpoint').getBoundingClientRect().top"), 'The notice stands above the case it explains.');
  await checkSharedScreen({ evaluate, navigate, call, base });
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  console.log('PASS: the recorded cases keep their slider and all six results on one screen, still and unbroken at every checkpoint');
  await navigate(base + 'liquidity.html');
  console.log('PASS: verified crossing case, interval fees, hidden active time, keyboard checkpoints, exact export, principal-only handoff, state isolation, case races and retry');
}

export async function checkMobileReplay({ evaluate, click, fill, text, navigate, base, call }) {
  for (const [width,height] of [[390,844],[320,740]]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'liquidity.html#historical-case=range-return'); await ready(evaluate, '1375047');
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
    const geometry = await evaluate("({header:document.querySelector('.topbar').getBoundingClientRect().bottom,top:document.getElementById('historical-case').getBoundingClientRect().top})");
    assert.ok(geometry.top >= geometry.header + 10);
    await evaluate("document.querySelector('#period-milestones button[data-index=\"8\"]').click()");
    assert.match(await text('period-interval-explanation'), /Both sampled endpoints are outside/);
    await evaluate("document.querySelector('.period-details:not([hidden])>summary').click()");
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
    await fill('period-checkpoint', '0'); assert.equal(await text('period-lp'), await text('period-hold'));
    await click('nav-experiment'); await wait(evaluate, "location.hash==='#experiment'&&scrollY<=1");
  }
  console.log('PASS: 390px/320px historical case, milestone controls, exact evidence, anchor clearance and preserved primary navigation');
}
