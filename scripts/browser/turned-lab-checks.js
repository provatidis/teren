import assert from 'node:assert/strict';

const SIDEWAYS = [844, 390], UPRIGHT = [390, 844];
const wide = ([width]) => width > 750;

// A lab keeps its place when a large phone is turned: the control used last, or else the line being read.
export async function checkTurnedLabs({ evaluate, navigate, call, base }) {
  const size = ([width, height]) => call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 751 });
  // Longer than the page takes to note its place or to put it back, on a slow machine too.
  const settle = () => evaluate(`new Promise(done => { let left = 8; const step = () => --left ? requestAnimationFrame(step) : setTimeout(done, 160); requestAnimationFrame(step); })`);
  const open = async route => { await navigate(base + 'favicon.svg'); await navigate(base + route); await settle(); };
  const tell = `const at = part => part.getBoundingClientRect(), head = at(document.querySelector('.topbar')).bottom;
    const uncovered = part => { const { left, top, bottom, width } = at(part); return [top + 2, (top + bottom) / 2, Math.min(innerHeight, bottom) - 2].every(y => { const over = document.elementFromPoint(left + Math.min(4, width / 2), y); return !!over && (part.contains(over) || over.contains(part)); }); };`;
  // The first line that is under the header, with nothing over it, and scrolls with the page.
  const read = () => evaluate(`(() => { ${tell}
    const still = part => part && (/sticky|fixed/.test(getComputedStyle(part).position) || still(part.parentElement));
    window.watched = [...document.querySelectorAll('main :is(h1, h2, h3, h4, p, li, legend, label, figcaption, dt, dd, th, td, strong, output, summary, button)')]
      .filter(line => line.checkVisibility() && at(line).height > 8 && at(line).top >= head && at(line).top < innerHeight && !still(line) && uncovered(line)).sort((a, b) => at(a).top - at(b).top)[0];
    window.stood = at(watched).top - head; })()`);
  const now = () => evaluate(`(() => { ${tell}
    const short = [...document.querySelectorAll('.lab-quick-result')].find(part => part.checkVisibility({ checkVisibilityCSS: true }) && at(part).top < head + 10 && at(part).bottom > head);
    return { what: watched.id || watched.textContent.trim().slice(0, 40), stood, stands: at(watched).top - head, free: short ? at(short).bottom + 8 - head : 0, room: innerHeight - head,
      inSight: watched.checkVisibility() && at(watched).top >= head - 1 && at(watched).bottom <= innerHeight && uncovered(watched), ended: scrollY >= document.documentElement.scrollHeight - innerHeight - 2, scroll: scrollY }; })()`);
  const kept = async what => {
    const seen = await now(), place = Math.max(seen.free, Math.min(seen.stood, seen.room / 2));
    assert.ok(seen.inSight && (Math.abs(seen.stands - place) <= 3 || (seen.ended && seen.stands > place)), what + ' lost its place: ' + JSON.stringify(seen));
    return seen;
  };
  const turn = async to => { await size(to); await settle(); };

  await navigate(base + 'about.html');
  const saved = await evaluate('[Object.entries(localStorage), Object.entries(sessionStorage)]');
  try {
    await evaluate('localStorage.clear(); sessionStorage.clear()');
    for (const [route, slider, depths] of [
      ['liquidity.html', 'scenario-price-slider', [.4, .7]],
      ['liquidity.html#range-lab', 'cl-explorer', [.55, .7]],
      ['liquidity.html#compare-widths', 'width-price-slider', [.25, .55]],
      ['liquidity.html#swap-sandbox', 'price-ratio', [.25, .55]],
      ['lending.html', 'loan-slider', [.55, .85]],
      ['lending.html#loops', 'loop-slider', [.4, .7]],
      ['yield.html', 'split-switch', [.25, .55]],
    ]) for (const [from, to] of [[SIDEWAYS, UPRIGHT], [UPRIGHT, SIDEWAYS]]) {
      const way = `${route}, turned ${wide(to) ? 'sideways' : 'upright'}`;
      await size(from); await open(route);
      for (const depth of depths) {
        await size(from); await settle();
        await evaluate(`scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * ${depth}), behavior: 'instant' })`); await settle();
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
    // Safari goes to the top of the page as a phone is turned upright, where the header is at its tallest.
    for (const [route, depth] of [['lending.html', .55], ['yield.html', .55]]) {
      await size(SIDEWAYS); await open(route);
      await evaluate(`scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * ${depth}), behavior: 'instant' });
        matchMedia('(max-width: 750px)').addEventListener('change', () => scrollTo({ top: 0, behavior: 'instant' }), { once: true })`); await settle();
      await read(); await turn(UPRIGHT); await kept(route + ', sent to the top by a turn');
    }
    // A lab still at its top, with nothing used, stays at its top.
    for (const [from, to] of [[SIDEWAYS, UPRIGHT], [UPRIGHT, SIDEWAYS]]) {
      await size(from); await open('lending.html'); await turn(to);
      assert.equal(await evaluate('scrollY'), 0);
    }
  } finally {
    await navigate(base);
    await evaluate(`(([local, session]) => { localStorage.clear(); sessionStorage.clear(); for (const [k, v] of local) localStorage.setItem(k, v); for (const [k, v] of session) sessionStorage.setItem(k, v); })(${JSON.stringify(saved)})`);
    await size([1280, 900]);
  }
  console.log('PASS: every lab keeps its place when a large phone is turned either way: the line being read, or the slider just used, and the same place once it is turned back');
}
