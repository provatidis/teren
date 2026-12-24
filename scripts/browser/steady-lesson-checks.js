import assert from 'node:assert/strict';

// While a lesson's slider is dragged, the slider, its lines and everything under them hold still: from where the
// lesson opens to both ends of the slider. A drawing above a slider may change inside its own height.
const SCENES = [
  ['lending.html#lesson=conditions', 'condition-time', ['condition-time-scope', 'condition-copy']],
  ['lending.html#lesson=conditions', 'condition-price', ['condition-price-scope', 'condition-copy'], 'condition-mode-price'],
  ['lending.html#lesson=respond', 'response-budget', ['response-budget-scope', 'response-copy']],
  ['lending.html#loop-lesson=stress', 'stress-price', ['stress-price-scope', 'stress-copy']],
  ['lending.html#loop-lesson=stress', 'stress-time', ['stress-time-scope', 'stress-interest', 'stress-copy'], 'stress-mode-time'],
  ['yield-learn.html#lesson=timing', 'yl-scene-slider', ['yl-scene-slider-scope', 'yl-scene-caption']],
  ['yield-learn.html#lesson=exit', 'yl-scene-slider', ['yl-scene-slider-scope', 'yl-scene-caption']],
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
    console.log('PASS: nothing under a lesson’s slider moves while it is dragged, on phones, a tablet and a computer');
  } finally {
    await evaluate(`localStorage.clear(); ${JSON.stringify(saved)}.forEach(([key, value]) => localStorage.setItem(key, value))`);
    await call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false });
  }
}
