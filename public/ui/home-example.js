import { HOME_EXAMPLES } from '../lib/home-examples.js';

// One example at a time, chosen by its question. Every topic keeps its own place while the
// page is open. Nothing is saved: the labs keep setups, this only opens them.
export function initHomeExample() {
  const $ = name => document.getElementById('home-example-' + name), slider = $('slider'), jump = $('jump');
  // Until this runs, each question is a link to the lesson that answers it.
  const questions = [...document.querySelectorAll('.home-choose a')].map(link => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.example = link.dataset.example;
    button.setAttribute('aria-controls', 'home-example');
    button.append(...link.childNodes);
    link.replaceWith(button);
    return button;
  });
  const position = {}, back = {};
  for (const [name, { start }] of Object.entries(HOME_EXAMPLES)) position[name] = back[name] = start;
  let name, example;

  function place(element, n) {
    element.style.left = 100 * n / example.steps + '%';
    element.style.top = 100 * example.y(n) + '%';
  }
  // Every text that follows the slider, by the part of the example it belongs to.
  function words(n) {
    const { headline, why, chart = '', values } = example.view(n), [before, then] = example.story(n), shown = example.shown(n);
    return { headline, before, then, moved: shown, 'label-0': values[0][0], 'value-0': values[0][1], 'label-1': values[1][0], 'value-1': values[1][1], shown, chart, why };
  }
  function write(texts) { for (const [part, text] of Object.entries(texts)) $(part).textContent = text; }
  function draw() {
    const n = position[name], texts = words(n);
    write(texts);
    slider.value = n;
    slider.setAttribute('aria-valuetext', texts.shown + '. ' + texts.headline);
    place($('dot'), n); place($('stem'), n);
    jump.firstElementChild.textContent = n === example.point ? 'Back to ' + example.shown(back[name]) : example.tryPoint;
    $('lab').href = example.lab(n);
  }
  // Nothing below a sentence may move while the reader drags, and where sentences wrap depends
  // on the font. So the room they need is measured: each distinct wording once, with zeros
  // for its digits. The stylesheet’s own minimums hold until then and stay the least.
  const shapes = {};
  function reserve() {
    shapes[name] ??= [...new Map(Array.from({ length: example.steps + 1 }, (_, n) => {
      const texts = Object.fromEntries(Object.entries(words(n)).map(([part, text]) => [part, text.replace(/\d/g, '0')]));
      return [Object.values(texts).join('|'), texts];
    })).values()];
    const blocks = ['top', 'values', 'why'].map($);
    for (const block of blocks) block.style.minHeight = '';
    const heights = blocks.map(() => 0);
    for (const texts of shapes[name]) {
      write(texts);
      blocks.forEach((block, i) => { heights[i] = Math.max(heights[i], block.getBoundingClientRect().height); });
    }
    blocks.forEach((block, i) => { block.style.minHeight = heights[i] + 'px'; });
  }
  // The slider speaks for itself; a question or the jump button changes it from elsewhere.
  function announce() { $('status').textContent = slider.getAttribute('aria-valuetext'); }
  function choose(next) {
    name = next; example = HOME_EXAMPLES[name];
    for (const question of questions) question.setAttribute('aria-pressed', String(question.dataset.example === name));
    slider.max = example.steps;
    $('slider-label').textContent = example.slider;
    [$('low').textContent, $('high').textContent] = example.ends;
    $('lesson').href = example.lesson;
    $('lesson').textContent = example.lessonText;
    $('level').textContent = example.level ?? '';
    $('kind').textContent = example.kind;
    // The amounts carry a dash and a line only where the chart draws those two amounts.
    $('values').classList.toggle('has-lines', Boolean(example.lines));
    $('area').classList.toggle('is-loss', !example.shadeAll);
    for (const [part, d] of Object.entries(example.paths())) $(part).setAttribute('d', d);
    place($('mark'), example.point);
    // The middle of the 28px thumb never reaches the ends, so the button follows the same inset.
    const across = example.point / example.steps;
    jump.style.left = 'calc(' + 100 * across + '% + ' + (14 - 28 * across) + 'px)';
    reserve(); draw();
  }

  for (const question of questions) question.addEventListener('click', () => { choose(question.dataset.example); announce(); });
  slider.addEventListener('input', () => { position[name] = Number(slider.value); back[name] = example.start; draw(); });
  jump.addEventListener('click', () => {
    if (position[name] === example.point) position[name] = back[name];
    else { back[name] = position[name]; position[name] = example.point; }
    draw(); announce();
  });
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; reserve(); draw(); } });
  slider.disabled = jump.disabled = false;
  choose('liquidity');
}
