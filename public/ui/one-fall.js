import { FALL, fallAt, fallLinks, fallPath, fallWords } from '../lib/one-fall.js';

// One slider sets how low ETH goes; the headline, the path and all four positions follow.
// Nothing is saved: the labs keep setups, this page only opens them.
export function initOneFall() {
  const $ = name => document.getElementById('fall-' + name), slider = $('slider'), jump = $('jump');
  const rows = Object.fromEntries(['pool', 'loan', 'loop', 'split'].map(name => {
    const row = $(name), [low, back] = row.querySelectorAll('.fall-money'), part = selector => row.querySelector(selector);
    return [name, { row, low, back, bar: [part('.fall-left'), part('.fall-again')], note: part('.fall-note'), health: part('.fall-note b'), words: part('.fall-note span') }];
  }));
  let low = FALL.start, back = FALL.start;

  function write(texts) {
    for (const name of ['headline', 'before', 'at', 'after', 'shown', 'lowest', 'key']) $(name).textContent = texts[name];
    for (const [name, { low: least, back: end, bar, health, words }] of Object.entries(rows)) {
      const said = texts.rows[name];
      least.querySelector('.sr-only').textContent = texts.lowest + ' ';
      least.querySelector('strong').textContent = said.low; least.querySelector('small').textContent = said.change;
      end.querySelector('strong').textContent = said.back; end.querySelector('small').textContent = said.condition;
      bar[0].style.width = said.left + '%'; bar[1].style.width = said.again + '%';
      if (health) health.textContent = said.health;
      words.textContent = said.note;
    }
    rows.loan.row.classList.toggle('is-warn', texts.warn);
    rows.loan.row.classList.toggle('is-lost', texts.lost);
  }
  function draw() {
    const texts = fallWords(low), { path, under } = fallPath(low, fallAt(low).loan.line), links = fallLinks(low);
    write(texts);
    slider.value = low;
    slider.setAttribute('aria-valuetext', texts.shown + '. ' + texts.headline);
    $('path').setAttribute('d', path); $('under').setAttribute('d', under);
    $('dot').style.top = path.match(/L50 ([\d.]+)/)[1] + '%';
    $('dot').classList.toggle('is-under', under !== '');
    jump.firstElementChild.textContent = low === FALL.point ? 'Back to ' + fallWords(back).at : 'Try ' + fallWords(FALL.point).at;
    for (const [name, address] of Object.entries(links)) $(name + '-lab').href = address;
  }
  // Nothing under a sentence may move while the reader drags, and where sentences wrap depends on
  // the font. So each distinct wording is measured once, with zeros for its digits, and every part
  // keeps the room of its longest one.
  const shapes = new Map();
  for (let price = FALL.min; price <= FALL.max; price += FALL.step) {
    const texts = fallWords(price);
    shapes.set(JSON.stringify(texts, (part, value) => typeof value === 'number' ? 0 : value).replace(/\d/g, '0'), texts);
  }
  function reserve() {
    const parts = [$('headline'), $('setup'), $('price'), $('head'), $('keys'), ...Object.values(rows).flatMap(({ low: least, back: end, note }) => [least, end, note])];
    for (const part of parts) part.style.minHeight = '';
    const heights = parts.map(() => 0);
    for (const texts of shapes.values()) {
      write(texts);
      parts.forEach((part, index) => { heights[index] = Math.max(heights[index], part.getBoundingClientRect().height); });
    }
    parts.forEach((part, index) => { part.style.minHeight = heights[index] + 'px'; });
    draw();
  }

  slider.addEventListener('input', () => { low = Number(slider.value); back = FALL.start; draw(); });
  // The slider speaks for itself; the button changes it from elsewhere.
  jump.addEventListener('click', () => {
    if (low === FALL.point) low = back;
    else { back = low; low = FALL.point; }
    draw();
    $('status').textContent = slider.getAttribute('aria-valuetext');
  });
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; reserve(); } });
  slider.disabled = jump.disabled = false;
  reserve();
}
