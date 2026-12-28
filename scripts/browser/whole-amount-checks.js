import assert from 'node:assert/strict';

// An amount stands on one line. Between a zoomed phone and a laptop, two tables and the recorded fees once broke theirs: "$3,535.5" over "3".
const PAGES = [['liquidity.html#lp-lab', 'scenario'], ['liquidity.html#range-lab', 'cl'], ['break-even-fees', 'comparison'], ['impermanent-loss', null]];
const WIDTHS = [[344, 745], [360, 780], [375, 667], [380, 800], [390, 844], [430, 932], [600, 960], [751, 1024], [768, 1024], [834, 1194], [900, 1100], [1024, 768]];
const BROKEN = `(() => {
  const broken = [], text = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT), range = document.createRange();
  for (let node; (node = text.nextNode());) {
    if (!/\\d/.test(node.data) || !node.parentElement.checkVisibility({ visibilityProperty: true }) || node.parentElement.closest('svg')) continue;
    for (const { 0: amount, index } of node.data.matchAll(/[−+]?\\$?\\d[\\d,]*(?:\\.\\d+)?[%×]?/g)) {
      if (amount.length < 3 || amount.length > 14) continue;
      range.setStart(node, index); range.setEnd(node, index + amount.length);
      const tops = [...range.getClientRects()].filter(rect => rect.width > .5).map(rect => rect.top);
      if (Math.max(...tops) - Math.min(...tops) > 6) broken.push(amount + ' in ' + (node.parentElement.closest('[id]')?.id ?? 'main'));
    }
  }
  return { broken, slides: document.documentElement.scrollWidth - document.documentElement.clientWidth };
})()`;

export async function checkWholeAmounts({ evaluate, navigate, call, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  const until = condition => evaluate(`new Promise((resolve, reject) => { const end = Date.now() + 10000; const check = () => { if (${condition}) resolve(); else if (Date.now() > end) reject(new Error(${JSON.stringify(condition)})); else setTimeout(check, 30); }; check(); })`);
  const faults = [];
  try {
    for (const [page, records] of PAGES) {
      await size(390, 844); await navigate(base + 'about.html'); await navigate(base + page);
      if (!page.includes('#')) { await evaluate("document.getElementById('learn-reveal').click()"); await until("document.getElementById('learn-reveal').hidden || !document.getElementById('learn-reveal').checkVisibility()"); }
      await evaluate("document.querySelectorAll('main details').forEach(part => { part.open = true; })");
      if (records) await until(`document.querySelectorAll('#${records}-fee-context .fee-record-flow').length === 3`);
      for (const [width, height] of WIDTHS) {
        await size(width, height); await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
        const { broken, slides } = await evaluate(BROKEN);
        for (const fault of broken) faults.push(`${page} at ${width}px: ${fault}`);
        if (slides > 0) faults.push(`${page} at ${width}px slides ${slides}px sideways`);
      }
    }
    assert.deepEqual(faults, [], 'Every amount stays on one line, and no page slides sideways');
    // Chrome never ends a line after a plus sign, so ask for the style itself.
    assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('#learn-worked-steps .money-figure'), figure => figure.textContent + ' ' + getComputedStyle(figure).whiteSpace)"), ['+$2,071.07 nowrap']);
    console.log('PASS: amounts in the comparison tables, the recorded fees and the worked steps stay on one line from a small phone to a laptop');
  } finally { await size(1440, 1100); }
}
