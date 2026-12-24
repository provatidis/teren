import assert from 'node:assert/strict';
import { lessonRoute } from '../../public/lib/lesson-pages.js';

// Reset progress: one control per topic, at the foot of its lesson menu.
export async function checkProgressReset({ evaluate, navigate, reload, base, call, nextEvent }) {
  const topics = {
    liquidity: { page: 'fee-tiers', first: 'price-impact', count: 13, name: 'liquidity', progress: 'learn-current-progress', label: '0 of 7 done',
      keys: ['degenerator-learning-liquidity-v1', 'passiko-range-learning-v1', 'passiko-applied-liquidity-v1'] },
    lending: { page: 'loop-price-fall', first: 'supply-and-collateral', count: 8, name: 'lending', progress: 'lend-progress', label: '0 of 4 done',
      keys: ['teren-lending-learning-v1', 'teren-loop-learning-v1', 'teren-lst-learning-v1'] },
    yield: { page: 'yield-timing', first: 'pt-and-yt', count: 4, name: 'yield trading', progress: 'yl-progress', label: '0 of 4 done',
      keys: ['teren-yield-learning-v1'] },
  };
  const done = { 'degenerator-learning-liquidity-v1': ['swap-impact', 'pool-share'], 'passiko-range-learning-v1': ['range-width'], 'passiko-applied-liquidity-v1': ['fees-over-time'],
    'teren-lending-learning-v1': ['supply', 'borrow'], 'teren-loop-learning-v1': ['build'], 'teren-lst-learning-v1': ['discount'], 'teren-yield-learning-v1': ['split', 'buyers'] };
  const bookmark = 'teren-learning-location-v1', places = 'teren-learning-topics-v1';
  const dump = () => evaluate('Object.fromEntries(Object.keys(localStorage).sort().map(key => [key, localStorage.getItem(key)]))');
  const completed = key => evaluate(`(JSON.parse(localStorage.getItem(${JSON.stringify(key)}) || '{"completed":[]}').completed || []).length`);
  const part = (topic, name) => `document.querySelector('[data-progress-reset="${topic}"] [data-reset-${name}]')`;
  const press = key => call('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: key === 'Escape' ? 27 : 13 })
    .then(() => call('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: key === 'Escape' ? 27 : 13 }));
  await navigate(base + 'learn.html');
  const original = await dump();
  try {
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
      for (const [topic, own] of Object.entries(topics)) {
        // Every topic starts with finished lessons, so a reset that reached too far would show.
        await evaluate(`(() => { const done = ${JSON.stringify(done)};
          for (const [key, ids] of Object.entries(done)) localStorage.setItem(key, JSON.stringify({ version: 1, completed: ids, drafts: {}, currentLesson: ids[0] }));
          localStorage.setItem('teren-check-untouched', 'kept'); })()`);
        await navigate(base + own.page);
        await evaluate("document.querySelector('details.learn-course').open = true");
        const before = await dump();
        assert.deepEqual(await evaluate(`[${part(topic, 'open')}.textContent, ${part(topic, 'open')}.checkVisibility(), ${part(topic, 'confirm')}.hidden, ${part(topic, 'note')}.hidden]`),
          ['Reset progress', true, true, true], topic + ': the control is quiet until asked');
        assert.equal(await evaluate("document.querySelectorAll('[data-progress-reset]').length"), 1, topic + ': one control for the whole topic');
        await evaluate(`${part(topic, 'open')}.scrollIntoView({ block: 'center' }), ${part(topic, 'open')}.click()`);
        assert.equal(await evaluate(`${part(topic, 'copy')}.textContent`), `Clear your answers and done marks in all ${own.count} ${own.name} lessons? Your experiments stay.`);
        assert.deepEqual(await evaluate(`[${part(topic, 'open')}.hidden, ${part(topic, 'confirm')}.checkVisibility(), document.activeElement === ${part(topic, 'no')}]`), [true, true, true], topic + ': focus lands on the choice that changes nothing');
        assert.ok(await evaluate(`[${part(topic, 'yes')}, ${part(topic, 'no')}].every(button => button.getBoundingClientRect().height >= 44)`), topic + ': both choices are full-size targets');
        assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
        await press('Escape');
        assert.deepEqual(await evaluate(`[${part(topic, 'confirm')}.hidden, document.activeElement === ${part(topic, 'open')}, document.querySelector('details.learn-course').open]`), [true, true, true], topic + ': Escape closes the question and nothing else');
        await evaluate(`${part(topic, 'open')}.click()`); await evaluate(`${part(topic, 'no')}.click()`);
        assert.deepEqual(await dump(), before, topic + ': asking and cancelling change nothing');
        await evaluate(`${part(topic, 'open')}.click()`);
        const loaded = nextEvent('Page.loadEventFired');
        await evaluate(`${part(topic, 'yes')}.click()`);
        await loaded;
        assert.equal(await evaluate('location.pathname.slice(1) + location.hash'), own.first, topic + ': the topic starts again on its first lesson');
        for (const key of own.keys) assert.equal(await completed(key), 0, topic + ': ' + key + ' has no finished lesson');
        const after = await dump();
        // The bookmark follows the lesson now open. Everything else outside the topic is byte for byte the same.
        for (const key of Object.keys(before)) if (!own.keys.includes(key) && ![bookmark, places].includes(key)) assert.equal(after[key], before[key], topic + ' reset changed ' + key);
        // So does this topic's own place. The other topics keep theirs.
        const route = lessonRoute(own.first);
        assert.equal(after[bookmark], route);
        assert.deepEqual(JSON.parse(after[places]), { ...JSON.parse(before[places]), [route.split('#')[0]]: route }, topic + ' reset');
        assert.equal(await evaluate(`document.getElementById('${own.progress}').textContent`), own.label);
        assert.equal(await evaluate("[...document.querySelectorAll('details.learn-course .learn-step-done, details.learn-course [data-done=\"true\"]')].length"), 0, topic + ': no lesson is marked done');
        assert.deepEqual(await evaluate(`[${part(topic, 'note')}.hidden, ${part(topic, 'note')}.textContent, ${part(topic, 'note')}.getAttribute('role')]`), [false, 'Progress cleared.', 'status']);
        await reload();
        assert.equal(await evaluate(`${part(topic, 'note')}.hidden`), true, topic + ': the line is shown once');
        // Another tab clearing this topic makes this one start clean too. Other changes leave it alone.
        await evaluate("window.checkMark = 'same page'");
        await evaluate(`dispatchEvent(new StorageEvent('storage', { key: 'teren-check-untouched', newValue: null })), dispatchEvent(new StorageEvent('storage', { key: ${JSON.stringify(own.keys[0])}, newValue: '{}' }))`);
        assert.equal(await evaluate('window.checkMark'), 'same page', topic + ': unrelated storage changes do not reload the lesson');
        const again = nextEvent('Page.loadEventFired');
        await evaluate(`dispatchEvent(new StorageEvent('storage', { key: ${JSON.stringify(own.keys.at(-1))}, newValue: null }))`);
        await again;
        assert.equal(await evaluate('typeof window.checkMark'), 'undefined', topic + ': a reset in another tab reloads this one');
      }
    }
  } finally {
    await evaluate(`(() => { const original = ${JSON.stringify(original)}; localStorage.clear(); for (const [key, value] of Object.entries(original)) localStorage.setItem(key, value); sessionStorage.removeItem('teren-progress-reset-v1'); })()`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
  console.log('PASS: reset progress on Liquidity, Lending and Yield at 390px/1440px: confirm, Escape and cancel, one topic cleared, the other topics and saved work untouched');
}
