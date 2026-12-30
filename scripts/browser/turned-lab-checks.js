import assert from 'node:assert/strict';

// On its side a large phone gets the wide arrangement. The others keep the phone's: an iPhone 17 in Safari is 750px wide.
// A tablet keeps the wide one: these are an iPad’s sizes in Safari.
const LARGE = [[844, 390], [390, 844]], USUAL = [[750, 334], [402, 670]], LARGEST = [[956, 440], [440, 956]], TABLET = [[1180, 697], [820, 1057]];
const lies = ([width, height]) => width > height;

const turning = ({ evaluate, navigate, call, base }) => {
  const size = ([width, height]) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 751 });
  // Longer than the page takes to note its place or to put it back, on a slow machine too.
  const settle = () => evaluate(`new Promise(done => { let left = 8; const step = () => --left ? requestAnimationFrame(step) : setTimeout(done, 160); requestAnimationFrame(step); })`);
  const open = async route => { await navigate(base + 'favicon.svg'); await navigate(base + route); await settle(); };
  const turn = async to => { await size(to); await settle(); };
  const down = depth => evaluate(`scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * ${depth}), behavior: 'instant' })`);
  return { size, settle, open, turn, down };
};

export async function keepsTopLines(context, route, slider) {
  const { evaluate } = context, { size, settle, open, turn, down } = turning(context), page = route || 'Home';
  // On a wide screen Home's example stands beside its questions, and on a narrow one under them. The four positions stand beside or under their slider. The
  // top line stays in sight and nothing under it goes above the screen, also when Safari goes to the top of the page first, and turned back the page is where it was.
  for (const sizes of [LARGE, USUAL, LARGEST, TABLET]) for (const [from, to] of [sizes, [...sizes].reverse()]) {
    await size(from); await open(route);
    await evaluate(`new Promise(done => { const step = () => document.getElementById('${slider}').disabled ? setTimeout(step, 20) : done(); step(); })`); await settle();
    if (sizes === TABLET) await evaluate(`matchMedia('(orientation: landscape)').addEventListener('change', () => scrollTo({ top: 0, behavior: 'instant' }))`);
    for (const depth of [.2, .5, .8]) {
      await down(depth); await settle();
      const tops = `const bar = document.querySelector('.topbar'), head = getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : 0, inView = line => { const { top } = line.getBoundingClientRect(); return top >= head - 1 && top < innerHeight - 10; };`;
      const before = await evaluate(`(() => { ${tops} window.lines = [...document.querySelectorAll('main :is(h1, h2, h3, p, dt, dd, button, .home-topic > a)')].filter(line => line.checkVisibility() && line.offsetHeight > 8 && inView(line) && line.getBoundingClientRect().top >= head)
        .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).slice(0, 6); return { scroll: scrollY, lines: lines.length }; })()`);
      assert.ok(before.lines > 2 && before.scroll > 0);
      await turn(to);
      // The lowest of them can go below a lower screen. None goes above it, and the first is in sight.
      const gone = await evaluate(`(() => { ${tops} return lines.filter(line => line.checkVisibility()).filter((line, i) => i ? line.getBoundingClientRect().top < head - 1 : !inView(line)).map(line => [line.textContent.trim().slice(0, 30), Math.round(line.getBoundingClientRect().top)]); })()`);
      assert.deepEqual(gone, [], `${page} at ${depth}, turned ${lies(to) ? 'sideways' : 'upright'} to ${to[0]}px, keeps its top lines`);
      await turn(from); const back = await evaluate('scrollY'); assert.ok(Math.abs(back - before.scroll) <= 2, `${page} at ${depth}, turned to ${to[0]}px and back: ${JSON.stringify([before.scroll, back])}`);
    }
  }
}

// A lab keeps its place when a phone or a tablet is turned: the control used last, or else the line being read.
export async function checkTurnedLabs(context) {
  const { evaluate, navigate, base } = context, { size, settle, open, turn, down } = turning(context);
  const tell = `const at = part => part.getBoundingClientRect(), head = at(document.querySelector('.topbar')).bottom;
    const uncovered = part => { const { left, top, bottom, width } = at(part); return [top + 2, (top + bottom) / 2, Math.min(innerHeight, bottom) - 2].every(y => { const over = document.elementFromPoint(left + Math.min(4, width / 2), y); return !!over && (part.contains(over) || over.contains(part)); }); };`;
  // The first line that is under the header, with nothing over it, and scrolls with the page.
  const read = () => evaluate(`(() => { ${tell}
    const still = part => part && (/sticky|fixed/.test(getComputedStyle(part).position) || still(part.parentElement));
    window.watched = [...document.querySelectorAll('main :is(h1, h2, h3, h4, p, li, legend, label, figcaption, dt, dd, th, td, svg[role="img"], strong, output, summary, button)')]
      .filter(line => line.checkVisibility() && at(line).height > 8 && at(line).top >= head && at(line).top < innerHeight && !still(line) && uncovered(line)).sort((a, b) => at(a).top - at(b).top)[0];
    window.stood = at(watched).top - head; })()`);
  const now = () => evaluate(`(() => { ${tell}
    const short = [...document.querySelectorAll('.lab-quick-result')].find(part => part.checkVisibility({ checkVisibilityCSS: true }) && at(part).top < head + 10 && at(part).bottom > head);
    return { what: watched.id || watched.textContent.trim().slice(0, 40), stood, stands: at(watched).top - head, free: short ? at(short).bottom + 8 - head : 0, room: innerHeight - head,
      inSight: watched.checkVisibility() && at(watched).top >= head - 1 && at(watched).bottom <= innerHeight && uncovered(watched), ended: scrollY >= document.documentElement.scrollHeight - innerHeight - 2, scroll: scrollY }; })()`);
  const kept = async what => {
    const seen = await now(), place = Math.max(seen.free, Math.min(seen.stood, seen.room / 2));
    // Under a pinned result a line a little higher, beside this one, can be the one that is held.
    assert.ok(seen.inSight && (Math.abs(seen.stands - place) <= 3 || (seen.free && seen.stands > place && seen.stands < place + 24) || (seen.ended && seen.stands > place)), what + ' lost its place: ' + JSON.stringify(seen));
    return seen;
  };

  await navigate(base + 'about.html');
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    await evaluate('localStorage.clear(); sessionStorage.clear()');
    for (const [sideways, upright] of [LARGE, USUAL, TABLET]) for (const [route, slider, depths] of [
      ['liquidity.html', 'scenario-price-slider', [.4, .7]],
      ['liquidity.html#range-lab', 'cl-explorer', [.55, .7]],
      ['liquidity.html#compare-widths', 'width-price-slider', [.25, .55]],
      ['liquidity.html#swap-sandbox', 'price-ratio', [.25, .55]],
      ['lending.html', 'loan-slider', [.55, .85]],
      ['lending.html#loops', 'loop-slider', [.4, .7]],
      ['yield.html', 'split-switch', [.25, .55]],
    ]) for (const [from, to] of [[sideways, upright], [upright, sideways]]) {
      const way = `${route}, turned ${lies(to) ? 'sideways' : 'upright'} to ${to[0]}px`;
      await size(from); await open(route);
      for (const depth of sideways === LARGE[0] ? depths : depths.slice(0, 1)) {
        if (depth !== depths[0]) { await size(from); await settle(); }
        await down(depth); await settle();
        await read(); await turn(to); await kept(`${way} at ${depth}`);
      }
      // The slider just used stays in sight. The loop lab's stands in the setup, which scrolls on its own beside the results.
      await size(from); await settle();
      await evaluate(`(() => { const slider = window.watched = document.getElementById('${slider}'); slider.scrollIntoView({ block: 'center', behavior: 'instant' });
        slider.value = Number(slider.min) + (slider.max - slider.min) * .4; slider.dispatchEvent(new Event('input', { bubbles: true })); })()`); await settle();
      const before = await evaluate(`(() => { ${tell} window.stood = at(watched).top - head; return { scroll: scrollY, stood }; })()`);
      await turn(to);
      const after = await now();
      assert.ok(after.inSight, `${way}: the slider just used left the screen: ${JSON.stringify(after)}`);
      // Turned back with nothing touched, the page is where it was.
      await turn(from);
      const back = await now();
      assert.ok(Math.abs(back.scroll - before.scroll) <= 2 && Math.abs(back.stands - before.stood) <= 2, `${way} and back: ${JSON.stringify([before, back])}`);
    }
    // Methods and About are long pages of text without a control.
    for (const sizes of [LARGE, USUAL, TABLET]) for (const [from, to] of [sizes, [...sizes].reverse()]) for (const route of ['methods.html', 'about.html']) {
      await size(from); await open(route);
      for (const depth of [.3, .7]) {
        const way = `${route} at ${depth}, turned ${lies(to) ? 'sideways' : 'upright'} to ${to[0]}px`;
        await down(depth); await settle(); await read(); const before = await now();
        await turn(to); await kept(way); await turn(from);
        const back = await now(); assert.ok(Math.abs(back.scroll - before.scroll) <= 2, `${way} and back: ${JSON.stringify([before, back])}`);
      }
    }
    await keepsTopLines(context, '', 'home-example-slider');
    // The loop lab's setup stands beside its results on a tablet both ways. With its slider used last, the page still
    // stays with the line being read in the results, and the setup with the slider.
    for (const [from, to] of [TABLET, [...TABLET].reverse()]) {
      await size(from); await open('lending.html#loops'); await down(.35); await settle();
      await evaluate(`(() => { const slider = document.getElementById('loop-slider'); slider.closest('.loop-layout > :first-child').scrollTop += slider.getBoundingClientRect().top - 300; slider.dispatchEvent(new Event('input', { bubbles: true })); })()`); await settle();
      await read(); await turn(to); await kept(`lending.html#loops, read beside its setup, turned to ${to[0]}px`);
      assert.ok(await evaluate(`(() => { ${tell} const { top, bottom } = at(document.getElementById('loop-slider')); return top >= head && bottom <= innerHeight; })()`), 'and the slider stays in view beside it');
    }
    // Safari goes to the top of the page as a phone is turned upright, where the header is at its tallest.
    for (const [route, depth] of [['lending.html', .55], ['yield.html', .55]]) {
      await size(LARGE[0]); await open(route);
      await evaluate(`scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * ${depth}), behavior: 'instant' });
        matchMedia('(max-width: 750px)').addEventListener('change', () => scrollTo({ top: 0, behavior: 'instant' }), { once: true })`); await settle();
      await read(); await turn(LARGE[1]); await kept(route + ', sent to the top by a turn');
    }
    // A chart can fill the screen of a phone on its side. It is then shown from its top, and turned back the page is where it was.
    await size(USUAL[0]); await open('lending.html#loops');
    for (let i = 0; i < 2; i++) { await evaluate(`(() => { ${tell} scrollBy({ top: at(document.getElementById('loop-price-chart')).top - head + 40, behavior: 'instant' }); })()`); await settle(); }
    const chart = () => evaluate(`(() => { ${tell} const { top, bottom } = at(document.getElementById('loop-price-chart')); return { top: top - head, bottom: bottom - innerHeight, scroll: scrollY }; })()`), full = await chart();
    assert.ok(full.top < 0 && full.bottom > -60, 'The chart fills the screen first: ' + JSON.stringify(full));
    await turn(USUAL[1]); const whole = await chart(); assert.ok(whole.top >= 0 && whole.top < 180 && whole.bottom < 0, 'The chart is in sight once turned: ' + JSON.stringify(whole));
    await turn(USUAL[0]); assert.ok(Math.abs((await chart()).scroll - full.scroll) <= 2, 'and returns');
    // A field being typed in stays above the keyboard, which takes its new size some time after the turn. It takes room from what
    // is seen, not from the page. It is stood in for here, as a headless browser has none. A tablet with a keyboard of its own
    // shows only a low bar. Safari's scale counts the zoom of the page too, so it is given one, and its header and a lab's short
    // result leave with the page: on a phone on its side there is no other room for a field.
    const keyboard = left => evaluate(`window.left = ${left}; visualViewport.dispatchEvent(new Event('resize'))`);
    const typed = () => evaluate(`(() => { ${tell} const { top, bottom } = at(document.activeElement); return { id: document.activeElement.id, top, bottom, from: Math.max(0, head), to: visualViewport.height, moved, clear: uncovered(document.activeElement), scroll: scrollY }; })()`);
    for (const [[sideways, upright], low, high, leaves = false] of [[LARGE, .35, .55], [USUAL, .7, .55], [USUAL, .4, .55, true], [TABLET, .4, .65], [TABLET, .9, .93]]) {
      const way = `${sideways[0]}px with ${low} of it left by the keyboard`;
      await size(upright); await open('lending.html');
      await evaluate(`(() => { const field = document.getElementById('loan-future'); field.focus(); field.click(); window.moved = 0; window.left = innerHeight; if (${leaves}) for (const part of document.querySelectorAll('.topbar, .lab-quick-result')) part.style.position = 'relative'; const own = window.scrollBy; window.scrollBy = (...to) => { moved++; own.apply(window, to); };
        own.call(window, { top: field.getBoundingClientRect().top - innerHeight * .45, behavior: 'instant' });
        for (const [key, get] of [['height', () => left], ['scale', () => 2]]) Object.defineProperty(visualViewport, key, { configurable: true, get }); })()`);
      await keyboard(`innerHeight * ${high}`); await settle();
      await turn(sideways); await keyboard(`innerHeight * ${low}`); await settle(); await settle(); await settle();
      const seen = await typed();
      assert.ok(seen.id === 'loan-future' && seen.clear && seen.top >= seen.from - 2 && seen.bottom <= seen.to + 2 && seen.moved <= 3, `The field being typed in is above the keyboard at ${way}: ${JSON.stringify(seen)}`);
      // In sight it is left alone, and a page moved by hand is not taken back to it.
      await keyboard('left - 1'); await settle(); await settle(); assert.equal((await typed()).moved, seen.moved, 'A field in sight is left where it is at ' + way);
      await evaluate(`document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })); scrollTo({ top: scrollY + innerHeight, behavior: 'instant' })`); await settle(); await keyboard('left'); await settle(); await settle();
      assert.equal((await typed()).moved, seen.moved, 'A page moved by hand stays there at ' + way);
      // The keyboard closed again, the next turn is the page's to put right.
      await evaluate(`delete visualViewport.height; delete visualViewport.scale; document.activeElement.blur(); visualViewport.dispatchEvent(new Event('resize'))`); await settle();
      await read(); await turn(upright); if (!leaves) await kept('With the keyboard closed again, the page turned back from ' + way);
    }
    // Android closes the keyboard as the device is turned, and says nothing more about it. The field is then put in sight at once, also from
    // a phone on its side, where the keyboard had left it no room.
    for (const [route, field] of [['lending.html', 'loan-future'], ['lending.html#loops', 'loop-days'], ['liquidity.html', 'scenario-fee-days']]) for (const [sideways, upright] of [USUAL, TABLET]) for (const [from, to, left] of [[upright, sideways, .6], [sideways, upright, .35]]) {
      await size(from); await open(route);
      await evaluate(`(() => { const field = document.getElementById('${field}'); for (let fold = field.closest('details'); fold; fold = fold.parentElement.closest('details')) fold.open = true; field.focus(); field.click(); window.moved = 0; window.left = innerHeight;
        scrollBy({ top: field.getBoundingClientRect().top - innerHeight * .2, behavior: 'instant' }); Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => left }); })()`);
      await keyboard(`innerHeight * ${left}`); await settle(); await evaluate('delete visualViewport.height');
      await turn(to); await settle(); await settle();
      const seen = await typed();
      assert.ok(seen.id === field && seen.clear && seen.top >= seen.from - 2 && seen.bottom <= seen.to + 2, `The field in use is in sight where its keyboard closed with the turn: ${route}, ${from[0]} to ${to[0]}px: ${JSON.stringify(seen)}`);
    }
    // A field still in use, but left behind for what is further down, is not what the page stays at. Safari goes to it all the same
    // as soon as the device is turned, and can do so once more when the page is put right. Beside its results a field stays in sight anyway.
    for (const [route, field] of [['lending.html', 'loan-future'], ['lending.html#loops', 'loop-future']]) for (const [[sideways, upright], low, high, leaves = false] of [[LARGE, .35, .55], [USUAL, .4, .55, true], [TABLET, .4, .65], [TABLET, .9, .93]]) {
      // In the loops lab the field is beside its results on a tablet. On a large phone's side its setup is too long for what the keyboard leaves of it.
      if (route.endsWith('#loops') && (sideways === LARGE[0] || low === .4 && !leaves)) continue;
      await size(upright); await open(route);
      await evaluate(`(() => { const field = document.getElementById('${field}'); field.focus(); window.left = innerHeight; const own = window.scrollBy; if (${leaves}) for (const part of document.querySelectorAll('.topbar, .lab-quick-result')) part.style.position = 'relative';
        own.call(window, { top: field.getBoundingClientRect().top - innerHeight * .45, behavior: 'instant' });
        const home = scrollY; window.jump = () => scrollTo({ top: home, behavior: 'instant' });
        window.scrollBy = (...to) => { own.apply(window, to); if (++moved === 1) setTimeout(jump, 60); };
        own.call(window, { top: innerHeight * .8, behavior: 'instant' });
        Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => left }); })()`);
      // Near the end of a page Safari gives the window itself the height that a keyboard leaves. A turned one starts with its own again.
      const atEnd = route.endsWith('#loops'), full = await evaluate('innerHeight'), tall = height => evaluate(`void Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => ${height} })`);
      await evaluate(`void (window.whole = Object.getOwnPropertyDescriptor(window, 'innerHeight'))`);
      await keyboard(`innerHeight * ${high}`); await settle(); await read(); if (atEnd) { await tall(full * high); await keyboard('left'); await settle(); }
      for (const [to, left] of [[sideways, low], [upright, high]]) {
        await evaluate(`window.moved = 0; void Object.defineProperty(window, 'innerHeight', whole)`); await turn(to); await evaluate('jump()'); await keyboard(`innerHeight * ${left}`);
        for (let wait = 0; wait < 7; wait++) await settle(); // The page glides there, and once more after Safari's jump.
        const { free, ...seen } = await now(), ends = await evaluate(`({ on: document.activeElement.id, moved, start: watched.getBoundingClientRect().top, end: visualViewport.height })`);
        const lower = seen.stands - Math.min(seen.stood, (ends.end - Math.max(0, ends.start - seen.stands)) / 2);
        assert.ok(seen.stands >= Math.max(-2, free - 10) && ends.start + 24 <= ends.end && (leaves || lower < ends.end / 3) && ends.on === field && ends.moved <= 4,
          `The line being read stays in sight, near where it was, while a field above it is in use: ${route}, turned to ${to[0]}px with ${left} of it left by the keyboard: ${JSON.stringify({ free, ...seen, ...ends })}`);
      }
      await evaluate('delete visualViewport.height');
    }
    // Beside a phone's keyboard the header and a lab's short result can take all there is. The short result is then not kept under the header.
    const pinned = () => evaluate(`(() => { ${tell} return [...document.querySelectorAll('.lab-quick-result')].some(part => part.checkVisibility({ checkVisibilityCSS: true }) && Math.abs(at(part).top - head - 8) < 3); })()`);
    for (const route of ['lending.html', 'lending.html#loops', 'liquidity.html', 'liquidity.html#range-lab']) {
      await size(USUAL[1]); await open(route);
      await evaluate(`for (const part of document.querySelectorAll('.lab-quick-result')) part.closest('details')?.setAttribute('open', '')`); await settle();
      for (let i = 0; i < 20 && !await pinned(); i++) { await evaluate(`scrollBy({ top: 160, behavior: 'instant' })`); await settle(); }
      await evaluate(`window.left = innerHeight; Object.defineProperty(visualViewport, 'height', { configurable: true, get: () => left })`);
      for (const [left, stays] of [[393, true], [150, false], [393, true]]) { await keyboard(left); await settle(); assert.equal(await pinned(), stays, `${route}: the short result with ${left}px left by a keyboard`); }
      await evaluate('delete visualViewport.height');
    }
    // With a keyboard open Safari measures a page from the part in view, so its header seems to come and go. A setup beside its results stays where it is.
    await size(TABLET[1]); await open('lending.html#loops'); await evaluate(`scrollTo({ top: 900, behavior: 'instant' })`); await settle();
    const setup = () => evaluate(`document.querySelector('.loop-layout > :first-child').getBoundingClientRect().top`), stays = await setup();
    await evaluate(`(() => { const bar = document.querySelector('.topbar'), { width, height } = bar.getBoundingClientRect(); bar.getBoundingClientRect = () => new DOMRect(0, -69, width, height);
      for (const [key, get] of [['height', () => innerHeight - 68], ['offsetTop', () => 69], ['pageTop', () => scrollY]]) Object.defineProperty(visualViewport, key, { configurable: true, get }); dispatchEvent(new Event('scroll')); })()`); await settle();
    assert.equal(await setup(), stays, 'A setup beside its results moves with what a keyboard leaves in view');
    await evaluate(`delete document.querySelector('.topbar').getBoundingClientRect; for (const key of ['height', 'offsetTop', 'pageTop']) delete visualViewport[key]`);
    // In some browsers a keyboard makes the page itself lower, until it is wider than it is high. That is not a turn.
    await size(USUAL[1]); await open('lending.html'); await down(.4); await settle();
    const stood = await evaluate('window.moved = 0, window.own = window.scrollBy, window.scrollBy = (...to) => { moved++; own.apply(window, to); }, scrollY');
    await turn([402, 300]); assert.deepEqual(await evaluate(`[matchMedia('(orientation: landscape)').matches, moved, scrollY]`), [true, 0, stood], 'An opened keyboard moves nothing');
    // A lab still at its top, with nothing used, stays at its top.
    for (const [sideways, upright] of [LARGE, USUAL, TABLET]) for (const [from, to] of [[sideways, upright], [upright, sideways]]) {
      await size(from); await open('lending.html'); await turn(to);
      assert.equal(await evaluate('scrollY'), 0);
    }
  } finally {
    await navigate(base);
    await evaluate(`(([local, session]) => { localStorage.clear(); sessionStorage.clear(); for (const [k, v] of local) localStorage.setItem(k, v); for (const [k, v] of session) sessionStorage.setItem(k, v); })(${JSON.stringify(saved)})`);
    await size([1280, 900]);
  }
  console.log('PASS: every lab, Home, Methods and About keep their place when a phone of either kind or a tablet is turned: the line being read, the slider just used or a chart that fills the screen, and the same place once turned back; a field being typed in stays above the keyboard, and one left behind does not take the page back');
}
