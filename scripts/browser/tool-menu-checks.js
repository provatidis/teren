import assert from 'node:assert/strict';

// The liquidity lab has one menu. It marks the open tool at every address, stays in view after a choice,
// keeps to one row at every width, and switching with it costs a reader no setup and no step of Back.
export async function checkToolMenu({ evaluate, navigate, call, click, fill, text, base }) {
  const settle = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  const until = async (expression, what) => {
    for (let tries = 0; tries < 250; tries++) { if (await evaluate(expression)) return; await new Promise(resolve => setTimeout(resolve, 20)); }
    assert.fail('Timed out waiting for ' + what);
  };
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 751 });
  const open = async hash => { await navigate(base + 'about.html'); await navigate(base + 'liquidity.html' + hash); await settle(); };
  const row = "[...document.querySelectorAll('.tool-menu')].find(menu => menu.checkVisibility())";
  const seen = "[..." + row + ".querySelectorAll('a, button')].filter(item => item.checkVisibility())";
  const marked = () => evaluate("[...new Set([...document.querySelectorAll('.tool-menu:not([hidden]) [aria-current=page]')].map(link => link.dataset.tool))]");
  const expanded = () => evaluate("document.getElementById('more-tools-toggle').getAttribute('aria-expanded')");
  const choose = tool => evaluate(`(() => { const find = () => ${seen}.find(item => item.matches('[data-tool=${tool}]')); if (!find()) document.getElementById('more-tools-toggle').click(); find().click(); })()`);
  const press = async (key, extra = {}) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, ...extra }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key }); };
  const replayReady = () => until("document.getElementById('historical-case').getAttribute('aria-busy') === 'false' && !document.getElementById('period-result').hidden", 'the recorded case');
  // An Inspect source with nothing loaded can be too short to scroll that far: the page's end counts as there.
  const under = () => evaluate(`scrollY >= document.documentElement.scrollHeight - innerHeight - 1 && !document.querySelector('#experiment-workspace').checkVisibility() ? 12 : Math.round(${row}.getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().bottom)`);

  await size(1440, 790);
  await navigate(base + 'liquidity.html#experiment');
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    await evaluate('localStorage.clear(); sessionStorage.clear()');
    for (const [width, height] of [[1440, 790], [402, 730]]) {
      await size(width, height);
      // Every address that was ever shared opens its tool with that tool marked.
      for (const [hash, tool] of Object.entries({ '#experiment': 'full', '#lp-lab': 'full', '#range-lab': 'range', '#compare-widths': 'width', '#swap-sandbox': 'mechanics',
        '#inspect': 'position', '#pool-lab': 'pool', '#position-lab': 'position', '#historical-case': 'replay', '#fee-comparison': 'replay', '#example-library': 'full', '#saved-experiments': 'full' })) {
        await open(hash);
        assert.deepEqual(await marked(), [tool], hash + ' at ' + width);
      }
      // Choosing a tool leaves the row right under the header, also after a record has loaded.
      await open('#experiment');
      const tops = [];
      for (const tool of ['range', 'width', 'mechanics', 'full', 'replay', 'pool', 'position']) {
        await choose(tool); if (tool === 'replay') await replayReady(); await settle(); await settle();
        assert.deepEqual(await marked(), [tool]); assert.equal(await expanded(), 'false');
        tops.push(await under());
      }
      assert.deepEqual(tops, tops.map(() => 12), 'The row after each choice at ' + width);
      assert.equal(await evaluate("document.getElementById('nav-inspect').getAttribute('aria-current')"), 'page');
      // More is marked only while the open tool is in its list.
      const more = async tool => { await open('#experiment'); await choose(tool); await settle(); return evaluate("getComputedStyle(document.getElementById('more-tools-toggle')).borderColor === getComputedStyle(document.querySelector('#experiment-tools [aria-current]')).borderColor"); };
      if (width < 751) assert.deepEqual([await more('width'), await more('mechanics')], [true, true]);
      // On a computer each tool's title takes the same height, so the row does not move between them.
      if (width > 750) {
        const heights = [];
        for (const tool of ['full', 'range', 'width', 'mechanics', 'replay', 'pool', 'position']) {
          await open(['replay', 'pool', 'position'].includes(tool) ? '#inspect' : '#experiment'); await choose(tool); await settle();
          heights.push(await evaluate(`Math.round(${row}.getBoundingClientRect().top + scrollY)`));
        }
        assert.equal(new Set(heights).size, 1, 'The row stands at ' + heights.join(', '));
      }
      // Examples and Saved experiments open their box and lead to it, from the menu and from an address.
      for (const id of ['example-library', 'saved-experiments']) {
        for (const from of ['#experiment', '#compare-widths', '']) {
          await open(from || '#' + id);
          if (from) await evaluate(`(() => { const link = document.querySelector('#experiment-tools a[href="#${id}"]'); if (!link.checkVisibility()) document.getElementById('more-tools-toggle').click(); link.click(); })()`);
          await settle(); await settle();
          const box = await evaluate(`(() => { const box = document.getElementById('${id}'), top = box.getBoundingClientRect().top; return { open: box.open, top, clear: top >= document.querySelector('.topbar').getBoundingClientRect().bottom, focus: document.activeElement === box.querySelector('summary') }; })()`);
          assert.ok(box.open && box.clear && box.focus && box.top < 260, id + ' from ' + (from || 'its address') + ' at ' + width + ': ' + JSON.stringify(box));
        }
      }
    }

    // One row at every width, with every label whole and every item easy to touch.
    for (const width of [320, 336, 360, 375, 390, 402, 430, 600, 750, 751, 768, 900, 901, 1024, 1140, 1141, 1280, 1920]) {
      await size(width, 800);
      for (const hash of ['#experiment', '#compare-widths', '#inspect']) {
        await navigate(base + 'liquidity.html' + hash); await settle();
        const items = await evaluate(`${seen}.map(item => { const box = item.getBoundingClientRect(), row = item.closest('.tool-menu').getBoundingClientRect(); return { name: item.innerText, top: Math.round(box.top), height: Math.round(box.height), cut: item.scrollWidth > item.clientWidth + 1 || box.right > (innerWidth > 900 ? innerWidth : row.right + 1) || box.left < 0 }; })`);
        assert.deepEqual([new Set(items.map(item => item.top)).size, items.filter(item => item.cut || item.height < 44).length, await evaluate('document.documentElement.scrollWidth <= innerWidth')], [1, 0, true], hash + ' at ' + width + ': ' + JSON.stringify(items));
      }
    }

    // The list under More opens over the page and closes on Escape, a tap elsewhere, leaving it with Tab, and Back.
    await size(402, 730); await open('#experiment');
    const lab = () => evaluate("document.querySelector('#lp-lab h2').getBoundingClientRect().top + scrollY");
    const before = await lab();
    await click('more-tools-toggle'); assert.deepEqual([await expanded(), await lab()], ['true', before]);
    await evaluate("document.querySelector('#more-tools .tool-narrow').focus()"); await press('Escape');
    assert.deepEqual([await expanded(), await evaluate('document.activeElement.id')], ['false', 'more-tools-toggle']);
    await evaluate('document.activeElement.blur()'); await click('more-tools-toggle'); await press('Escape'); assert.equal(await expanded(), 'false');
    await click('more-tools-toggle');
    for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: 200, y: 700, button: 'left', clickCount: 1 });
    assert.equal(await expanded(), 'false');
    await evaluate("document.getElementById('more-tools-toggle').focus()"); await click('more-tools-toggle'); await evaluate("document.getElementById('scenario-setup-summary').focus()");
    assert.equal(await expanded(), 'false');
    await choose('width'); await settle(); await click('more-tools-toggle');
    await evaluate("new Promise(resolve => { addEventListener('hashchange', () => setTimeout(resolve, 60), { once: true }); history.back(); })");
    assert.deepEqual([await expanded(), await marked()], ['false', ['full']]);
    // From the keyboard: swapping labs leaves the focus on the link, Tab goes on from a tool that was opened,
    // and when Back replaces the row the focus moves to the tool that is open.
    const enter = () => press('Enter', { windowsVirtualKeyCode: 13, text: '\r' });
    const focused = () => evaluate("[document.activeElement.dataset.tool, document.activeElement.closest('nav')?.id]");
    await size(1440, 790); await open('#inspect'); await click('nav-experiment'); await settle();
    await evaluate("document.getElementById('lab-range-tab').focus()"); await enter(); await settle();
    assert.deepEqual([await focused(), await marked()], [['range', 'experiment-tools'], ['range']]);
    await evaluate("new Promise(resolve => { addEventListener('hashchange', () => setTimeout(resolve, 60), { once: true }); history.back(); })");
    assert.deepEqual([await focused(), await marked()], [['position', 'inspect-tools'], ['position']]);
    await open('#experiment'); await evaluate("document.querySelector('#experiment-tools .tool-wide').focus()"); await enter(); await settle();
    assert.deepEqual(await marked(), ['width']);
    await press('Tab', { windowsVirtualKeyCode: 9 });
    assert.equal(await evaluate("document.activeElement.closest('#compare-widths, #experiment-tools') !== null"), true);

    // Switching labs keeps both setups and adds no step to Back. The same goes for the two sources in Inspect.
    await open('#experiment'); await fill('scenario-future', '3570');
    const steps = await evaluate('history.length');
    await choose('range'); await fill('cl-future', '2400'); await choose('full'); await settle();
    assert.deepEqual([await evaluate("['scenario-future', 'cl-future'].map(id => document.getElementById(id).value)"), await evaluate('history.length'), await evaluate('location.hash')], [['3570', '2400'], steps, '#lp-lab']);
    await click('nav-inspect'); const inspecting = await evaluate('history.length');
    await choose('pool'); await choose('position'); await settle();
    assert.deepEqual([await evaluate('history.length'), await evaluate('location.hash'), await evaluate("['pool-source', 'position-lab'].map(id => document.getElementById(id).hidden)")], [inspecting, '#position-lab', [true, false]]);

    // The sandbox's note stands under it. One that says the browser can't save stands above.
    const note = () => evaluate("(() => { const note = document.getElementById('sandbox-note').getBoundingClientRect(), tool = document.querySelector('#mechanics-workspace .workspace').getBoundingClientRect(); return note.top >= tool.bottom ? 'under' : note.bottom <= tool.top ? 'above' : 'over'; })()");
    await open('#swap-sandbox'); assert.equal(await note(), 'under');
    await click('swap-button'); assert.equal(await note(), 'under'); assert.match(await text('storage-status'), /^Your sandbox is saved/);
    await open('#swap-sandbox'); assert.equal(await note(), 'under', 'A sandbox opened again has no news.');
    await evaluate("Storage.prototype.setItem = () => { throw new Error('full'); }"); await click('swap-button');
    assert.equal(await note(), 'above'); assert.match(await text('storage-status'), /^Browser storage is unavailable/);
  } finally {
    await size(1280, 900); await navigate(base + 'liquidity.html#experiment');
    await evaluate(`(() => { const [local, session] = ${JSON.stringify(saved)}; localStorage.clear(); sessionStorage.clear(); for (const [key, value] of local) localStorage.setItem(key, value); for (const [key, value] of session) sessionStorage.setItem(key, value); })()`);
    await navigate(base + 'about.html');
  }
  console.log('PASS: one lab menu marks the open tool at every address, stays in view, keeps to one row and leaves setups and Back alone');
}
