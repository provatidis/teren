import assert from 'node:assert/strict';
import { fontWidth } from './font-width.js';
import { addExperiment, createExperiment, emptyLibrary, libraryJSON } from '../../public/data/saved-experiments.js';
import { LST_DEFAULTS } from '../../public/models/lst-loop-v2.js';

// One of each kind of page, and every lab: the lessons share their header, list and figures.
const PAGES = ['', 'one-fall', 'extra-10', 'learn', 'break-even-fees', 'concentrated-liquidity', 'position-vs-holding', 'lending-learn', 'health-factor', 'yield-learn', 'liquidity.html#lp-lab',
  'liquidity.html#range-lab', 'liquidity.html#compare-widths', 'liquidity.html#follow-fees', 'liquidity.html#swap-sandbox', 'liquidity.html#example-library',
  'liquidity.html#saved-experiments', 'liquidity.html#historical-case=range-return', 'liquidity.html#fee-comparison', 'liquidity.html#position-lab', 'liquidity.html#pool-lab',
  'lending.html#experiment', 'lending.html#loops', 'lending.html#lst-loops', 'yield.html', 'yield-inspect.html', 'methods.html', 'about.html'];
// Page Zoom leaves the page narrower: 402px is 322px at 125%, 268px at 150% and 201px at 200%, and 360px is 240px and 180px.
const ZOOMED = [[268, 487], [240, 427], [201, 365], [180, 327]], SIZES = [[320, 568], ...ZOOMED];
// The saved list and its comparison are measured with something in them.
const SAVED = libraryJSON([['Market lender', { discount: 35, oracleMode: 'market' }], ['Rates rise in month three', { targetExposure: 8, rateChange: true, laterAPR: 25, changeDay: 90 }]]
  .map(([name, inputs], index) => createExperiment({ model: 'lst-loop-v2', inputs: { ...LST_DEFAULTS, ...inputs } }, name, 'Does it last?', { id: '00000000-0000-4000-8000-00000000000' + index, now: '2026-12-26T12:00:00.000Z' })).reduce(addExperiment, emptyLibrary()));
// What a press or a slider at its end brings up: the widest amounts and the figures behind an answer. "=max" moves a slider.
const STEPS = [['', '#home-example-slider=max'], ['one-fall', '#fall-slider=max'], ['extra-10', '#ten-slider=max'], ['pool-share', '#learn-reveal', '#foundation-later-show'], ['pool-balances', '#learn-reveal'], ['impermanent-loss', '#learn-reveal'],
  ['break-even-fees', '#learn-reveal'], ['liquidity-challenge', '#liquidity-task-price=max'], ['out-of-range', '#manage-reveal', '#manage-applications input[value=far-ahead]', '#manage-check'],
  ['position-vs-holding', '#applied-reveal', '#applied-applications input[value=catches]', '#applied-check'], ['repay-or-add-collateral', '#response-budget=max'], ['unwind-a-loop', '#loop-flow-next', '#loop-flow-next'],
  ['pt-and-yt', '#yl-reveal'], ['liquidity.html#follow-fees', '#fee-flow-add', '#width-price-slider=max'], ['liquidity.html#compare-widths', '#width-price-slider=max'],
  ['lending.html#experiment', '#loan-after-slider=max'], ['lending.html#loops', '#loop-compare-toggle'], ['lending.html#lst-loops', '#lst-view-hold'], ['lending.html#lst-loops', '#lst-view-exit'],
  ['liquidity.html#swap-sandbox', '#lp-tab', '#deposit-button'], ['yield.html', '#split-mode-exit'],
  ['wsteth-discount', '#lend-reveal', '#lend-application-choices input[value=boundary]', '#lend-check'],
  ['borrowing', '#lend-reveal', '#lend-application-choices input[value=liquidatable]', '#lend-check'],
  ['loop-price-fall', '#lend-reveal', '#stress-price=max'],
  ['lending.html#saved-experiments', '[data-compare-id]:not(:checked)', '[data-compare-id]:not(:checked)', '#experiments-compare']];

// The page's width past the screen, text too small to read, text past its own box or cut off, words and amounts split over two lines, and text drawn over other text.
const measure = skipped => `(() => {
  const screen = document.documentElement.clientWidth, items = [], past = [], split = [], over = [], small = [];
  const name = element => (element.id ? '#' + element.id : element.tagName.toLowerCase()) + ' "' + element.textContent.trim().slice(0, 30) + '"';
  for (const element of document.querySelectorAll('body *')) {
    const pieces = [...element.childNodes].filter(node => node.nodeType === 3 && node.data.trim());
    if (!pieces.length || !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || element.closest('${skipped}')) continue;
    const rects = pieces.flatMap(node => { const range = document.createRange(); range.selectNodeContents(node); return [...range.getClientRects()]; }).filter(rect => rect.width > 1 && rect.height > 1);
    let clipped = false, scrolls = false, cut = Infinity, layer = null;
    for (let box = element; box && box !== document.body; box = box.parentElement) {
      const style = getComputedStyle(box), rect = box.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1 || style.clip !== 'auto') clipped = true;
      if (/auto|scroll/.test(style.overflowX)) scrolls = true;
      if (/hidden|clip/.test(style.overflowX)) cut = Math.min(cut, rect.right);
      if (/sticky|fixed/.test(style.position)) layer ??= box;
    }
    if (clipped || !rects.length) continue;
    items.push({ element, rects, layer });
    if (parseFloat(getComputedStyle(element).fontSize) < 10) small.push(name(element));
    const box = (element.closest('button,a,summary,td,dd,dt,label') ?? element).getBoundingClientRect();
    if (!scrolls && Math.max(...rects.map(rect => rect.right)) > Math.min(screen + 1, cut + 1, box.right + 1.5)) past.push(name(element));
    for (const node of pieces) for (const { 0: word, index } of node.data.matchAll(/[+−]?[$]?[\\p{L}\\p{N}](?:[\\p{L}\\p{N}.,’]*[\\p{L}\\p{N}])?%?/gu)) {
      const range = document.createRange(); range.setStart(node, index); range.setEnd(node, index + word.length);
      // Only addresses and transaction names are longer than this, and those may break.
      if (word.length <= 15 && new Set([...range.getClientRects()].filter(rect => rect.width).map(rect => Math.round(rect.top))).size > 1) split.push(word + ' in ' + name(element));
    }
  }
  // The header and a lab's short result stay above the page as it scrolls, so their text is compared with their own only.
  items.forEach((first, index) => items.slice(index + 1).forEach(second => {
    if (first.layer !== second.layer || first.element.contains(second.element) || second.element.contains(first.element)) return;
    if (first.rects.some(a => second.rects.some(b => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 5))) over.push(name(first.element) + ' over ' + name(second.element));
  }));
  return { slides: document.documentElement.scrollWidth - screen, past, split, over, small };
})()`;
// A chart's own labels count only where text is drawn over text: they are small by design, and screen readers skip them.
const MEASURE = measure('[aria-hidden=true],.sr-only,.skip-link,svg,select'), DRAWN = measure('.sr-only,.skip-link,select');
// Text that reaches the edge of the box drawn round it, and text under a button or a field.
const BOXES = `(() => {
  const edge = [], under = [], out = [], name = element => (element.id ? '#' + element.id : element.tagName.toLowerCase()) + ' "' + element.textContent.trim().slice(0, 30) + '"';
  const layer = element => { for (; element && element !== document.body; element = element.parentElement) if (/sticky|fixed/.test(getComputedStyle(element).position)) return element; return null; };
  const controls = [...document.querySelectorAll('button,input:not([type=range]),select')].filter(element => element.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map(element => ({ element, rect: element.getBoundingClientRect(), layer: layer(element) }));
  const framed = style => parseFloat(style.borderLeftWidth) && parseFloat(style.borderRightWidth) && style.borderRightStyle !== 'none' && style.borderRightColor !== 'rgba(0, 0, 0, 0)';
  for (const element of document.querySelectorAll('body *')) {
    if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || element.closest('.sr-only,.skip-link,svg,option')) continue;
    const style = getComputedStyle(element);
    if ((framed(style) || element.tagName === 'BUTTON') && style.position !== 'absolute') {
      let card = element.parentElement; while (card && getComputedStyle(card).overflowX === 'visible' && !framed(getComputedStyle(card))) card = card.parentElement;
      const box = element.getBoundingClientRect(), around = card?.getBoundingClientRect();
      if (around && getComputedStyle(card).overflowX === 'visible' && (box.right > around.right + .6 || box.left < around.left - .6)) out.push(name(element));
    }
    const pieces = [...element.childNodes].filter(node => node.nodeType === 3 && node.data.trim());
    if (!pieces.length || element.closest('select')) continue;
    const rects = pieces.flatMap(node => { const range = document.createRange(); range.selectNodeContents(node); return [...range.getClientRects()]; }).filter(rect => rect.width > 1 && rect.height > 1);
    const boxes = []; for (let box = element; box && box !== document.body; box = box.parentElement) boxes.push({ rect: box.getBoundingClientRect(), style: getComputedStyle(box) });
    if (!rects.length || boxes.some(({ rect, style }) => rect.width <= 1 || rect.height <= 1 || style.clip !== 'auto')) continue;
    const drawn = boxes.find(({ style }) => /auto|scroll/.test(style.overflowX) || (parseFloat(style.borderLeftWidth) && parseFloat(style.borderRightWidth) && style.borderRightStyle !== 'none'));
    if (drawn && !/auto|scroll/.test(drawn.style.overflowX) && (Math.max(...rects.map(rect => rect.right)) > drawn.rect.right - 1.5 || Math.min(...rects.map(rect => rect.left)) < drawn.rect.left + 1)) edge.push(name(element));
    const own = layer(element);
    for (const control of controls) if (control.layer === own && !control.element.contains(element) && !element.contains(control.element)
      && rects.some(rect => Math.min(rect.right, control.rect.right) - Math.max(rect.left, control.rect.left) > 2 && Math.min(rect.bottom, control.rect.bottom) - Math.max(rect.top, control.rect.top) > 5)) under.push(name(element) + ' under ' + name(control.element));
  }
  return { edge, under, out };
})()`;
const HEADER = `(() => {
  const box = element => { const rect = element.getBoundingClientRect(); return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom, height: rect.height }; };
  const all = selector => [...document.querySelectorAll('.topbar ' + selector)].filter(element => element.checkVisibility()).map(box);
  return { screen: document.documentElement.clientWidth, header: box(document.querySelector('.topbar')), logo: all('.brand-logo')[0], topics: all(':is(.topic-nav a, .topic-current)'), modes: all('.product-nav a') };
})()`;

// Someone who zooms the page on a phone still gets a page that fits: nothing slides sideways, and no text covers other text.
export async function checkZoomedPhone({ evaluate, navigate, call, base }) {
  const size = async (width, height) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
  };
  // Records load after the page does, so wait until nothing on the page has changed for a while.
  const settled = (checks = 6) => evaluate(`new Promise(resolve => {
    const end = Date.now() + 10000; let before = '', still = 0;
    const check = () => {
      const now = [document.documentElement.scrollHeight, scrollY, document.querySelectorAll('[aria-busy=true]').length, document.body.textContent.length].join();
      still = now === before ? still + 1 : 0; before = now;
      if (still >= ${checks} || Date.now() > end) resolve(); else setTimeout(check, 40);
    };
    check();
  })`);
  // Learn opens the lesson someone left, so what is saved is put aside while this runs.
  await navigate(base);
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  await evaluate(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem('degenerator-experiments-v1', ${JSON.stringify(SAVED)})`);
  const usualFont = await fontWidth(evaluate) < 1.02;
  // Every page at fault is named in one run: another computer's font can't be tried here.
  const faults = [];
  const need = (met, message) => { if (!met) faults.push(message); };
  for (const [page, ...presses] of [...PAGES.map(page => [page]), ...STEPS]) {
    await size(390, 730);
    await navigate(base + page);
    await settled();
    for (const press of presses) {
      const [, selector, end] = press.match(/^(.*?)(?:=(max|min))?$/);
      assert.ok(await evaluate(`(() => {
        const control = [...document.querySelectorAll('${selector}')].find(element => element.checkVisibility() && !element.disabled);
        if (control && ${!!end}) { control.value = control.${end}; control.dispatchEvent(new Event('input', { bubbles: true })); } else control?.click();
        return !!control;
      })()`), page + ' has ' + selector);
      await settled(3);
    }
    // First as the page opens, then with every fold-out open.
    for (const opened of [false, true]) {
      if (opened) await evaluate("document.querySelectorAll('details').forEach(details => { details.open = true; })");
      for (const [width, height] of SIZES) {
        await size(width, height);
        await settled(3);
        const seen = await evaluate(MEASURE), where = ' (' + [page || 'home', ...presses].join(' ') + ' at ' + width + 'px' + (opened ? ', fold-outs open' : '') + ')';
        need(seen.slides <= 0, 'The page slides sideways' + where + ': ' + seen.slides + 'px ' + seen.past);
        need(!seen.small.length, 'Text is too small to read' + where + ': ' + seen.small);
        if (usualFont || !opened) need(!seen.over.length, 'Text is drawn over other text' + where + ': ' + seen.over);
        // The evidence in the fold-outs has addresses and exact token amounts, which may break. Dollars and percentages may not.
        const split = opened ? seen.split.filter(word => /^[+−]?\$|^[^ ]*%/.test(word)) : seen.split;
        if (!usualFont) continue;
        need(!seen.past.length, 'Text runs past its own box' + where + ': ' + seen.past);
        need(!split.length, 'A word or amount is split over two lines' + where + ': ' + split);
        const { edge, under, out } = await evaluate(BOXES), labels = (await evaluate(DRAWN)).over;
        need(!edge.length, 'Text touches the edge of its box' + where + ': ' + edge);
        need(!out.length, 'A box sticks out of its card' + where + ': ' + out);
        need(!under.length, 'Text is under a control' + where + ': ' + under);
        need(!labels.length, 'Text is drawn over a chart’s label' + where + ': ' + labels);
      }
    }
  }
  assert.ok(!faults.length, 'Every page fits when zoomed. ' + faults.length + ' faults:\n' + faults.join('\n'));

  // Zoomed, the topics take a row of their own under the logo, and only the modes stay while the page scrolls.
  // 312px is the narrowest page that keeps them beside it. A wider font needs a little more room, and may not have it at 320px.
  for (const [page, modes] of [['break-even-fees', 3], ['liquidity.html#range-lab', 3], ['lending.html#experiment', 2], ['yield.html', 3], ['about.html', 0]]) {
    await navigate(base + page);
    await settled();
    for (const [width, height, rows] of [...ZOOMED.map(zoomed => [...zoomed, true]), [usualFont ? 312 : 320, 568, usualFont ? false : null], [390, 730, false]]) {
      await size(width, height);
      await evaluate("scrollTo({ top: 0, behavior: 'instant' })");
      const top = await evaluate(HEADER), where = ' (' + page + ' at ' + width + 'px)';
      assert.deepEqual([top.topics.length, top.modes.length], [3, modes], 'Every topic and mode shows' + where);
      for (const link of [...top.topics, ...top.modes]) {
        assert.ok(link.left >= 0 && link.right <= top.screen, 'A menu link is whole on the screen' + where + ': ' + JSON.stringify(link));
        assert.ok(link.height >= 43.5, 'A menu link is tall enough to touch' + where + ': ' + link.height);
      }
      if (rows !== null) assert.equal(top.topics[0].top >= top.logo.bottom, rows, (rows ? 'The topics sit under the logo' : 'The topics stay beside the logo') + where);
      await evaluate("scrollTo({ top: 600, behavior: 'instant' })");
      await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
      const down = await evaluate(HEADER), kept = modes ? down.modes : down.topics;
      assert.ok(kept.every(link => link.top >= -1 && link.bottom <= down.header.bottom), 'The last row stays in view' + where + ': ' + JSON.stringify(kept[0]));
      assert.ok(down.header.bottom <= 72, 'The header leaves the page room' + where + ': ' + down.header.bottom);
      if (modes) assert.ok(down.topics.every(link => link.bottom <= 1), 'The topics scroll away' + where + ': ' + JSON.stringify(down.topics[0]));
    }
  }
  // Firefox can enlarge the text and nothing else, so here the header's own text is enlarged. What no longer fits beside the rest goes to the next
  // row, whole on the page and clear of everything else, and once the page scrolls only the last row stays.
  for (const page of ['', 'liquidity.html#range-lab', 'lending.html#experiment', 'yield-inspect.html', 'about.html']) {
    await size(390, 730);
    await navigate(base + page);
    await settled();
    await evaluate("(() => { window.headerText = [document.querySelector('.topbar'), ...document.querySelectorAll('.topbar *')]; })()");
    for (const larger of [1.2, 1.5, 2]) {
      for (const width of [320, 360, 375, 390, 430, 600, 768, 900, 1024]) {
        // Low enough for the shortest page to scroll.
        await size(width, 400);
        // The stylesheet has other sizes at other widths, so they are read again before the text is enlarged.
        await evaluate(`scrollTo({ top: 0, behavior: 'instant' }); for (const part of headerText) part.style.fontSize = ''; for (const [part, size] of headerText.map(part => [part, parseFloat(getComputedStyle(part).fontSize)])) part.style.fontSize = size * ${larger} + 'px';`);
        await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))');
        const where = ' (' + (page || 'home') + ' at ' + width + 'px, text at ' + larger * 100 + '%)';
        const seen = await evaluate(`(() => { const bar = document.querySelector('.topbar'), parts = [...bar.querySelectorAll('.brand-logo, a:not(.brand), .topic-current')].filter(part => part.checkVisibility()).map(part => part.getBoundingClientRect()), screen = document.documentElement.clientWidth;
          const past = parts.filter(part => part.left < 0 || part.right > screen + .5).length, over = parts.filter((a, i) => parts.slice(i + 1).some(b => Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1)).length;
          const words = [...bar.querySelectorAll('a:not(.brand), .topic-current')].filter(part => part.checkVisibility() && (() => { const text = document.createRange(); text.selectNodeContents(part); return text.getBoundingClientRect().right > part.getBoundingClientRect().right + .6; })()).length;
          return { past, over, words, bottom: parts.every(part => part.bottom <= bar.getBoundingClientRect().bottom) }; })()`);
        assert.deepEqual(seen, { past: 0, over: 0, words: 0, bottom: true }, 'The menu fits' + where);
        if (!page) continue;
        await evaluate("scrollTo({ top: 600, behavior: 'instant' })");
        await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
        const kept = await evaluate(`(() => { const bar = document.querySelector('.topbar'), rows = [...bar.querySelectorAll('.brand, .topic-nav, .site-nav')].map(row => row.getBoundingClientRect()), last = rows.at(-1); return { shown: last.top >= -1 && last.bottom <= bar.getBoundingClientRect().bottom, gone: rows.every(row => row.bottom <= 1 || row.bottom > last.top + 1) }; })()`);
        assert.deepEqual(kept, { shown: true, gone: true }, 'Only the last row stays' + where);
        // With the keyboard on a link of a row that scrolled away, that row comes back.
        const focused = await evaluate(`(async () => { const link = document.querySelector('.topic-nav a'); link.focus({ preventScroll: true }); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); const { top } = link.getBoundingClientRect(), visible = link.matches(':focus-visible'); link.blur(); return { visible, whole: top >= 0 }; })()`);
        assert.deepEqual(focused, { visible: true, whole: true }, 'The keyboard brings the topics back' + where);
      }
    }
  }
  await evaluate(`(([local, session]) => { localStorage.clear(); sessionStorage.clear(); for (const [key, value] of local) localStorage.setItem(key, value); for (const [key, value] of session) sessionStorage.setItem(key, value); })(${JSON.stringify(saved)})`);
  console.log('PASS: every kind of page zoomed to 150% and 200% on a phone, as it opens and after a press, with no sideways sliding, cut text, split amounts, text over text or text over the edge of its box, and its menu whole, touchable and compact, with its text enlarged to 200% too');
}
