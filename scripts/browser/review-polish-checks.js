import { lessonRoute } from '../../public/lib/lesson-pages.js';
import { follow } from './follow.js';
import assert from 'node:assert/strict';

const settle = evaluate => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');

export async function checkReviewPolish({ evaluate, click, fill, text, navigate, reload, base, call }) {
  const routes = [
    ['price-impact', 'learn-lesson-title'],
    ['range-width', 'manage-title'],
    ['where-fees-go', 'applied-title'],
    ['health-factor', 'lend-title'],
    ['loop-price-fall', 'lend-title'],
    ['why-buy-pt-or-yt', 'yl-title'],
  ];
  // A lesson picked from the lesson list.
  const switches = [
    ['supply-and-collateral', 'lend-title', 'lend-course', '#lend-lesson-list a[data-lending-lesson="borrow"]', 'LESSON 2 OF 4'],
    ['borrowing-loop', 'lend-title', 'lend-course', '#lend-lesson-list a[data-lending-lesson="stress"]', 'LESSON 2 OF 3'],
    ['pt-and-yt', 'yl-title', 'yl-course', '#yl-course a[href="why-buy-pt-or-yt"]', 'LESSON 2 OF 4'],
  ];
  // The row that says which lesson this is: beside its title on a wide screen, the one that opens the list on a phone.
  const numberRow = width => width === 1440 ? '.learn-lesson:not([hidden]) .learn-lesson-heading' : '.learn-course > summary';
  const openList = async course => { await evaluate(`document.querySelector('#${course} > summary').click()`); await settle(evaluate); };
  const landing = (id, width) => evaluate(`(()=>{const title=document.getElementById('${id}'),row=document.querySelector('${numberRow(width)}');return {active:document.activeElement.id,row:row.getBoundingClientRect().top,title:title.getBoundingClientRect().top,header:document.querySelector('.topbar').getBoundingClientRect().bottom}})()`);
  // On a wide screen each lab's setup stays in view beside the results it drives.
  await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  for (const [route, layout] of [['lending.html#experiment', '.loan-layout'], ['lending.html#loops', '.loop-layout'], ['liquidity.html#experiment', '.scenario-layout'], ['liquidity.html#range-lab', '.cl-layout']]) {
    await navigate(base + route); await settle(evaluate);
    const setup = await evaluate(`(async()=>{const box=document.querySelector('${layout}'),left=box.firstElementChild;scrollTo(0,box.getBoundingClientRect().top+scrollY+900);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const rect=left.getBoundingClientRect();return {top:rect.top,bottom:rect.bottom,header:document.querySelector('.topbar').getBoundingClientRect().bottom,height:innerHeight}})()`);
    assert.ok(setup.top >= setup.header && setup.bottom <= setup.height, route + ' keeps its setup in view while its results scroll.');
  }
  for (const width of [1440, 390, 320]) {
    await call('Emulation.setDeviceMetricsOverride', { width, height: width === 1440 ? 1000 : 740, deviceScaleFactor: 1, mobile: width !== 1440 });
    for (const [route, id] of routes) {
      await navigate(base + route); await settle(evaluate);
      const entry = await evaluate(`({active:document.activeElement.id,top:document.getElementById('${id}').getBoundingClientRect().top,header:document.querySelector('.topbar').getBoundingClientRect().bottom,overflow:document.documentElement.scrollWidth>innerWidth})`);
      assert.equal(entry.active, id, route + ' focuses the requested lesson.');
      assert.ok(entry.top >= entry.header && entry.top < entry.header + 180, route + ' opens below the sticky navigation.');
      assert.equal(entry.overflow, false);
      // The row above the title says which lesson this is; it opens below the header too.
      const row = await evaluate(`document.querySelector('${numberRow(width)}').getBoundingClientRect().top`);
      assert.ok(row >= entry.header && row < entry.top, route + ' shows its lesson number below the sticky navigation at ' + width + '.');
      if (width !== 1440 || !lessonRoute(route).startsWith('learn.html')) continue;
      const menu = await evaluate(`(()=>{const item=document.querySelector('.learn-sidebar [aria-current="step"]').getBoundingClientRect(),box=document.querySelector('.learn-sidebar').getBoundingClientRect();return item.top>=box.top&&item.bottom<=box.bottom})()`);
      assert.equal(menu, true, route + ' keeps its entry in view in the lesson menu.');
    }
    // Picking another lesson from the list lands the same way as opening its link.
    for (const [route, id, course, link, number] of switches) {
      await navigate(base + route); await settle(evaluate);
      if (!await evaluate(`document.querySelector('${link}').checkVisibility()`)) await openList(course);
      assert.equal(await evaluate(`document.querySelector('${link}').checkVisibility()`), true, route + ' offers its lesson list at ' + width + '.');
      await follow(evaluate, `document.querySelector('${link}').click()`);
      assert.equal(await evaluate(`document.getElementById('${id}').closest('article').querySelector('.eyebrow').textContent`), number);
      await settle(evaluate);
      const picked = await landing(id, width);
      assert.equal(picked.active, id, route + ' focuses the picked lesson at ' + width + '.');
      assert.ok(picked.row >= picked.header && picked.row < picked.title, route + ' shows the picked lesson\'s number below the sticky navigation at ' + width + ': row at ' + picked.row + ', header ends at ' + picked.header + '.');
    }
  }
  await navigate(base + 'price-impact'); await settle(evaluate);
  await click('learn-reveal');
  const progress = await evaluate("localStorage.getItem('degenerator-learning-liquidity-v1')");
  await fill('foundation-amount', '12');
  await openList('learn-course');
  await evaluate("document.querySelector('[data-lesson-id=\"swap-impact\"]').click()");
  await settle(evaluate);
  assert.equal(await evaluate('document.activeElement.id'), 'learn-lesson-title');
  assert.equal(await evaluate("document.getElementById('learn-course').open"), false);
  assert.equal(await evaluate("document.getElementById('foundation-amount').value"), '12', 'Returning to the selected lesson preserves exploration.');
  assert.equal(await evaluate("localStorage.getItem('degenerator-learning-liquidity-v1')"), progress);
  await openList('learn-course');
  await evaluate("document.querySelector('.learn-entry-links a').focus()");
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.equal(await evaluate('document.activeElement.id'), 'learn-lesson-title');
  // The browser restores a scroll position only as far as the short startup
  // placeholder is tall, and can be a line off near the top. The page therefore
  // returns to the saved position itself once it has started: near the top and
  // well down the lesson alike. A fresh visit still lands on the lesson's title.
  const lessonTop = await evaluate('Math.max(0, document.documentElement.scrollHeight - innerHeight)');
  for (const target of [400, 1200, Math.min(2500, lessonTop)]) {
    await evaluate('scrollTo(0,' + target + ')'); await settle(evaluate);
    await reload(); await settle(evaluate); await settle(evaluate);
    const reloadedScroll = await evaluate('scrollY');
    assert.ok(Math.abs(reloadedScroll - target) <= 3, 'Reload keeps the reading position: expected ' + target + ', got ' + reloadedScroll);
    assert.equal(await evaluate("document.getElementById('foundation-amount') ? 'lesson' : 'missing'"), 'lesson');
  }
  assert.doesNotMatch(await evaluate("sessionStorage.getItem('teren-reading-position-v1') ?? ''"), /"\/price-impact"/, 'A restored position is used once.');
  // iPhone Safari can jump to the top just after the page went to the saved position. The page goes there again,
  // unless the reader has started to scroll.
  for (const [input, expected] of [['', 400], ['wheel', 0]]) {
    await evaluate('scrollTo(0, 400)'); await settle(evaluate);
    const jump = await call('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { let frames = 0; const watch = () => {
      if (document.getElementById('app-startup')?.dataset.state === 'ready' && scrollY > 2 && ++frames === 4) {
        if ('${input}') document.body.dispatchEvent(new Event('${input}', { bubbles: true }));
        scrollTo(0, 0); window.jumped = true; return;
      }
      requestAnimationFrame(watch);
    }; requestAnimationFrame(watch); })()` });
    await reload(); await evaluate('new Promise(resolve => setTimeout(resolve, 600))');
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: jump.identifier });
    assert.equal(await evaluate('window.jumped'), true);
    assert.ok(Math.abs(await evaluate('scrollY') - expected) <= 3, (input || 'no input') + ': expected ' + expected + ', got ' + await evaluate('scrollY'));
  }
  // A recorded lesson reads its record after it has opened. The page is short until then, and Chromium's own return is
  // turned off here, as Safari's gives up. The page waits for the record, unless the reader has started to scroll.
  const grown = "document.documentElement.scrollHeight > innerHeight + 700";
  const until = async (expression, label) => {
    for (let tries = 0; tries < 200; tries++) { if (await evaluate(expression)) return; await evaluate('new Promise(resolve => setTimeout(resolve, 25))'); }
    assert.fail('Timed out waiting for ' + label);
  };
  for (const [name, meanwhile, expected] of [['a late record', null, 600], ['a second reload before the record', () => reload(), 600],
    ['a reader who has started to scroll', () => evaluate("document.body.dispatchEvent(new Event('wheel', { bubbles: true }))"), null]]) {
    await navigate(base + 'where-fees-go'); await until(grown, 'the recorded lesson');
    await evaluate("history.scrollRestoration = 'manual'; scrollTo(0, 600)"); await settle(evaluate);
    const late = await call('Page.addScriptToEvaluateOnNewDocument', { source: `history.scrollRestoration = 'manual';
      { const read = fetch; window.fetch = async (...request) => { await new Promise(resolve => setTimeout(resolve, 1200)); return read(...request); }; }` });
    await reload(); await settle(evaluate);
    assert.equal(await evaluate(grown), false, 'The lesson is still short.');
    if (meanwhile) { await meanwhile(); await settle(evaluate); }
    // The short page can be a few pixels taller than the screen. The reader stays where they were on it.
    const place = expected ?? await evaluate('scrollY');
    assert.ok(expected !== null || place < 100);
    await until(grown, 'the late record'); await evaluate('new Promise(resolve => setTimeout(resolve, 200))');
    assert.ok(Math.abs(await evaluate('scrollY') - place) <= 3, name + ': expected ' + place + ', got ' + await evaluate('scrollY'));
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: late.identifier });
    await evaluate("history.scrollRestoration = 'auto'");
  }
  await navigate(base + 'price-impact'); await settle(evaluate);
  await navigate(base + 'price-impact'); await settle(evaluate);
  assert.equal(await evaluate('document.activeElement.id'), 'learn-lesson-title', 'Opening the lesson again lands on its title, not on the saved position.');
  assert.ok(await evaluate("(top => top >= 0 && top < 260)(document.getElementById('learn-lesson-title').getBoundingClientRect().top)"));
  assert.equal(await text('learn-lesson-number'), 'LESSON 1 OF 7');
  await navigate(base + 'liquidity-challenge'); await settle(evaluate);
  assert.equal(await text('learn-lesson-number'), 'LESSON 7 OF 7');
  // One pattern in every chapter of every topic: "LESSON n OF N" above the lesson, the chapter and progress on the
  // lesson menu, and "<lesson> · <topic> lessons · Teren" on the tab.
  const shown = id => evaluate(`(e => e && e.checkVisibility() ? e.textContent.replace(/\\s+/g, ' ').trim() : null)(document.getElementById('${id}'))`);
  const menu = selector => evaluate(`Array.from(document.querySelectorAll('${selector} > summary span:not(:has(*)):not(.learn-course-chevron), ${selector} > summary strong'), e => e.textContent.replace(/\\s+/g, ' ').trim()).join(' | ')`);
  for (const [route, number, label, title, course, summary] of [
    ['break-even-fees', 'learn-current-lesson', 'LESSON 5 OF 7', 'Fees & break-even · Liquidity lessons · Teren', '#learn-course', 'LESSON 5 OF 7 | All lessons | Essentials | n of 7 done'],
    ['fee-tiers', 'learn-current-lesson', 'LESSON 2 OF 3', 'Fee tiers and APR · Liquidity lessons · Teren', '#learn-course', 'LESSON 2 OF 3 | All lessons | Range choices | n of 3 done'],
    ['what-a-position-holds', 'learn-current-lesson', 'LESSON 2 OF 3', 'What the claim holds · Liquidity lessons · Teren', '#learn-course', 'LESSON 2 OF 3 | All lessons | Real positions | n of 3 done'],
    ['borrowing', 'lend-current-lesson', 'LESSON 2 OF 4', 'Borrow without counting it as profit · Lending lessons · Teren', '#lend-course', 'LESSON 2 OF 4 | All lessons | Essentials | n of 4 done'],
    ['loop-price-fall', 'lend-current-lesson', 'LESSON 2 OF 3', 'Repeat and change conditions · Lending lessons · Teren', '#lend-course', 'LESSON 2 OF 3 | All lessons | Borrowing loops | n of 3 done'],
    ['wsteth-discount', 'lend-current-lesson', 'LESSON 1 OF 1', 'A discount on wstETH · Lending lessons · Teren', '#lend-course', 'LESSON 1 OF 1 | All lessons | wstETH discounts | n of 1 done'],
    ['why-buy-pt-or-yt', 'yl-current-lesson', 'LESSON 2 OF 4', 'Why buy PT or YT? · Yield trading lessons · Teren', '#yl-course', 'LESSON 2 OF 4 | All lessons | n of 4 done'],
  ]) {
    await navigate(base + route); await settle(evaluate);
    assert.equal(await shown(number), label, route);
    assert.equal(await evaluate('document.title'), title, route);
    // Earlier checks in this run may have finished lessons, so the count itself is not fixed.
    assert.equal((await menu(course)).replace(/\b\d of /, 'n of '), summary, route);
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, route);
  }
  // The lab page names its mode on the tab too.
  for (const [route, title] of [['liquidity.html#experiment', 'Liquidity lab · Teren'], ['liquidity.html#swap-sandbox', 'Liquidity lab · Teren'], ['liquidity.html#inspect', 'Inspect liquidity · Teren'], ['liquidity.html#historical-case', 'Inspect liquidity · Teren']]) {
    await navigate(base + route); await settle(evaluate);
    assert.equal(await evaluate('document.title'), title, route);
  }
  await navigate(base + 'learn.html'); await settle(evaluate);
  assert.ok(await evaluate('scrollY') <= 1, 'The generic Learn entry retains its overview.');
  await openList('learn-course');
  const entries = await evaluate("Array.from(document.querySelectorAll('.learn-entry-links a')).map(a=>({top:a.getBoundingClientRect().top,height:a.getBoundingClientRect().height}))");
  assert.ok(entries.every(a => a.height >= 44 && Math.abs(a.top - entries[0].top) < 1), 'Mobile chapter links share one row with touch targets.');
  await navigate(base + 'learn.html#lesson=unknown'); await settle(evaluate);
  assert.equal(await evaluate("document.getElementById('learn-route-note').hidden"), false);
  assert.ok(await evaluate('scrollY') <= 1, 'Invalid routes keep their explanation visible.');
  console.log('PASS: direct lesson focus across six chapters, a lesson picked from the lesson list, repeat-link keyboard navigation, preserved exploration, reload position and compact mobile overview');

  await navigate(base + 'liquidity.html#historical-case');
  await evaluate(`new Promise((resolve,reject)=>{const end=Date.now()+10000;const poll=()=>{if(!document.getElementById('period-result').hidden)resolve();else if(Date.now()>end)reject(new Error('Record did not load'));else setTimeout(poll,20)};poll()})`);
  const disclosure = await evaluate("Array.from(document.querySelectorAll('#historical-case .period-details:not([hidden])>summary')).map(el=>({height:el.getBoundingClientRect().height,outline:getComputedStyle(el).outlineStyle}))");
  assert.equal(disclosure.length, 2); assert.ok(disclosure.every(el => el.height >= 44));
  await evaluate("document.querySelector('#historical-case .period-details:not([hidden])>summary').focus()");
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  assert.equal(await evaluate("document.querySelector('#historical-case .period-details:not([hidden])').open"), true);
  console.log('PASS: historical evidence disclosures provide full touch targets and native keyboard access');
}
