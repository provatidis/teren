import { lessonAddress } from '../../public/lib/lesson-pages.js';
import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';

const PAGES = ['', 'one-fall', 'extra-10', 'liquidity.html#lp-lab', 'liquidity.html#range-lab', 'liquidity.html#follow-fees', 'liquidity.html#swap-sandbox',
  'liquidity.html#historical-case=range-return', 'liquidity.html#fee-comparison', 'liquidity.html#position-lab', 'lending.html#experiment',
  'lending.html#borrowing-loops', 'lending.html#lst-loops', 'health-factor', 'impermanent-loss',
  'position-vs-holding', 'yield.html', 'sell-yield-early', 'yield-inspect.html', 'methods.html', 'about.html'];
const SLIDERS = ['home-example-slider', 'fall-slider', 'ten-slider', 'scenario-price-slider', 'cl-explorer', 'fee-flow-other-width', 'price-ratio', 'period-checkpoint', 'comparison-day',
  'loan-slider', 'loan-time-slider', 'lst-days', 'lst-discount', 'applied-slider', 'split-switch'];

// Sliders, menus, typed fields, fold-outs, page edges and landing places follow one rule on every page.
export async function checkControls({ evaluate, navigate, call, base }) {
  const size = (width, height) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
  // Records load after the page does, so wait until nothing on the page has moved for a while.
  const settled = () => evaluate(`new Promise(resolve => {
    const end = Date.now() + 10000; let before = '', still = 0;
    const check = () => {
      const now = [document.documentElement.scrollHeight, scrollY, document.querySelectorAll('input[type=range]').length].join();
      still = now === before ? still + 1 : 0; before = now;
      if (still >= 8 || Date.now() > end) resolve(); else setTimeout(check, 40);
    };
    check();
  })`);
  const open = async page => { await navigate(base + page); await settled(); };
  const openSliders = async page => {
    await open(page);
    if (page === 'position-vs-holding') {
      // A recorded lesson shows its slider once the question is answered or skipped.
      await evaluate("[...document.querySelectorAll('#applied-lesson button, .applied-lesson button')].find(button => button.checkVisibility() && /Not sure/.test(button.textContent))?.click()");
      await settled();
    }
    if (page.endsWith('#lst-loops')) { await evaluate("document.getElementById('lst-view-hold').click()"); await settled(); }
  };
  await navigate(base);
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    await evaluate('localStorage.clear(); sessionStorage.clear()');

    // Home's questions keep clear of the circle that marks the chosen one, also between phone and laptop widths.
    for (const width of [320, 360, 390, 430, 560, 620, 621, 700, 750, 751, 770, 800, 820, 850, 899, 900, 1100, 1366]) {
      await size(width, 844); await open('');
      const gaps = await evaluate(`[...document.querySelectorAll('.home-choose button')].map(button => {
        const mark = getComputedStyle(button, '::after'), box = button.getBoundingClientRect(), range = document.createRange();
        const left = box.right - parseFloat(getComputedStyle(button).borderRightWidth) - parseFloat(mark.right) - parseFloat(mark.width);
        const words = document.createTreeWalker(button, NodeFilter.SHOW_TEXT), ends = [];
        while (words.nextNode()) { range.selectNodeContents(words.currentNode); ends.push(...[...range.getClientRects()].map(rect => rect.right)); }
        return Math.round(left - Math.max(...ends));
      })`);
      assert.ok(gaps.every(gap => gap >= 1), 'Home at ' + width + 'px: a question reaches its circle ' + gaps);
    }
    // The header keeps to the page's edges where it first fits on one row, whatever the font. Only its logo gives way.
    for (const width of [751, 768, 820, 860, 861]) for (const page of ['', 'learn.html', 'lending.html#experiment', 'yield-inspect.html', 'methods.html']) {
      await size(width, 844); await open(page);
      const header = await evaluate(`(() => {
        const right = [...document.querySelectorAll('.topbar a')].filter(link => link.checkVisibility()).map(link => link.getBoundingClientRect().right), logo = document.querySelector('.topbar .brand-logo').getBoundingClientRect();
        return { past: Math.round(Math.max(...right) - (innerWidth - 32)), wide: document.documentElement.scrollWidth - innerWidth, logo: Math.round(logo.width), shape: logo.width / logo.height };
      })()`);
      assert.ok(header.past <= 0 && header.wide <= 0 && header.logo >= 105 && header.logo <= 145 && Math.abs(header.shape - 3.625) < .05, (page || 'Home') + ' at ' + width + 'px: ' + JSON.stringify(header));
    }

    const seen = new Set();
    await size(390, 844);
    for (const page of PAGES) {
      await openSliders(page);
      for (const slider of await evaluate(`[...document.querySelectorAll('input[type=range]')].filter(input => input.checkVisibility()).map(input => {
        const style = getComputedStyle(input);
        return { id: input.id, height: input.getBoundingClientRect().height, look: style.appearance, touch: style.touchAction, border: style.borderTopWidth, fill: style.backgroundColor };
      })`)) {
        seen.add(slider.id);
        assert.ok(slider.height >= 44, slider.id + ' is only ' + slider.height + 'px tall to touch');
        assert.deepEqual([slider.look, slider.touch, slider.border, slider.fill], ['none', 'pan-y', '0px', 'rgba(0, 0, 0, 0)'], slider.id + ' looks like every other slider');
      }
      const rows = await evaluate(`[...document.querySelectorAll('summary')].filter(row => row.checkVisibility())
        .map(row => [row.textContent.trim().slice(0, 40), Math.round(row.getBoundingClientRect().height)])`);
      assert.deepEqual(rows.filter(([, height]) => height < 44), [], 'Fold-out rows on ' + (page || 'Home'));
      // Safari draws its own 22px menu unless the page draws one, and an iPhone zooms in on a field with text under 16px.
      const fields = await evaluate(`({
        menus: [...document.querySelectorAll('select')].map(menu => { const style = getComputedStyle(menu);
          return [menu.id, style.appearance === 'none' && style.backgroundImage !== 'none' && parseFloat(style.minHeight) >= 44]; }),
        text: [...document.querySelectorAll('input:not([type=range], [type=checkbox], [type=radio], [type=file], [type=hidden]), textarea')].map(field => [field.id, parseFloat(getComputedStyle(field).fontSize)]) })`);
      assert.deepEqual(fields.menus.filter(([, drawn]) => !drawn), [], 'Menus on ' + (page || 'Home'));
      assert.deepEqual(fields.text.filter(([, size]) => size < 16), [], 'Typed fields on ' + (page || 'Home'));
      const edges = await evaluate(`['.brand-logo', 'main h1', '.site-footer'].map(name => [...document.querySelectorAll(name)].find(node => node.checkVisibility()))
        .filter(Boolean).map(node => Math.round(node.getBoundingClientRect().left))`);
      assert.deepEqual([...new Set(edges)], [20], 'The logo, title and footer share one edge on ' + (page || 'Home') + ': ' + edges);
      assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false, page);
    }
    assert.deepEqual(SLIDERS.filter(id => !seen.has(id)), [], 'Every kind of slider was measured.');

    // A slider stays on the screen where it was taken: no text above it may grow or shrink while it is dragged,
    // unless the page scrolls along, as it does for the loan's price beside “Repay or add collateral?”.
    // The two liquidity labs keep to this in the site's usual font only; a wider one wraps their returns at some prices.
    const usualFontOnly = await fontWidth(evaluate) < 1.02 ? [] : ['scenario-price-slider', 'cl-explorer'];
    const drift = () => evaluate(`[...document.querySelectorAll('input[type=range]')].filter(input => input.checkVisibility() && !${JSON.stringify(usualFontOnly)}.includes(input.id)).map(input => {
      const low = Number(input.min), high = Number(input.max), was = input.value, places = new Set();
      const put = value => { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); places.add(Math.round(input.getBoundingClientRect().top)); };
      for (let step = 0; step <= 40; step++) put(low + (high - low) * step / 40);
      put(was);
      return [input.id, Math.max(...places) - Math.min(...places)];
    }).filter(([, moved]) => moved > 1)`);
    for (const [width, height] of [[402, 730], [1440, 790]]) {
      await size(width, height);
      for (const page of PAGES) {
        await openSliders(page);
        const cases = page.includes('#historical-case') ? await evaluate("document.getElementById('period-case').options.length") : 1;
        for (let index = 0; index < cases; index++) {
          if (cases > 1) {
            await evaluate(`(picker => { picker.selectedIndex = ${index}; picker.dispatchEvent(new Event('change', { bubbles: true })); })(document.getElementById('period-case'))`);
            await settled();
          }
          assert.deepEqual(await drift(), [], 'Sliders that move while dragged on ' + (page || 'Home') + ' at ' + width + 'px, case ' + (index + 1));
        }
      }
    }
    await size(390, 844);

    // The explanation and the saved list under each lending lab are two cards, not one.
    for (const lab of ['experiment', 'borrowing-loops', 'lst-loops']) {
      await open('lending.html#' + lab);
      const gap = await evaluate(`document.getElementById('saved-experiments').getBoundingClientRect().top
        - [...document.querySelectorAll('.loan-method')].find(card => card.checkVisibility()).getBoundingClientRect().bottom`);
      assert.ok(gap >= 16, lab + ': the last two cards are ' + gap + 'px apart');
    }

    // In a lesson's setup a sentence gets the full width; only a short value sits across from its label.
    for (const lesson of ['split', 'buyers', 'timing', 'exit']) {
      await open(lessonAddress('yield-learn.html#lesson=' + lesson));
      const cramped = await evaluate(`[...document.querySelectorAll('.learn-setup dl > div')].filter(row => row.checkVisibility()).filter(row => {
        const label = row.querySelector('dt').getBoundingClientRect(), value = row.querySelector('dd'), box = value.getBoundingClientRect(), range = document.createRange();
        range.selectNodeContents(value);
        return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size > 1 && box.left > label.left + 1;
      }).map(row => row.textContent)`);
      assert.deepEqual(cramped, [], lesson);
    }

    // Landing on a part of a page leaves no strip of the part before it under the header.
    for (const [page, id] of [['liquidity.html#range-lab', 'range-lab'], ['liquidity.html#historical-case=range-return', 'historical-case'], ['liquidity.html#fee-comparison', 'fee-comparison'],
      ['liquidity.html#swap-sandbox', 'swap-sandbox'], ['liquidity.html#pool-lab', 'pool-lab'], ['liquidity.html#position-lab', 'position-lab'], ['liquidity.html#saved-experiments', 'saved-experiments'], ['lending.html#saved-experiments', 'saved-experiments']]) {
      await open(page);
      const [before, top, header] = await evaluate(`(() => {
        const target = document.getElementById('${id}'), top = target.getBoundingClientRect().top;
        const bottoms = [...document.querySelectorAll('main :is(.card, .button, .tool-menu, .notice, a, summary)')]
          .filter(node => node.checkVisibility() && !target.contains(node) && !node.contains(target) && getComputedStyle(node).position !== 'sticky' && !node.closest('[class*=quick-result]'))
          .map(node => node.getBoundingClientRect().bottom).filter(bottom => bottom <= top + 1);
        return [Math.max(...bottoms), top, document.querySelector('.topbar').getBoundingClientRect().bottom].map(Math.round);
      })()`);
      assert.ok(before <= header + 1, page + ': a strip ends at ' + before + ', under a header that ends at ' + header);
      assert.ok(top >= header, page + ': the part starts at ' + top + ', behind a header that ends at ' + header);
    }
    // The header shrinks as a phone scrolls, and Safari can report that late. The yield pages land right in the
    // first scroll, before the page has heard of it.
    for (const [page, part] of [['yield.html', '.yield-path'], ['yield.html', '#comparison'], ['yield-inspect.html', '.case-navigation']]) {
      await open(page);
      const gap = await evaluate(`(() => { scrollTo(0, 0); return new Promise(resolve => setTimeout(() => {
        const target = document.querySelector('${part}'); target.scrollIntoView({ block: 'start', behavior: 'instant' });
        resolve(Math.round(target.getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().bottom));
      }, 200)); })()`);
      assert.ok(Math.abs(gap - 10) <= 1, page + ' ' + part + ' lands ' + gap + 'px under the header');
    }
  } finally {
    await evaluate(`((local, session) => { localStorage.clear(); sessionStorage.clear(); local.forEach(([key, value]) => localStorage.setItem(key, value)); session.forEach(([key, value]) => sessionStorage.setItem(key, value)); })(...${JSON.stringify(saved)})`);
    await call('Emulation.clearDeviceMetricsOverride');
  }
  console.log('PASS: one slider, menu, fold-out row and page edge everywhere, no field an iPhone zooms in on, Home’s questions clear of their circles at every width, and clean landings');
}
