import assert from 'node:assert/strict';

// While a lesson's slider is dragged, the slider, its lines and everything under them hold still: from where the
// lesson opens to both ends of the slider. A drawing above a slider may change inside its own height.
const SCENES = [
  ['health-factor', 'condition-time', ['condition-time-scope', 'condition-copy']],
  ['health-factor', 'condition-price', ['condition-price-scope', 'condition-copy'], 'condition-mode-price'],
  ['repay-or-add-collateral', 'response-budget', ['response-budget-scope', 'response-copy']],
  ['loop-price-fall', 'stress-price', ['stress-price-scope', 'stress-copy']],
  ['loop-price-fall', 'stress-time', ['stress-time-scope', 'stress-interest', 'stress-copy'], 'stress-mode-time'],
  ['yield-timing', 'yl-scene-slider', ['yl-scene-slider-scope', 'yl-scene-caption']],
  ['sell-yield-early', 'yl-scene-slider', ['yl-scene-slider-scope', 'yl-scene-caption']],
];

// The buttons that change a figure above them hold still too: each view, and each step of a scene that is stepped
// through, in the lessons and in the loop lab.
const PRESSED = [
  ['health-factor', '.condition-modes button'],
  ['loop-price-fall', '.stress-modes button'],
  ['supply-and-collateral'],
  ['borrowing'],
  ['borrowing-loop'],
  ['unwind-a-loop'],
  ['lending.html#loops'],
];

// A phone zoomed to 150% or 200% wraps more of the lines above a slider. The slider stays under the finger there too.
// Some wait for the answer, so it is shown first.
const ZOOMED = [201, 240, 268, 287];
const UNDER_THE_FINGER = [
  ['concentrated-liquidity', 'boundary-price'],
  ['range-width', 'range-scene-price'],
  ['out-of-range', 'range-scene-price'],
  ['health-factor', 'condition-price', 'condition-mode-price'],
  ['loop-price-fall', 'stress-price'],
  ['loop-price-fall', 'stress-time', 'stress-mode-time'],
  ['yield-timing', 'yl-scene-slider'],
];

export async function checkSteadyLessons({ evaluate, click, navigate, base, call }) {
  await navigate(base + 'about.html');
  const saved = await evaluate('Object.entries(localStorage)');
  try {
    for (const [width, height] of [[320, 640], [402, 730], [768, 1024], [1440, 790]]) for (const [route, id, lines, mode] of SCENES) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 750 });
      await navigate(base + 'about.html'); await evaluate('localStorage.clear(); sessionStorage.clear()');
      await navigate(base + route); if (mode) await click(mode);
      const seen = await evaluate(`(() => {
        const slider = document.getElementById('${id}'), low = Number(slider.min), high = Number(slider.max), places = new Set(), said = new Set();
        const lines = ${JSON.stringify(lines)}.map(line => document.getElementById(line)), last = lines.at(-1);
        const look = () => {
          places.add([slider, ...lines].map(part => Math.round(part.getBoundingClientRect().top + scrollY)).join() + ' of ' + document.documentElement.scrollHeight);
          said.add(last.textContent);
          // The room kept for a line is never shorter than the line.
          for (const line of lines) if (line.getBoundingClientRect().bottom > line.parentElement.getBoundingClientRect().bottom + 1) places.add(line.id + ' overflows its room');
        };
        look();
        for (let step = 0; step <= 30; step++) { slider.value = low + (high - low) * step / 30; slider.dispatchEvent(new Event('input', { bubbles: true })); look(); }
        return { places: [...places], said: said.size, wide: document.documentElement.scrollWidth > innerWidth };
      })()`);
      const at = route + ' ' + id + ' at ' + width + ': ';
      assert.equal(seen.places.length, 1, at + 'something moved during a drag: ' + JSON.stringify(seen.places));
      assert.ok(seen.said > 1, at + 'the sentence follows the slider');
      assert.equal(seen.wide, false, at + 'the page is wider than the screen');
    }
    for (const width of [...ZOOMED, 320, 375, 390, 402, 768, 1440]) for (const [route, views] of PRESSED) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: width < 750 });
      await navigate(base + 'about.html'); await evaluate('localStorage.clear(); sessionStorage.clear()');
      await navigate(base + route);
      const moved = await evaluate(`(async () => {
        // The lab draws its steps once their part of the page is opened.
        for (const parts of ['.loop-disclosure', '.scene-jump']) {
          for (const part of document.querySelectorAll(parts)) part.open = true;
          await new Promise(done => setTimeout(done, 50));
        }
        const views = ${JSON.stringify(views ?? null)} && [...document.querySelectorAll('${views}')];
        const sets = views ? [[views, views]] : [...document.querySelectorAll('.scene-player')].filter(player => player.checkVisibility() && player.querySelector('.scene-step-group button + button'))
          .map(player => ['.scene-step-group button', '.scene-actions button'].map(part => [...player.querySelectorAll(part)]));
        const stand = held => held.map(button => Math.round(button.getBoundingClientRect().top + scrollY)).join(), firsts = [];
        return [Math.min(...sets.map(([buttons]) => buttons.length), sets.length ? Infinity : 0), sets.flatMap(([buttons, held], i) => { firsts.push(stand(held)); return buttons.map(button => { button.click(); return [button.textContent, stand(held)]; }).filter(([, now]) => now !== firsts[i]); }), firsts];
      })()`);
      assert.ok(moved[0] > 1, route + ' has its buttons');
      assert.deepEqual(moved[1], [], `${route} at ${width}: a press moves the buttons from ${moved[2]}`);
    }
    for (const width of ZOOMED) for (const [route, id, mode] of UNDER_THE_FINGER) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 520, deviceScaleFactor: 1, mobile: true });
      await navigate(base + 'about.html'); await evaluate('localStorage.clear(); sessionStorage.clear()');
      await navigate(base + route);
      const places = await evaluate(`(() => {
        const slider = document.getElementById('${id}'), show = [...document.querySelectorAll('.scene-prediction-show')].find(button => button.checkVisibility());
        if (!slider.checkVisibility()) show.click();
        ${mode ? `document.getElementById('${mode}').click();` : ''}
        if (!slider.checkVisibility()) return ['not shown'];
        const low = Number(slider.min), high = Number(slider.max);
        return [...new Set(Array.from({ length: 41 }, (_, step) => {
          slider.value = low + (high - low) * step / 40; slider.dispatchEvent(new Event('input', { bubbles: true }));
          return Math.round(slider.getBoundingClientRect().top + scrollY);
        }))];
      })()`);
      assert.equal(places.length, 1, `${route} ${id} at ${width}: the slider leaves the finger: ${places}`);
      assert.notEqual(places[0], 'not shown', route + ' ' + id);
    }
    console.log('PASS: nothing under a lesson’s slider moves while it is dragged, and no view or step moves its own buttons, on phones, zoomed phones, a tablet and a computer');
  } finally {
    await evaluate(`localStorage.clear(); ${JSON.stringify(saved)}.forEach(([key, value]) => localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
