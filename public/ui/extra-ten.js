import { barsAt, loopLink, RATE, rateText, SIZES, yearWords } from '../lib/extra-ten.js';

// One slider sets what the loan costs and two buttons set its size; the headline, the sums and the bars follow.
// Nothing is saved: the lab keeps setups, this page only opens them.
export function initExtraTen() {
  const $ = name => document.getElementById('ten-' + name), slider = $('slider'), jump = $('jump'), sizes = [...$('sizes').children];
  const lines = ['headline', 'setup', 'price', 'row-earned', 'row-interest', 'row-more', 'after', 'note'].map($);
  let rate = RATE.start, back = RATE.start, borrowed = SIZES[0];

  function write(texts) {
    for (const [index, sentence] of [...$('headline').children].entries()) sentence.textContent = texts.headline[index] ?? '';
    for (const name of ['rate', 'shown', 'earned', 'interest', 'more', 'loop', 'holding', 'note']) $(name).textContent = texts[name];
    for (const name of ['borrowed', 'on']) $(name).textContent = texts.borrowed;
  }
  function draw() {
    const texts = yearWords(rate, borrowed), { earned, interest } = barsAt(rate);
    write(texts);
    $('sums').dataset.state = texts.state;
    slider.value = rate;
    slider.setAttribute('aria-valuetext', texts.shown + '. ' + texts.headline.join(' '));
    $('cost').style.width = Math.min(earned, interest) + '%';
    $('gap').style.left = interest + '%'; $('gap').style.width = Math.max(0, earned - interest) + '%';
    $('over').style.width = Math.max(0, interest - earned) + '%';
    $('cost').classList.toggle('is-full', interest >= earned);
    jump.firstElementChild.textContent = rate === RATE.point ? 'Back to ' + rateText(back) : 'Try ' + rateText(RATE.point);
    for (const button of sizes) button.setAttribute('aria-pressed', String(Number(button.value) === borrowed));
    $('bigger').hidden = borrowed === SIZES[0];
    $('lab').href = loopLink(rate, borrowed);
  }
  // Nothing may move while the reader drags, and where sentences wrap depends on the font. So each distinct
  // wording is measured once, with zeros for its digits, and every line keeps the room of its longest one.
  const shapes = new Map();
  for (const size of SIZES) for (let step = RATE.min; step <= RATE.max; step += RATE.step) {
    const texts = yearWords(step, size);
    shapes.set(JSON.stringify(texts).replace(/\d/g, '0'), texts);
  }
  function reserve() {
    for (const line of lines) line.style.minHeight = '';
    const heights = lines.map(() => 0);
    for (const texts of shapes.values()) {
      write(texts);
      lines.forEach((line, index) => { heights[index] = Math.max(heights[index], line.getBoundingClientRect().height); });
    }
    lines.forEach((line, index) => { line.style.minHeight = heights[index] + 'px'; });
    draw();
  }

  slider.addEventListener('input', () => { rate = Number(slider.value); back = RATE.start; draw(); });
  // The slider speaks for itself; the buttons change the result from elsewhere.
  jump.addEventListener('click', () => {
    if (rate === RATE.point) rate = back;
    else { back = rate; rate = RATE.point; }
    draw();
    $('status').textContent = slider.getAttribute('aria-valuetext');
  });
  for (const button of sizes) button.addEventListener('click', () => {
    borrowed = Number(button.value);
    draw();
    $('status').textContent = yearWords(rate, borrowed).headline.join(' ');
  });
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; reserve(); } });
  for (const control of [slider, jump, ...sizes]) control.disabled = false;
  reserve();
}
