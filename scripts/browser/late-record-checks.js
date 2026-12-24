import assert from 'node:assert/strict';
import { snapshotMessage } from './position-checks.js';

// Three panels in Inspect read a record after the page has opened, and bring the reader to them once it is there.
const visible = id => `document.getElementById('${id}').checkVisibility()`;
const PANELS = [
  { hash: '#historical-case=one-week', panel: 'historical-case', arrived: visible('period-result'), status: 'period-status', retry: 'period-retry', failed: 'The recorded case could not be opened.' },
  { hash: '#fee-comparison', panel: 'fee-comparison', arrived: visible('comparison-result'), status: 'comparison-status', retry: 'comparison-retry', failed: 'The matched comparison could not be opened.' },
  { hash: '#example=position-fees', panel: 'position-fees', arrived: "document.getElementById('position-fee-walkthrough').open", status: 'position-example-status', failed: 'The recorded position could not be loaded.' },
];
const DELAYED = `{ const read = fetch; window.fetch = async (...request) => { await new Promise(resolve => setTimeout(resolve, 900)); return read(...request); }; }`;

export async function checkLateRecords({ evaluate, navigate, reload, call, base }) {
  const settle = (ms = 0) => evaluate(`new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, ${ms}))))`);
  const until = async (expression, label) => {
    for (let tries = 0; tries < 200; tries++) { if (await evaluate(expression)) return; await evaluate('new Promise(resolve => setTimeout(resolve, 25))'); }
    assert.fail('Timed out waiting for ' + label);
  };
  const place = () => evaluate('Math.round(scrollY)');
  await navigate(base + 'liquidity.html');
  const before = await evaluate('JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])');
  let visit = 0;
  // Each visit has an address of its own, so that it is a new page and not a step within the last one.
  const open = async hash => { await evaluate('localStorage.clear(); sessionStorage.clear()'); await navigate(base + 'liquidity.html?visit=' + ++visit + hash); };
  const during = async (source, run) => {
    const { identifier } = await call('Page.addScriptToEvaluateOnNewDocument', { source });
    try { return await run(); } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier }); }
  };
  try {
    for (const [width, height, mobile] of [[390, 844, true], [1280, 800, false]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      for (const { hash, panel, arrived } of PANELS) {
        const name = hash + ' at ' + width + 'px';
        await during(DELAYED, async () => {
          await open(hash); await until(arrived, name); await settle(200);
          const top = await evaluate(`document.getElementById('${panel}').getBoundingClientRect().top`);
          assert.ok(top >= 0 && top < 260, name + ': a reader who waits is brought to the record, not left at ' + top);
          // Further down, then loaded again: the record arrives late, and the reader's place is the one that counts.
          await evaluate('scrollTo(0, Math.round((document.documentElement.scrollHeight - innerHeight) * .6))'); await settle(100);
          const left = await place(); assert.ok(left > 300, name + ' is long enough to lose a place in.');
          await reload(); assert.equal(await evaluate(arrived), false, name + ': the record is late.');
          await until(arrived, name + ' after a reload'); await settle(200);
          assert.ok(Math.abs(await place() - left) <= 3, name + ': a reload keeps the place: expected ' + left + ', got ' + await place());
          // A reader who has gone on while the record was on its way is left where they are.
          await open(hash); await settle(50); assert.equal(await evaluate(arrived), false, name + ': the record is late.');
          await evaluate("document.body.dispatchEvent(new Event('wheel', { bubbles: true })); scrollBy(0, -40)"); await settle();
          const at = await place(); await until(arrived, name + ' for a reader who scrolls'); await settle(200);
          assert.ok(Math.abs(await place() - at) <= 3, name + ': the record does not move a reader who has scrolled: expected ' + at + ', got ' + await place());
        });
      }
      // A case chosen after a reload is an arrival like any other.
      await open('#historical-case'); await until(visible('period-result'), 'the case'); await evaluate('scrollTo(0, 700)'); await settle(100); await reload();
      await until(visible('period-result'), 'the case again'); await settle(500); assert.ok(Math.abs(await place() - 700) <= 3);
      await evaluate("(select => { select.value = 'one-week'; select.dispatchEvent(new Event('change', { bubbles: true })); })(document.getElementById('period-case'))");
      await until("document.getElementById('period-title').textContent.includes('1375090') && " + visible('period-result'), 'the chosen case'); await settle(100);
      assert.ok(await evaluate("(top => top >= 0 && top < 260)(document.getElementById('historical-case').getBoundingClientRect().top)"), 'The chosen case is in view.');
      // A page of text with a link to one of its sections.
      await navigate(base + 'methods.html?visit=' + ++visit + '#lending', { startup: false }); await settle(100);
      await evaluate('scrollTo(0, 4000)'); await settle(100); await reload({ startup: false }); await settle(200);
      assert.ok(Math.abs(await place() - 4000) <= 3, 'Methods keeps the place at ' + width + 'px: got ' + await place());
    }
    // The browser's own words for a failure are for developers.
    for (const answer of ["Promise.reject(new TypeError('Failed to fetch'))", "Promise.resolve(new Response('<!doctype html><title>Sign in</title>'))"]) {
      for (const { hash, arrived, status, retry, failed } of PANELS) {
        await during(`{ const read = fetch; window.fetch = (...request) => window.connected ? read(...request) : ${answer}; }`, async () => {
          await open(hash); await until(`/could not/.test(document.getElementById('${status}').textContent)`, hash + ' to fail');
          assert.equal(await evaluate(`document.getElementById('${status}').textContent`), failed);
          if (!retry) return;
          await evaluate(`window.connected = true; document.getElementById('${retry}').click()`); await until(arrived, hash + ' after another try');
        });
      }
    }
  } finally {
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
    await evaluate(`(state => { const [local, session] = JSON.parse(state); for (const [store, entries] of [[localStorage, local], [sessionStorage, session]]) { store.clear(); for (const [key, value] of entries) store.setItem(key, value); } })(${JSON.stringify(before)})`);
  }
  console.log('PASS: a late record brings its reader to it, unless they have gone on or a reload is taking them back, and a failure to read it is told in the site’s own words');
}

// Live readings that fail. Nothing leaves the computer: the page answers every request to a provider itself.
const answer = body => `(request => Promise.resolve(new Response(JSON.stringify({ jsonrpc: '2.0', id: request.id, ...${body} }))))`;
const block = "{ number: '0x18f5a4d', hash: '0x' + 'a'.repeat(64), timestamp: '0x68f5a4d0' }";
const UNREAD = 'The public data provider sent an answer that could not be read.', BUSY = 'The public data provider is busy (rate limit). Try again later or open a saved snapshot.';
const RECORDED = ' You can also try the recorded example.', ID = ' Check the NFT ID or try the recorded example.';
const READINGS = [
  { name: 'a page in place of the data', reply: "(() => Promise.resolve(new Response('<!doctype html><title>Sign in</title>')))", says: UNREAD, ends: RECORDED },
  { name: 'no connection', reply: "(() => Promise.reject(new TypeError('Failed to fetch')))", says: 'Could not reach the public data provider. Check your connection or open a saved snapshot.', ends: RECORDED },
  { name: 'a busy provider', reply: "(() => Promise.resolve(new Response('', { status: 429 })))", says: BUSY, ends: RECORDED },
  { name: 'another chain', reply: answer(`{ result: request.method === 'eth_chainId' ? '0x2105' : ${block} }`), says: 'The provider is not on the supported Ethereum chain.', ends: RECORDED, position: true },
  { name: 'an ID that does not exist', reply: answer(`(request.method === 'eth_chainId' ? { result: '0x1' } : request.method === 'eth_getBlockByNumber' ? { result: ${block} } : { error: { code: 3, message: 'execution reverted: Invalid token ID' } })`), says: 'Position #1382030 does not exist', ends: ID, position: true },
];

export async function checkFailedReadings({ evaluate, navigate, call, base }) {
  const before = await evaluate('JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])');
  try {
    for (const [width, height, mobile] of [[390, 844, true], [1280, 800, false]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      for (const [index, { name, reply, says, ends, position }] of READINGS.entries()) {
        const { identifier } = await call('Page.addScriptToEvaluateOnNewDocument', { source: `{ const read = fetch, reply = ${reply}; window.fetch = (url, options) => new URL(url, location).origin === location.origin ? read(url, options) : reply(JSON.parse(options.body)); }` });
        try {
          for (const lab of position ? ['position'] : ['position', 'pool']) {
            await evaluate('localStorage.clear(); sessionStorage.clear()');
            await navigate(base + `liquidity.html?reading=${width}-${index}-${lab}#${lab}-lab`);
            if (lab === 'position') await evaluate("(field => { field.value = '1382030'; field.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('position-id'))");
            await evaluate(`document.getElementById('${lab}-fetch').click()`);
            let status; for (let tries = 0; tries < 200; tries++) { status = await evaluate(`(e => [e.textContent, document.getElementById('${lab}-fetch').disabled, document.documentElement.scrollWidth <= innerWidth])(document.getElementById('${lab}-fetch-status'))`); if (!status[1]) break; await evaluate('new Promise(resolve => setTimeout(resolve, 25))'); }
            const label = `${lab}, ${name}, ${width}px: ${status[0]}`;
            assert.equal(status[1], false, label + ' The button is back.'); assert.equal(status[2], true, label + ' It fits.');
            if (says.endsWith('.')) assert.equal(status[0], says + (lab === 'position' ? ends : ''), label);
            else assert.ok(status[0].startsWith(says) && status[0].endsWith(ends), label);
          }
        } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier }); }
      }
    }
  } finally {
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
    await evaluate(`(state => { const [local, session] = JSON.parse(state); for (const [store, entries] of [[localStorage, local], [sessionStorage, session]]) { store.clear(); for (const [key, value] of entries) store.setItem(key, value); } })(${JSON.stringify(before)})`);
  }
  console.log('PASS: a live reading that fails sends the reader to the NFT ID only when the ID can be the cause, and always gives the button back');
}

// Each message in the v2 and v3 snapshot panels stands under the button it answers, where the reader is looking. The button is
// pressed in the middle of the screen, and nothing scrolls after that. (Nearer the bottom, a long message in a wide
// font starts on the screen and ends below it.)
const OTHER_FILE = "new File(['{\"kind\":\"notes\"}'], 'notes.json', { type: 'application/json' })";
const UNREACHED = 'Could not reach the public data provider. Check your connection or open a saved snapshot.';
const PRESSED = [
  { lab: 'position', example: 'position-example-fees', reading: 'Reading a finalized Ethereum block…', unreached: UNREACHED + RECORDED, unread: 'The recorded position could not be loaded.', other: 'This file is not a supported Ethereum Uniswap v3 WETH/USDC position snapshot.' + RECORDED },
  { lab: 'pool', example: 'pool-example', reading: 'Reading a finalized Ethereum block and checking the pool…', unreached: UNREACHED, unread: 'The recorded example could not be loaded.', other: 'This file is not a supported Ethereum Uniswap v2 WETH/USDC snapshot.' },
].flatMap(({ lab, example, reading, unreached, unread, other }) => [
  { lab, name: 'a reading on its way', provider: '(() => new Promise(() => {}))', button: lab + '-fetch', place: lab + '-fetch-status', says: reading, busy: true },
  { lab, name: 'a reading that fails', button: lab + '-fetch', place: lab + '-fetch-status', says: unreached },
  { lab, name: 'an example that fails', button: example, place: lab + '-example-status', says: unread },
  { lab, name: 'a file of another kind', button: lab + '-file', place: lab + '-example-status', says: other },
]);
export async function checkSnapshotMessages({ evaluate, navigate, call, base }) {
  await navigate(base + 'liquidity.html');
  const before = await evaluate('JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])');
  try {
    for (const [width, height, mobile] of [[390, 844, true], [390, 664, true], [360, 640, true], [320, 568, true], [1280, 800, false]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      for (const [index, { lab, name, provider = "(() => Promise.reject(new TypeError('Failed to fetch')))", button, place, says, busy = false }] of PRESSED.entries()) {
        const { identifier } = await call('Page.addScriptToEvaluateOnNewDocument', { source: `{ const read = fetch, reply = ${provider}; window.fetch = (url, options) => { const to = new URL(url, location); return to.origin !== location.origin ? reply() : to.pathname.includes('/examples/') ? Promise.reject(new TypeError('Failed to fetch')) : read(url, options); }; }` });
        try {
          await evaluate('localStorage.clear(); sessionStorage.clear()');
          await navigate(base + `liquidity.html?message=${width}-${height}-${index}#${lab}-lab`);
          // A message from an earlier press is gone once another button answers.
          await evaluate(`{ const field = document.getElementById('position-id'); field.value = '37'; field.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('${lab}-${button === lab + '-fetch' ? 'example' : 'fetch'}').click(); }`);
          const settle = () => evaluate(`new Promise(resolve => { const look = tries => document.getElementById('${lab}-lab').getAttribute('aria-busy') === 'false' || !tries ? resolve() : setTimeout(look, 20, tries - 1); look(100); })`);
          await settle(); assert.match(await evaluate(snapshotMessage(lab + '-lab')), /^(position|pool)-(fetch|example)-status: /);
          const pressed = await evaluate(`new Promise(resolve => {
            const control = document.getElementById('${button}'), seen = control.closest('label') ?? control;
            const inView = () => { const { top, bottom } = seen.getBoundingClientRect(); return top > document.querySelector('header').getBoundingClientRect().bottom && bottom <= innerHeight; };
            seen.scrollIntoView({ block: 'center', behavior: 'instant' });
            requestAnimationFrame(() => requestAnimationFrame(() => {
              const pressed = { inView: inView(), bottom: (seen.closest('.pool-buttons') ?? seen).getBoundingClientRect().bottom };
              if (control.type === 'file') { const files = new DataTransfer(); files.items.add(${OTHER_FILE}); control.files = files.files; control.dispatchEvent(new Event('change', { bubbles: true })); }
              else { document.getElementById('position-id').value = '1382030'; control.click(); }
              resolve(pressed);
            }));
          })`);
          if (busy) await evaluate('new Promise(resolve => setTimeout(resolve, 100))'); else await settle();
          const label = `${lab}, ${name} at ${width}x${height}`;
          assert.equal(await evaluate(snapshotMessage(lab + '-lab')), place + ': ' + says, label);
          const { button: rest, top, bottom, header, fits, red } = await evaluate(`(message => ({ button: (control => control.closest('.pool-buttons') ?? control)(document.getElementById('${button}')).getBoundingClientRect().bottom, top: message.top, bottom: message.bottom, header: document.querySelector('header').getBoundingClientRect().bottom, fits: document.documentElement.scrollWidth <= innerWidth, red: getComputedStyle(document.getElementById('${place}')).color !== getComputedStyle(document.getElementById('${lab}-status')).color }))(document.getElementById('${place}').getBoundingClientRect())`);
          assert.equal(pressed.inView, true, label + ': the button is on the screen.'); assert.ok(Math.abs(rest - pressed.bottom) <= 2, `${label}: the button moves from ${pressed.bottom} to ${rest}.`);
          assert.ok(top >= header && Math.floor(bottom) <= height, `${label}: the message is on the screen, not at ${top}–${bottom}.`);
          assert.ok(top - rest <= 30, `${label}: the message is ${top - rest}px below its button, or the row of them.`); assert.equal(fits, true, label + ' fits.');
          assert.equal(red, !busy, label + ': an error, and only an error, has its own color.');
        } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier }); }
      }
    }
  } finally {
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
    await evaluate(`(state => { const [local, session] = JSON.parse(state); for (const [store, entries] of [[localStorage, local], [sessionStorage, session]]) { store.clear(); for (const [key, value] of entries) store.setItem(key, value); } })(${JSON.stringify(before)})`);
  }
  console.log('PASS: every message in the v2 and v3 snapshot panels stands on the screen, right under the button it answers, on phones and desktop');
}
