import { keyboardClosed, keyboardOpen } from './keyboard-room.js';
import { onPhone } from './phone-order.js';

// A turned phone, or a zoomed window, lays the page out again at another width, and the browser
// lets go of the line being read. The top lines on the screen are noted while the page stands
// still. After the change the highest one still shown goes back to where it stood.
const NOTED = 6, STILL_MS = 80, MOVES = 4, ROW = 32;
const LINES = ':is(h1, h2, h3, h4, p, li, legend, label, figcaption, dt, dd, th, td, svg[role="img"], strong, output, summary, button, .home-topic > a)';
const onSide = matchMedia('(orientation: landscape)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const at = part => part.getBoundingClientRect();
const frames = (count, then) => requestAnimationFrame(() => count > 1 ? frames(count - 1, then) : then());
// A header that goes with the page, as Home’s does, never covers it.
const header = () => staying() ? at(document.querySelector('.topbar')).bottom : 0;
const pageWidth = () => document.documentElement.clientWidth;
const move = (part, by, glide = false) => Math.abs(by) < 1 || part.scrollBy({ top: by, behavior: glide && !calm.matches ? 'smooth' : 'instant' });

// What stays of the header at the top of the screen. A phone's is higher at the start of the page.
function staying() {
  const bar = document.querySelector('.topbar'), { position, top } = getComputedStyle(bar);
  return position === 'sticky' ? at(bar).height + Math.min(0, parseFloat(top) || 0) : 0;
}

// Where the page starts to show: under the header, or under a lab's short result while that is pinned there.
function edge() {
  const start = header(), pinned = [...document.querySelectorAll('.lab-quick-result')].find(result => {
    const { top, bottom } = at(result);
    return bottom > start && top < start + 10 && result.checkVisibility({ checkVisibilityCSS: true });
  });
  return pinned ? at(pinned).bottom : start;
}

// The part around a line that stands still while the page scrolls, as a lab's setup does beside its results.
function standing(line) {
  for (let part = line; part; part = part.parentElement) if (/sticky|fixed/.test(getComputedStyle(part).position)) return part;
  return null;
}

// where: the part of the page that is read. controls: what a lab is worked with. The one used last comes before the lines, while it is on the screen.
// together: how many of the top lines stay in sight together, where parts that stand under each other come to stand side by side.
export function keepReadingPlace(media, where, controls = null, together = 0) {
  let held = [], used = null, typed = null, inUse = null, waiting = 0, placed = null, width = pageWidth(), typing = false, reading = false, turned = null, soon = 0, showing = 0, moves = 0;
  const unmoved = () => placed !== null && Math.abs(scrollY - placed) < 2;
  // What is seen of the page, as its parts are measured: from the header down to the end of the screen, or to an open keyboard.
  const view = () => {
    const above = visualViewport.pageTop - scrollY;
    return typing ? [Math.max(header(), above), above + visualViewport.height] : [header(), innerHeight];
  };
  const inSight = (line, start, end, whole) => {
    const { top, bottom, height } = at(line);
    return height > 1 && top >= start && (whole ? bottom : top) < end && line.checkVisibility();
  };
  // Little is left beside a keyboard, so the start of a longer text is enough.
  const readable = (line, start, end) => {
    const { top, bottom } = at(line);
    return top >= start && Math.min(bottom, top + ROW) <= end;
  };
  const note = () => {
    width = pageWidth();
    typing = keyboardOpen();
    // A lab nobody has touched since the last turn goes back, on the next one, to where it was before both.
    if (controls && unmoved()) return;
    placed = null;
    const [from, end] = view(), start = Math.max(from, edge()), field = document.activeElement, { top, bottom } = at(field);
    // A field still in use may have been left for what is further down the page, or stand still beside it. Then that is what is read.
    const beside = typing && !field.closest('dialog') && standing(field);
    reading = typing && (!!beside || bottom <= start || top >= end);
    held = scrollY === 0 ? [] : [...document.querySelectorAll(`${where} ${LINES}`)].filter(line => inSight(line, start, end) && !standing(line) && !line.closest('.lab-quick-result'))
      .sort((a, b) => at(a).top - at(b).top).slice(0, together || NOTED);
    // On its side a phone can show the middle of a chart or a table and no line at all. That one is then shown from its top.
    if (!held.length && scrollY) held = [...document.querySelectorAll('main :is(svg[role="img"], tr)')]
      .filter(part => at(part).bottom > start && at(part).top < end && part.checkVisibility()).slice(0, 1);
    const control = beside ? field : used;
    if (control && inSight(control, start, end, true)) held.unshift(control);
    const noted = line => ({ line, beside: !!standing(line), below: Math.max(0, at(line).top - from), room: end - from, scroll: scrollY, wide: width });
    held = held.map(noted);
    // The field last tapped or typed in counts as in sight even where a keyboard leaves it too little room to tell.
    inUse = typing && typed === field ? noted(field) : null;
  };
  const later = () => { clearTimeout(waiting); waiting = setTimeout(note, STILL_MS); };
  const use = event => {
    typed = event.target;
    if (controls) used = event.target.closest(controls) ?? used;
    placed = null;
    later();
  };
  addEventListener('scroll', () => {
    // A page turned while it is still moving is not taken back to where it started to move.
    if (pageWidth() === width && !unmoved()) held = [];
    later();
  }, { passive: true });
  // A move with a keyboard open can be taken back by Safari, or make it move again. So there is a second look, and a few at most for one turn.
  const again = after => { if (--moves) showing = setTimeout(turned, after); };
  // The field being typed in goes to the middle of what the keyboard leaves in view, if any of it is covered.
  const showField = () => {
    showing = 0;
    const field = at(document.activeElement), above = visualViewport.pageTop - scrollY, end = visualViewport.height;
    const start = Math.max(0, edge() - above), top = field.top - above, bottom = field.bottom - above;
    // A phone on its side can have no room at all between its browser's bars and the keyboard. A pixel or two covers only the border.
    if (end < field.height || (top >= start - 2 && bottom <= end + 2)) return;
    // Safari brings its header back as the page goes up, and leaves it behind as the page goes down.
    const up = top < start, bar = up ? Math.max(start, staying()) : start;
    const first = moves === MOVES;
    let by = (top + bottom - end) / 2;
    // A field in the middle and still covered is under a header that stays. It then makes do with the room there is.
    if (!bar || end - bar >= field.height * (!first && Math.abs(by) < 2 ? 1 : 1.5)) by -= bar / 2;
    // With little room under the header the page goes up too far first, to come down to the field.
    else if (up && first) by -= innerHeight - end;
    if (Math.abs(by) < 1) return;
    move(window, by);
    again(STILL_MS * 2);
  };
  visualViewport.addEventListener('resize', () => {
    later();
    // The keyboard takes its new size some time after the turn. Only then is it known what it leaves in view.
    if (turned && moves && !showing) showing = setTimeout(turned, soon);
  });
  // Android first makes room for its keyboard and then brings the field into it, without a scroll of the page.
  visualViewport.addEventListener('scroll', later);
  for (const type of ['pointerdown', 'wheel', 'keydown', 'focusout']) document.addEventListener(type, () => { turned = null; clearTimeout(showing); showing = 0; });
  for (const type of ['click', 'input']) document.addEventListener(type, use);
  for (const type of ['pointerdown', 'wheel']) document.addEventListener(type, () => { typed = null; }, { passive: true });
  const putBack = () => {
    // An opened keyboard can leave a phone's page lower than it is wide, but only a turn gives it another width.
    if (pageWidth() === width) return;
    width = pageWidth();
    // Android closes the keyboard as the device is turned, and says nothing more about it. The page is then put right at once, the field with it.
    if (typing && keyboardClosed()) {
      typing = false;
      if (inUse) held = [inUse, ...held.filter(({ line }) => line !== inUse.line)];
    }
    const noted = held;
    const settle = () => {
      const shown = noted.filter(({ line }) => line.checkVisibility()), [top] = shown;
      if (!top) return;
      const [start, end] = view(), room = end - start, setup = standing(top.line), bar = staying();
      // A setup that stood beside its results before the turn too leaves the page to the line being read there.
      const read = setup && top.beside ? shown[1] : top;
      placed = scrollY;
      held = noted;
      // With a keyboard open a line in sight, not far from where it was, is left there. Safari's header comes and goes, which is not far.
      const far = Math.max(room / 4, bar + 4);
      const near = part => Math.abs(at(part.line).top - start - (room < part.room ? Math.min(part.below, room / 2) : part.below)) < far;
      if (typing && [top, read].every(part => !part || (readable(part.line, Math.max(start, edge()) - 2, end + 2) && near(part)))) return;
      // Safari can take back a sudden move there, but not one it glides through.
      const go = by => move(window, by, typing);
      // Beside its results a setup has a scroll of its own.
      const inside = () => setup && move(setup, at(top.line).top - start - Math.min(top.below, setup.clientHeight / 2, room / 2));
      if (typing) inside();
      if (width === top.wide) go(top.scroll - scrollY);
      // One that was above them until now is shown with them, both from their start. A keyboard can still cover the line. Then the line comes next.
      else if (setup && !top.beside && (!typing || moves === MOVES)) go(at(setup.parentElement).top - start - 24);
      else if (read) {
        // A line from far down a tall screen comes to the middle of a low one.
        const below = room < read.room ? Math.min(read.below, room / 2) : read.below;
        // Safari's header can have left with the page while a keyboard is open. As the page goes up it comes back.
        const free = Math.max(edge(), typing ? bar : 0);
        // What stood under the line can stand beside it now, and higher. Where there is room the page then starts with the highest.
        const { top: now, height } = at(read.line), over = together ? now - Math.min(...shown.map(({ line }) => at(line).top)) : 0;
        go(now - Math.max(free > start ? free + 8 : start, start + (over > 1 && over + 16 + height < room ? Math.max(over + 16, below) : below)));
      }
      if (!typing) inside();
      placed = scrollY;
    };
    // Safari goes to a field in use as soon as the device is turned, and its header stays at the top again only once its keyboard has turned
    // too. A field being typed in is then what stays in sight, and otherwise what was being read.
    const hold = () => {
      showing = 0;
      // What was noted while the device turned, with the keyboard not yet in its place, says nothing about the reader.
      reading = true;
      settle();
      again(STILL_MS * 8);
    };
    moves = MOVES;
    // Around that time Safari still moves the page to the field, so what is read waits a little longer.
    [turned, soon] = !typing ? [null, 0] : reading ? [hold, STILL_MS * 2] : [showField, STILL_MS];
    if (typing) return;
    // Every other part has set itself for the new width by the next frame. Safari goes to the top of the page,
    // where a phone's header is taller than further down. A short result is pinned only once the page has moved.
    frames(1, () => { settle(); settle(); frames(3, settle); });
  };
  media.addEventListener('change', putBack);
  // Most phones keep the phone arrangement both ways and a tablet the wide one, so for them the turn itself is what tells.
  onSide.addEventListener('change', putBack);
}

const CONTROLS = 'main :is(input, select, summary, button)';
export const keepLabPlace = () => keepReadingPlace(onPhone, 'main', CONTROLS);
// On a wide screen Home's example stands beside its questions, and on a narrow one under them. One fall, four positions and The extra $10 are laid out in the same way.
export const keepHomePlace = () => keepReadingPlace(onPhone, 'main', CONTROLS, 10);
