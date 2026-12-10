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
