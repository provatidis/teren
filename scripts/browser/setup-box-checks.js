import assert from 'node:assert/strict';

// On a wide screen a lab's setup scrolls inside its own card. While something waits below, the card's foot says so.
export async function checkSetupBoxes({ evaluate, navigate, call, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const boxes = [['liquidity.html#range-lab', '#cl-setup-details'], ['liquidity.html#lp-lab', '#scenario-controls'], ['lending.html#experiment', '.loan-layout > :first-child'], ['lending.html#loops', '.loop-layout > :first-child']];
  // Still means the same place five times in a row. A press is a smooth scroll that starts a moment later, so wait for it to start first.
  const still = "const nap = () => new Promise(resolve => setTimeout(resolve, 50)), place = () => card.scrollTop + '/' + card.scrollHeight;"
    + " const still = async () => { let last = null, same = 0; for (let i = 0; i < 100 && same < 4; i++) { await nap(); const now = place(); same = now === last ? same + 1 : 0; last = now; } };"
    + " const press = async () => { const from = place(); button.click(); for (let i = 0; i < 100 && place() === from; i++) await nap(); await still(); };";
  const at = selector => `const card = document.querySelector('${selector}'), foot = card.querySelector('.more-settings'), button = foot.firstElementChild; ${still}`;
  const run = (selector, code) => evaluate(`(async () => { ${at(selector)} ${code} })()`);
  const SEEN = `const a = card.getBoundingClientRect(), b = button.getBoundingClientRect(), left = card.scrollHeight - card.clientHeight - card.scrollTop;
    const from = a.left + card.clientLeft, to = from + card.clientWidth; // a scrollbar that stays in view stands beside the foot
    return { left, shown: !foot.hidden, off: foot.hidden ? 0 : Math.max(Math.abs(b.bottom - a.bottom), Math.abs(b.left - from), Math.abs(b.right - to)), high: b.height, sideways: card.scrollWidth - card.clientWidth }`;
  await navigate(base + 'about.html');
  const saved = await evaluate('Object.entries(localStorage)'); await evaluate('localStorage.clear()');
  try {
    let waiting = 0;
    for (const [width, height] of [[1280, 720], [1440, 900], [768, 1024], [1280, 1700]]) for (const [address, selector] of boxes) {
      const where = `${address} at ${width}×${height}`; await size(width, height); await navigate(base + 'about.html'); await navigate(base + address);
      await run(selector, "card.scrollIntoView({ block: 'start', behavior: 'instant' }); await still();");
      const first = await run(selector, SEEN); assert.equal(first.shown, first.left >= 24, where + ': the foot shows when something waits below'); assert.equal(first.sideways, 0, where);
      if (height === 1700) { assert.equal(first.shown, false, where + ': a card that fits needs no foot'); continue; }
      let presses = 0;
      for (let seen = first; seen.shown; seen = await run(selector, SEEN)) {
        assert.ok(seen.off <= 1.5 && seen.high >= 44, `${where}: the foot lies along the edge of the card, now ${seen.off}px off`);
        await run(selector, 'await press();'); assert.ok(++presses <= 3, where + ': a few presses reach the end');
      }
      if (presses) waiting++; assert.ok((await run(selector, SEEN)).left < 24, where + ': it leaves at the end');
    }
    assert.ok(waiting >= 9, 'The setups are taller than most of these windows, now ' + waiting);
    // The fees of the price-range lab, which nobody could see: one press reaches their fold, opening it brings the foot back, and another press shows the rest.
    await size(1280, 800); await navigate(base + 'about.html'); await navigate(base + boxes[0][0]);
    const inside = id => run(boxes[0][1], `const a = card.getBoundingClientRect(), b = document.${id}.getBoundingClientRect(); return b.top >= a.top && b.bottom <= a.bottom - (foot.hidden ? 0 : 44)`);
    assert.equal(await inside("querySelector('#cl-fee-details > summary')"), false); await run(boxes[0][1], 'await press();'); assert.equal(await inside("querySelector('#cl-fee-details > summary')"), true);
    await run(boxes[0][1], "document.querySelector('#cl-fee-details > summary').click(); await still();"); assert.equal((await run(boxes[0][1], SEEN)).shown, true, 'The open fold goes on below');
    await run(boxes[0][1], 'await press();'); assert.equal(await inside("getElementById('cl-fees')"), true);
    // Each field that gets the focus stands clear of the foot, and a pointer meets the fields through its fade.
    const covered = await run(boxes[0][1], `card.scrollTop = 0; await still(); const wrong = []; for (const field of card.querySelectorAll('input, select, summary, [data-range-width]')) { if (!field.checkVisibility()) continue; field.focus(); await still();
      const b = field.getBoundingClientRect(), top = foot.hidden ? card.getBoundingClientRect().bottom : button.getBoundingClientRect().top; if (b.bottom > top + 1) wrong.push(field.id || field.textContent.trim()); else if (!field.contains(document.elementFromPoint(b.left + b.width / 2, b.bottom - 3))) wrong.push('no click on ' + (field.id || field.textContent.trim())); } return wrong`);
    assert.deepEqual(covered, []);
    // A phone shows the whole setup, so it has no foot.
    await size(390, 844); await navigate(base + 'about.html'); await navigate(base + boxes[0][0]); assert.equal((await run(boxes[0][1], SEEN)).shown, false);
    console.log('PASS: a setup taller than the window says at its foot that more settings wait below, one press after another reaches them all, and no field is covered');
  } finally {
    await evaluate(`localStorage.clear(); for (const [key, value] of ${JSON.stringify(saved)}) localStorage.setItem(key, value)`);
    await size(1440, 1100);
  }
}
