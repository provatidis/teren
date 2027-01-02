import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';

// Firefox, and Safari on a Mac, can enlarge the text and leave everything else as it is. Chrome cannot, so the stylesheets' own text sizes are
// enlarged here. The space between things and the widths where the layout changes stay, as they do there, and a limit set in "em" follows the text.
const GROW = `window.growText = (() => { const found = []; const read = rules => { for (const rule of rules) { if (rule.styleSheet) read(rule.styleSheet.cssRules); if (rule.style?.fontSize && /px/.test(rule.style.fontSize)) found.push([rule.style, rule.style.fontSize, rule.style.getPropertyPriority('font-size')]); if (rule.cssRules) read(rule.cssRules); } };
  for (const sheet of document.styleSheets) read(sheet.cssRules); return times => { document.documentElement.style.fontSize = 16 * times + 'px'; for (const [style, size, priority] of found) style.setProperty('font-size', 'calc((' + size + ') * ' + times + ')', priority); }; })(); 1`;

// Pages with a row that once kept its parts side by side however large their text was.
const PAGES = ['price-impact.html', 'pool-share.html', 'pool-balances.html', 'impermanent-loss.html', 'break-even-fees.html', 'liquidity-challenge.html', 'liquidity.html', 'liquidity.html#range-lab', 'liquidity.html#swap-sandbox', 'liquidity.html#follow-fees', 'liquidity.html#inspect', 'yield-inspect.html', 'yield.html'];

export async function checkLargerText({ base, navigate, evaluate, call }) {
  const size = (width, height = 800) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const settled = (checks = 6) => evaluate(`new Promise(resolve => {
    const end = Date.now() + 10000; let before = '', still = 0;
    const check = () => {
      const now = [document.documentElement.scrollHeight, scrollY, document.querySelectorAll('[aria-busy=true]').length, document.body.textContent.length].join();
      still = now === before ? still + 1 : 0; before = now;
      if (still >= ${checks} || Date.now() > end) resolve(); else setTimeout(check, 40);
    };
    check();
  })`);
  const frames = "await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));";
  await navigate(base);
  // A much wider font needs more room than the smallest phones have. In it, a pool's two reserves and the tokens under a bar can reach into the space beside them.
  const usual = await fontWidth(evaluate) < 1.02, widths = usual ? [320, 360, 375, 390, 412, 768, 860, 1024, 1280] : [390, 412, 768, 860, 1024, 1280];
  const rows = ['.tool-menu a', '.tool-more', '.case-navigation a', '.scene-token-heading', '.foundation-fact', '.loss-result', ...(usual ? ['.scene-token-detail', '.reserve-grid'] : [])].join();
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  const name = "(part => (part.id || part.className || part.tagName) + ' “' + part.textContent.trim().slice(0, 24) + '”')";
  for (const page of PAGES) {
    await size(390);
    await navigate(base + page);
    await settled();
    await evaluate(GROW);
    for (const larger of [1.2, 1.5]) {
      await evaluate(`growText(${larger}); 1`);
      for (const width of widths) {
        await size(width);
        const where = ' (' + page + ' at ' + width + 'px, text at ' + larger * 100 + '%)';
        const seen = await evaluate(`(async () => { ${frames} const words = part => { const text = document.createRange(); text.selectNodeContents(part); return text.getBoundingClientRect(); };
          // A name in the lab's menu stays in its button, and an amount in its row.
          const out = [...document.querySelectorAll('${rows}')].filter(part => part.checkVisibility() && words(part).right > part.getBoundingClientRect().right + 1.5).map(${name});
          return { slides: document.documentElement.scrollWidth - document.documentElement.clientWidth, out }; })()`);
        assert.deepEqual(seen, { slides: 0, out: [] }, 'Larger text stays on the page and in its box' + where);
      }
    }
  }
  // Amounts that go under their names do so at every price, so the slider below them stays where it is.
  for (const page of ['pool-balances.html', 'break-even-fees.html']) {
    await size(390);
    await navigate(base + page);
    await settled();
    await evaluate("document.querySelector('#learn-reveal').click()");
    await settled();
    await evaluate(GROW);
    await evaluate('growText(1.5); 1');
    for (const width of [320, 375, 390, 430, 768]) {
      await size(width);
      const tops = await evaluate(`(async () => { const slider = [...document.querySelectorAll('.lesson-scene input[type=range]')].find(part => part.checkVisibility()), tops = new Set(), low = +slider.min, high = +slider.max;
        for (let i = 0; i <= 12; i++) { slider.value = low + (high - low) * i / 12; slider.dispatchEvent(new Event('input', { bubbles: true })); ${frames} tops.add(Math.round(slider.getBoundingClientRect().top + scrollY)); } return [...tops]; })()`);
      assert.equal(tops.length, 1, 'The slider stays in place with larger text (' + page + ' at ' + width + 'px): ' + tops);
    }
  }
  await evaluate(`(([local, session]) => { localStorage.clear(); sessionStorage.clear(); for (const [key, value] of local) localStorage.setItem(key, value); for (const [key, value] of session) sessionStorage.setItem(key, value); })(${JSON.stringify(saved)})`);
  console.log('PASS: with only the text enlarged to 120% and 150%, lessons and labs keep every menu name, label and amount on the page and in its box, and the slider still, on phones and in windows up to 1280px');
}
