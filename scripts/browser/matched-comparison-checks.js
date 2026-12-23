import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fontWidth } from './font-width.js';

const wait = (evaluate, expression) => evaluate(`new Promise((resolve,reject)=>{const deadline=Date.now()+10000;const check=()=>{if(${expression})resolve();else if(Date.now()>deadline)reject(new Error(document.getElementById('comparison-status')?.textContent||'Comparison did not load'));else setTimeout(check,20)};check()})`);
const ready = evaluate => wait(evaluate, "!document.getElementById('fee-comparison').hidden&&!document.getElementById('comparison-result').hidden");

// The slider, both positions' results and, on a computer, the chart fit on one screen and hold still on every day.
async function checkSharedScreen({ evaluate, navigate, call, base }) {
  // A wider font needs a phone as much larger to show the same words.
  const wider = await fontWidth(evaluate);
  for (const [plainWidth, plainHeight] of [[320, 640], [375, 667], [390, 700], [402, 730], [768, 1024], [901, 800], [1024, 768], [1440, 790]]) {
    const computer = plainWidth > 900, [width, height] = computer ? [plainWidth, plainHeight] : [Math.min(900, Math.ceil(plainWidth * wider)), Math.ceil(plainHeight * wider)];
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
    await navigate(base + 'liquidity.html#fee-comparison'); await ready(evaluate);
    const seen = await evaluate(`(() => {
      const $ = id => document.getElementById(id), box = element => element.getBoundingClientRect(), slider = $('comparison-day'), chart = document.querySelector('.matched-figure');
      const table = document.querySelector('.matched-summary'), figures = [...table.querySelectorAll('td > *')], places = new Set(), days = [];
      let reach = 0, broken = 0;
      for (let day = 0; day <= 7; day++) {
        slider.value = day; slider.dispatchEvent(new Event('input', { bubbles: true }));
        places.add([slider, table].map(element => Math.round(box(element).top)).join());
        for (const figure of figures) {
          const range = document.createRange(); range.selectNodeContents(figure); const text = box(range);
          reach = Math.max(reach, text.bottom - box(slider).top);
          if (range.getClientRects().length !== 1 || text.right > box(figure.closest('td')).right + 1) broken++;
        }
        days.push(figures.map(figure => figure.textContent));
      }
      return { places: places.size, reach, broken, figures: figures.length, days, room: innerHeight - box(document.querySelector('.topbar')).bottom,
        beside: box(chart).left >= box(table).right, chart: box(chart).bottom - box(slider).top, order: box($('comparison-days')).top >= box(table).bottom && (box(chart).left >= box(table).right || box(chart).top >= box($('comparison-days')).bottom),
        wide: document.documentElement.scrollWidth > innerWidth };
    })()`);
    const at = width + 'x' + height + ': ';
    assert.equal(seen.places, 1, at + 'the slider or the table moved between days');
    assert.equal(seen.figures, 12, at + 'both positions show three results, each as a share and in dollars');
    assert.equal(seen.broken, 0, at + 'results that break or leave their column');
    assert.ok(seen.reach <= seen.room, at + 'from the slider to the last result takes ' + seen.reach + 'px of ' + seen.room);
    assert.equal(seen.beside, computer, at + 'the chart stands beside the table on a computer only');
    if (computer) assert.ok(seen.chart <= seen.room, at + 'the chart ends ' + seen.chart + 'px below the slider, of ' + seen.room);
    assert.ok(seen.order, at + 'the day buttons follow the table'); assert.equal(seen.wide, false, at + 'too wide');
    // What the slider is for: the narrower position is ahead of holding on day 4 and behind it on day 5.
    assert.deepEqual([seen.days[4][4], seen.days[5][4], seen.days[4][6], seen.days[5][6]], ['+0.036%', '−0.020%', '+0.166%', '+0.141%'], at + 'versus holding');
  }
}

export async function checkMatchedComparison({ evaluate, click, fill, text, navigate, base, call, nextEvent, downloadFile }) {
  await navigate(base + 'liquidity.html#fee-comparison'); await ready(evaluate);
  assert.equal(await evaluate("document.getElementById('historical-case').hidden"), true);
  assert.equal(await evaluate("document.querySelectorAll('.matched-card').length"), 2);
  assert.match(await text('comparison-current'), /Day 7/);
  assert.equal(await evaluate("document.getElementById('nav-inspect').getAttribute('aria-current')"), 'page');
  const saved = await evaluate("['degenerator-learning-v1','teren-loop-learning-v1','teren-lending-learning-v1'].map(key=>localStorage.getItem(key))");
  await fill('comparison-day', '0');
  assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('.matched-summary td strong'),item=>item.textContent)"), Array(6).fill('0.000%'));
  // The line that said the record was opening gives way to when it was captured.
  assert.equal(await text('comparison-status'), ''); assert.match(await text('comparison-captured'), /^12–19 October 2026 · eight daily checkpoints · checked at capture on /);
  await evaluate("document.querySelector('#comparison-days button[data-day=\"4\"]').focus()");
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.match(await text('comparison-current'), /Day 4/);
  const download = await downloadFile('comparison-export');
  const expected = JSON.parse(await readFile(new URL('../../public/examples/uniswap-v3-matched-week.json', import.meta.url), 'utf8'));
  assert.deepEqual(JSON.parse(await readFile(download, 'utf8')), expected);
  await evaluate("document.querySelector('[data-apply-comparison=narrower]').click()");
  assert.match(await text('cl-origin'), new RegExp(expected.records[0].record.id.replace('position-', '') + '.*' + expected.records[0].record.dailyBlocks[4]));
  assert.equal(await evaluate("document.getElementById('cl-fees').value"), '0');
  assert.equal(await evaluate("document.getElementById('cl-start').value===document.getElementById('cl-future').value"), true);
  await evaluate("location.hash='#fee-comparison'"); await ready(evaluate);
  assert.match(await text('comparison-current'), /Day 4/);
  assert.deepEqual(await evaluate("['degenerator-learning-v1','teren-loop-learning-v1','teren-lending-learning-v1'].map(key=>localStorage.getItem(key))"), saved);
  await evaluate("document.querySelector('#fee-comparison a[href=\"#historical-case=one-week\"]').click()");
  await wait(evaluate, "!document.getElementById('period-result').hidden&&document.getElementById('period-title').textContent.includes('1375090')");
  assert.equal(await evaluate("document.getElementById('fee-comparison').hidden&&!document.getElementById('historical-case').hidden"), true);

  await navigate(base + 'liquidity.html#experiment');
  await evaluate("{const original=window.fetch;let failed=false;window.fetch=async(url,options)=>{const response=await original(url,options);if(!failed&&String(url).endsWith('/uniswap-v3-matched-week.json')){failed=true;const body=await response.json();body.records.pop();return new Response(JSON.stringify(body));}return response;};}");
  await evaluate("location.hash='#fee-comparison'"); await wait(evaluate, "!document.getElementById('comparison-retry').hidden");
  assert.equal(await evaluate("document.getElementById('comparison-result').hidden&&document.getElementById('comparison-export').disabled"), true);
  assert.notEqual(await text('comparison-status'), '');
  await click('comparison-retry'); await ready(evaluate);
  console.log('PASS: matched week, keyboard day selection, complete evidence export, isolated handoff, restoration and invalid evidence recovery');

  for (const width of [390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
    await navigate(base + 'liquidity.html#fee-comparison'); await ready(evaluate);
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
    assert.ok(await evaluate("Array.from(document.querySelectorAll('#comparison-days button')).every(button=>{const r=button.getBoundingClientRect();return r.height>=44&&r.width>=44})"));
    await evaluate("document.querySelector('.matched-active-days button[data-day=\"3\"]').click();document.querySelectorAll('.matched-card summary').forEach(item=>item.click())");
    assert.match(await text('comparison-current'), /Day 3/);
    assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true);
    await click('nav-experiment'); await wait(evaluate, "location.hash==='#experiment'&&scrollY<=1");
    await click('nav-inspect'); await wait(evaluate, "location.hash==='#inspect'&&scrollY<=1");
  }
  console.log('PASS: matched comparison at 390px/320px, controls, ledgers without overflow and primary navigation');
  await checkSharedScreen({ evaluate, navigate, call, base });
  await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  console.log('PASS: the recorded week keeps its slider and all six results on one screen, still and unbroken on every day');
}
