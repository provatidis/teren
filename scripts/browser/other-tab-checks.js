import { follow, left as pageLeft } from './follow.js';
import assert from 'node:assert/strict';

// A lesson finished in another tab stays finished when this tab saves its own lesson.
// The other tab is played by writing to storage directly: a page does not hear about its
// own writes, so this page is as unaware as a tab that was opened earlier.
const CHAPTERS = [
  { route: 'pool-share', key: 'degenerator-learning-liquidity-v1', other: 'swap-impact', reveal: 'learn-reveal', count: "document.querySelector('.learn-sidebar').textContent", done: /1 of 7 done/ },
  { route: 'borrowing', key: 'teren-lending-learning-v1', other: 'supply', reveal: 'lend-reveal', count: "document.getElementById('lend-progress').textContent", done: /^1 of 4 done/ },
  { route: 'loop-price-fall', key: 'teren-loop-learning-v1', other: 'build', reveal: 'lend-reveal', count: "document.getElementById('lend-progress').textContent", done: /^1 of 3 done/ },
];

export async function checkOtherTabProgress({ evaluate, navigate, click, base }) {
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  await navigate(base + 'learn.html'); await settle();
  const before = await evaluate('JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])');
  try {
    for (const { route, key, other, reveal, count, done } of CHAPTERS) {
      await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
      await navigate(base + route); await settle();
      await evaluate(`localStorage.setItem(${JSON.stringify(key)}, JSON.stringify({ version: 1, completed: [${JSON.stringify(other)}], drafts: {} }))`);
      await click(reveal); await settle();
      const stored = JSON.parse(await evaluate(`localStorage.getItem(${JSON.stringify(key)})`));
      assert.deepEqual(stored.completed, [other], route + ' keeps the lesson another tab finished.');
      assert.ok(Object.keys(stored.drafts).length >= 1, route + ' still saves its own lesson.');
      assert.match(await evaluate(count), done, route + ' shows the other tab’s finished lesson after saving.');
    }
  } finally {
    await evaluate(`(state => { const [local, session] = JSON.parse(state); for (const [store, entries] of [[localStorage, local], [sessionStorage, session]]) { store.clear(); for (const [key, value] of entries) store.setItem(key, value); } })(${JSON.stringify(before)})`);
  }
  console.log('PASS: a lesson finished in another tab stays finished when an older tab saves, in liquidity, lending and loop lessons');
}

// An older tab opens a lesson that another tab has worked on since. Opening saves, and until
// 1.72.33 it saved the older tab's own empty copy of that lesson over the other tab's work. The
// count of finished lessons stayed right, so the check above passed while the work was lost.
// These checks look at the work itself.
const OPENED = [
  { name: 'the liquidity essentials', from: 'pool-share', to: 'pool-balances', key: 'degenerator-learning-liquidity-v1', id: 'token-balances', prefix: 'learn' },
  { name: 'the range choices', from: 'range-width', to: 'fee-tiers', key: 'passiko-range-learning-v1', id: 'fee-tiers', prefix: 'manage' },
  { name: 'the recorded cases', from: 'what-a-position-holds', to: 'where-fees-go', key: 'passiko-applied-liquidity-v1', id: 'fees-over-time', prefix: 'applied' },
  { name: 'the lending essentials', from: 'supply-and-collateral', to: 'borrowing', key: 'teren-lending-learning-v1', id: 'borrow', prefix: 'lend' },
  { name: 'the borrowing loops', from: 'borrowing-loop', to: 'loop-price-fall', key: 'teren-loop-learning-v1', id: 'stress', prefix: 'lend' },
  { name: 'the wstETH lesson', from: 'supply-and-collateral', to: 'wsteth-discount', key: 'teren-lst-learning-v1', id: 'discount', prefix: 'lend' },
  { name: 'the yield lessons', from: 'pt-and-yt', to: 'why-buy-pt-or-yt', key: 'teren-yield-learning-v1', id: 'buyers', prefix: 'yl' },
];

// iPhone Safari shows a page from memory at its top and goes to the reader's place some 50 ms later.
const LATE_PLACE = `(() => { let left = 0; addEventListener('pagehide', () => { left = scrollY; });
  addEventListener('pageshow', event => { if (!event.persisted) return; const top = left; scrollTo(0, 0); setTimeout(() => scrollTo(0, top), 60); }); })()`;

export async function checkOtherTabOpening({ evaluate, navigate, click, fill, call, base }) {
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const until = async (expression, label) => {
    for (let tries = 0; tries < 120; tries++) { if (await evaluate(expression)) return; await evaluate('new Promise(resolve => setTimeout(resolve, 50))'); }
    assert.fail('Timed out waiting for ' + label);
  };
  // The page from memory is on its way out while this asks.
  const loadedAgain = async name => {
    for (let tries = 0; tries < 300; tries++) {
      await new Promise(resolve => setTimeout(resolve, 20));
      try { if (await evaluate("!window.olderPage && document.getElementById('app-startup')?.dataset.state === 'ready'")) return; }
      catch (error) { if (!pageLeft(error)) throw error; }
    }
    assert.fail(name + ': the lesson did not load again.');
  };
  const stored = (key, id) => evaluate(`JSON.stringify(JSON.parse(localStorage.getItem(${JSON.stringify(key)}) ?? '{}').drafts?.[${JSON.stringify(id)}] ?? null)`);
  // The lesson's link in the page's own menu: the reader stays in the tab they had open.
  const openFromMenu = to => follow(evaluate, `document.querySelector('a[href="${to}"]').click()`);
  await navigate(base + 'learn.html'); await settle();
  const before = await evaluate('JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])');
  try {
    // The reported sequence, with its own numbers.
    const key = OPENED[0].key, shown = "JSON.stringify([document.getElementById('liquidity-task-price').value, Number(document.getElementById('liquidity-task-fees').value).toFixed(2), document.querySelector('input[name=\"learn-application\"]:checked')?.value ?? '', document.getElementById('learn-share').hidden, document.getElementById('learn-share-url').value])";
    await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
    await navigate(base + 'liquidity-challenge'); await settle();
    await fill('liquidity-task-price', '1040'); await click('liquidity-task-match'); await settle();
    await evaluate("document.querySelector('input[name=\"learn-application\"][value=\"ahead\"]').click()");
    await click('learn-check'); await settle();
    const built = await evaluate(shown), draft = await stored(key, 'final-challenge'), saved = await evaluate(`localStorage.getItem(${JSON.stringify(key)})`);
    assert.deepEqual(JSON.parse(built).slice(0, 4), ['1040', '194.45', 'ahead', false], 'The example is built, checked and shareable.');
    assert.match(JSON.parse(built)[4], /liquidity\.html#scenario=/);
    assert.equal(JSON.parse(draft).taskChecked, true);
    // A tab opened before that, on another lesson. It has never seen the example.
    await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
    await navigate(base + 'pool-share'); await settle();
    await evaluate(`localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(saved)})`);
    await openFromMenu('liquidity-challenge');
    await until("document.getElementById('learn-lesson-number').textContent === 'LESSON 7 OF 7'", 'the final challenge'); await settle();
    assert.equal(await evaluate(shown), built, 'The older tab opens the price, fees, answer and share link the other tab left.');
    assert.equal(await stored(key, 'final-challenge'), draft, 'Opening the challenge leaves the saved example as it was.');
    assert.match(await evaluate("document.querySelector('.learn-sidebar').textContent"), /1 of 7 done/);
    await navigate(base + 'liquidity-challenge'); await settle();
    assert.equal(await evaluate(shown), built, 'It is still there after a reload.');

    // The same in every chapter, with an answer given in the page.
    for (const { name, from, to, key, id, prefix } of OPENED) {
      const radio = `[...document.querySelectorAll('input[name="${prefix}-prediction"]')].find(input => input.checkVisibility() && !input.disabled)`;
      const picked = `document.querySelector('input[name="${prefix}-prediction"]:checked')?.value ?? ''`;
      await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
      await navigate(base + to); await settle();
      await until(`Boolean(${radio})`, name + ': a prediction to pick');
      await evaluate(`${radio}.click()`); await settle();
      await click(prefix + '-reveal'); await settle();
      const answer = await evaluate(picked), made = await stored(key, id), text = await evaluate(`localStorage.getItem(${JSON.stringify(key)})`);
      assert.ok(answer && JSON.parse(made).prediction === answer, name + ': the answer is saved.');
      await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
      await navigate(base + from); await settle();
      await evaluate(`localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(text)})`);
      await openFromMenu(to);
      await until(`${picked} === ${JSON.stringify(answer)}`, name + ': the answer the other tab gave');
      assert.equal(await stored(key, id), made, name + ': opening the lesson leaves the other tab’s answers as they were.');
      // The older tab had this very lesson open, untouched, while the other tab answered it. It goes on to another
      // lesson and comes Back. Until 1.73.5 it then saved its own empty copy over the answers.
      await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
      await navigate(base + to); await settle();
      await evaluate(`localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(text)})`);
      await openFromMenu(from); await settle();
      await follow(evaluate, 'history.back()'); await settle();
      await until(`${picked} === ${JSON.stringify(answer)}`, name + ': the other tab’s answer after Back');
      assert.equal(await stored(key, id), made, name + ': Back leaves the other tab’s answers as they were.');
      // Taking in the answers loads the lesson again. The reader stays where they were, also when the browser is late to go there.
      const late = await call('Page.addScriptToEvaluateOnNewDocument', { source: LATE_PLACE });
      try {
        await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
        await navigate(base + to); await settle();
        await evaluate('window.olderPage = true; scrollTo(0, 400)'); await settle();
        const left = await evaluate('Math.round(scrollY)');
        assert.ok(left > 100, name + ': the lesson scrolls.');
        await evaluate(`localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(text)})`);
        await openFromMenu(from); await settle();
        await follow(evaluate, 'history.back()'); await loadedAgain(name);
        await until(`${picked} === ${JSON.stringify(answer)}`, name + ': the other tab’s answer, further down the lesson');
        await until(`Math.abs(scrollY - ${left}) <= 3`, name + ': the place the reader left, ' + left);
      } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: late.identifier }); }
    }
  } finally {
    await evaluate(`(state => { const [local, session] = JSON.parse(state); for (const [store, entries] of [[localStorage, local], [sessionStorage, session]]) { store.clear(); for (const [key, value] of entries) store.setItem(key, value); } })(${JSON.stringify(before)})`);
  }
  console.log('PASS: an older tab that opens a lesson shows and keeps what another tab did there, also after Back: the final challenge’s price, fees, answer and share link, and an answer and the reader’s place in each of the seven chapters');
}
