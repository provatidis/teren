import assert from 'node:assert/strict';

// A lesson finished in another tab stays finished when this tab saves its own lesson.
// The other tab is played by writing to storage directly: a page does not hear about its
// own writes, so this page is as unaware as a tab that was opened earlier.
const CHAPTERS = [
  { route: 'learn.html#lesson=pool-share', key: 'degenerator-learning-liquidity-v1', other: 'swap-impact', reveal: 'learn-reveal', count: "document.querySelector('.learn-sidebar').textContent", done: /1 of 7 done/ },
  { route: 'lending.html#lesson=borrow', key: 'teren-lending-learning-v1', other: 'supply', reveal: 'lend-reveal', count: "document.getElementById('lend-progress').textContent", done: /^1 of 4 done/ },
  { route: 'lending.html#loop-lesson=stress', key: 'teren-loop-learning-v1', other: 'build', reveal: 'lend-reveal', count: "document.getElementById('lend-progress').textContent", done: /^1 of 3 done/ },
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
  { name: 'the liquidity essentials', file: 'learn.html', from: '#lesson=pool-share', to: '#lesson=token-balances', key: 'degenerator-learning-liquidity-v1', id: 'token-balances', prefix: 'learn' },
  { name: 'the range choices', file: 'learn.html', from: '#manage=range-width', to: '#manage=fee-tiers', key: 'passiko-range-learning-v1', id: 'fee-tiers', prefix: 'manage' },
  { name: 'the recorded cases', file: 'learn.html', from: '#applied=claim-tokens', to: '#applied=fees-over-time', key: 'passiko-applied-liquidity-v1', id: 'fees-over-time', prefix: 'applied' },
  { name: 'the lending essentials', file: 'lending.html', from: '#lesson=supply', to: '#lesson=borrow', key: 'teren-lending-learning-v1', id: 'borrow', prefix: 'lend' },
  { name: 'the borrowing loops', file: 'lending.html', from: '#loop-lesson=build', to: '#loop-lesson=stress', key: 'teren-loop-learning-v1', id: 'stress', prefix: 'lend' },
  { name: 'the wstETH lesson', file: 'lending.html', from: '#lesson=supply', to: '#lst-lesson=discount', key: 'teren-lst-learning-v1', id: 'discount', prefix: 'lend' },
  { name: 'the yield lessons', file: 'yield-learn.html', from: '#lesson=split', to: '#lesson=buyers', key: 'teren-yield-learning-v1', id: 'buyers', prefix: 'yl' },
];

export async function checkOtherTabOpening({ evaluate, navigate, click, fill, base }) {
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const until = async (expression, label) => {
    for (let tries = 0; tries < 120; tries++) { if (await evaluate(expression)) return; await evaluate('new Promise(resolve => setTimeout(resolve, 50))'); }
    assert.fail('Timed out waiting for ' + label);
  };
  const stored = (key, id) => evaluate(`JSON.stringify(JSON.parse(localStorage.getItem(${JSON.stringify(key)}) ?? '{}').drafts?.[${JSON.stringify(id)}] ?? null)`);
  // The lesson's link in the page's own menu: the reader stays in the tab they had open.
  const openFromMenu = to => evaluate(`document.querySelector('a[href="${to}"]').click()`);
  await navigate(base + 'learn.html'); await settle();
  const before = await evaluate('JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])');
  try {
    // The reported sequence, with its own numbers.
    const key = OPENED[0].key, shown = "JSON.stringify([document.getElementById('liquidity-task-price').value, Number(document.getElementById('liquidity-task-fees').value).toFixed(2), document.querySelector('input[name=\"learn-application\"]:checked')?.value ?? '', document.getElementById('learn-share').hidden, document.getElementById('learn-share-url').value])";
    await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
    await navigate(base + 'learn.html#lesson=final-challenge'); await settle();
    await fill('liquidity-task-price', '1040'); await click('liquidity-task-match'); await settle();
    await evaluate("document.querySelector('input[name=\"learn-application\"][value=\"relative-gap\"]').click()");
    await click('learn-check'); await settle();
    const built = await evaluate(shown), draft = await stored(key, 'final-challenge'), saved = await evaluate(`localStorage.getItem(${JSON.stringify(key)})`);
    assert.deepEqual(JSON.parse(built).slice(0, 4), ['1040', '194.45', 'relative-gap', false], 'The example is built, checked and shareable.');
    assert.match(JSON.parse(built)[4], /liquidity\.html#scenario=/);
    assert.equal(JSON.parse(draft).taskChecked, true);
    // A tab opened before that, on another lesson. It has never seen the example.
    await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
    await navigate(base + 'learn.html#lesson=pool-share'); await settle();
    await evaluate(`localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(saved)})`);
    await openFromMenu('#lesson=final-challenge');
    await until("document.getElementById('learn-lesson-number').textContent === 'LESSON 7 OF 7'", 'the final challenge'); await settle();
    assert.equal(await evaluate(shown), built, 'The older tab opens the price, fees, answer and share link the other tab left.');
    assert.equal(await stored(key, 'final-challenge'), draft, 'Opening the challenge leaves the saved example as it was.');
    assert.match(await evaluate("document.querySelector('.learn-sidebar').textContent"), /1 of 7 done/);
    await navigate(base + 'learn.html#lesson=final-challenge'); await settle();
    assert.equal(await evaluate(shown), built, 'It is still there after a reload.');

    // The same in every chapter, with an answer given in the page.
    for (const { name, file, from, to, key, id, prefix } of OPENED) {
      const radio = `[...document.querySelectorAll('input[name="${prefix}-prediction"]')].find(input => input.checkVisibility() && !input.disabled)`;
      const picked = `document.querySelector('input[name="${prefix}-prediction"]:checked')?.value ?? ''`;
      await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
      await navigate(base + file + to); await settle();
      await until(`Boolean(${radio})`, name + ': a prediction to pick');
      await evaluate(`${radio}.click()`); await settle();
      await click(prefix + '-reveal'); await settle();
      const answer = await evaluate(picked), made = await stored(key, id), text = await evaluate(`localStorage.getItem(${JSON.stringify(key)})`);
      assert.ok(answer && JSON.parse(made).prediction === answer, name + ': the answer is saved.');
      await evaluate(`localStorage.removeItem(${JSON.stringify(key)})`);
      await navigate(base + file + from); await settle();
      await evaluate(`localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(text)})`);
      await openFromMenu(to);
      await until(`${picked} === ${JSON.stringify(answer)}`, name + ': the answer the other tab gave');
      assert.equal(await stored(key, id), made, name + ': opening the lesson leaves the other tab’s answers as they were.');
    }
  } finally {
    await evaluate(`(state => { const [local, session] = JSON.parse(state); for (const [store, entries] of [[localStorage, local], [sessionStorage, session]]) { store.clear(); for (const [key, value] of entries) store.setItem(key, value); } })(${JSON.stringify(before)})`);
  }
  console.log('PASS: an older tab that opens a lesson shows and keeps what another tab did there: the final challenge’s price, fees, answer and share link, and an answer in each of the seven chapters');
}
