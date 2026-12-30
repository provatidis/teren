import { onPhone } from './phone-order.js';

// A turned phone, or a zoomed window, lays the page out again at another width, and the browser
// lets go of the line being read. The top lines on the screen are noted while the page stands
// still. After the change the highest one still shown goes back to where it stood.
const NOTED = 6, STILL_MS = 80;
const LINES = ':is(h1, h2, h3, h4, p, li, legend, label, figcaption, dt, dd, th, td, svg[role="img"], strong, output, summary, button)';
const onSide = matchMedia('(orientation: landscape)');
const at = part => part.getBoundingClientRect();
const frames = (count, then) => requestAnimationFrame(() => count > 1 ? frames(count - 1, then) : then());
const header = () => at(document.querySelector('.topbar')).bottom;
const pageWidth = () => document.documentElement.clientWidth;
const move = (part, by) => part.scrollBy({ top: by, behavior: 'instant' });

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
export function keepReadingPlace(media, where, controls = null) {
  let held = [], used = null, waiting = 0, placed = null, width = pageWidth(), typing = false, turned = false, showing = 0;
  const unmoved = () => placed !== null && Math.abs(scrollY - placed) < 2;
  const inSight = (line, start) => {
    const { top, bottom, height } = at(line);
    return height > 1 && top >= start && (line === used ? bottom : top) < innerHeight && line.checkVisibility();
  };
  const note = () => {
    width = pageWidth();
    // An on-screen keyboard takes room from what is seen, not from the page. With another keyboard attached, a tablet shows a low bar.
    // A pinched page shows less of its width too. (Safari's scale also counts the zoom of the page, which does not.)
    typing = visualViewport.height * width / visualViewport.width < innerHeight - 20;
    // A lab nobody has touched since the last turn goes back, on the next one, to where it was before both.
    if (controls && unmoved()) return;
    placed = null;
    const start = edge();
    held = scrollY === 0 ? [] : [...document.querySelectorAll(`${where} ${LINES}`)].filter(line => inSight(line, start) && !standing(line))
      .sort((a, b) => at(a).top - at(b).top).slice(0, NOTED);
    // On its side a phone can show the middle of a chart or a table and no line at all. That one is then shown from its top.
    if (!held.length && scrollY) held = [...document.querySelectorAll('main :is(svg[role="img"], tr)')]
      .filter(part => at(part).bottom > start && at(part).top < innerHeight && part.checkVisibility()).slice(0, 1);
    if (used && inSight(used, start)) held.unshift(used);
    held = held.map(line => ({ line, beside: !!standing(line), below: Math.max(0, at(line).top - header()), room: innerHeight - header(), scroll: scrollY, wide: width }));
  };
  const later = () => { clearTimeout(waiting); waiting = setTimeout(note, STILL_MS); };
  const use = event => {
    if (controls) used = event.target.closest(controls) ?? used;
    placed = null;
    later();
  };
  addEventListener('scroll', () => {
    // A page turned while it is still moving is not taken back to where it started to move.
    if (pageWidth() === width && !unmoved()) held = [];
    later();
  }, { passive: true });
  // The field being typed in goes to the middle of what the keyboard leaves in view, if any of it is covered.
  const showField = (tries, first) => {
    showing = 0;
    const field = at(document.activeElement), above = visualViewport.pageTop - scrollY, end = visualViewport.height;
    const start = Math.max(0, edge() - above), top = field.top - above, bottom = field.bottom - above;
    // A phone on its side can have no room at all between its browser's bars and the keyboard. A pixel or two covers only the border.
    if (!tries || end < field.height || (top >= start - 2 && bottom <= end + 2)) return;
    // Safari brings its header back as the page goes up, and leaves it behind as the page goes down.
    const up = top < start, bar = up ? Math.max(start, at(document.querySelector('.topbar')).height) : start;
    let by = (top + bottom - end) / 2;
    // A field in the middle and still covered is under a header that stays. It then makes do with the room there is.
    if (!bar || end - bar >= field.height * (!first && Math.abs(by) < 2 ? 1 : 1.5)) by -= bar / 2;
    // With little room under the header the page goes up too far first, to come down to the field.
    else if (up && first) by -= innerHeight - end;
    if (Math.abs(by) < 1) return;
    move(window, by);
    showing = setTimeout(showField, STILL_MS * 2, tries - 1, false);
  };
  visualViewport.addEventListener('resize', () => {
    later();
    // The keyboard takes its new size some time after the turn. Only then can the field be put above it.
    if (turned && !showing) showing = setTimeout(showField, STILL_MS, 4, true);
  });
  for (const type of ['pointerdown', 'keydown', 'focusout']) document.addEventListener(type, () => { turned = false; clearTimeout(showing); showing = 0; });
  for (const type of ['click', 'input']) document.addEventListener(type, use);
  const putBack = () => {
    // An opened keyboard can leave a phone's page lower than it is wide, but only a turn gives it another width.
    if (pageWidth() === width) return;
    width = pageWidth();
    // While a field is typed in, that is what stays in sight, and not a line. Safari's header does not stay at the top until its keyboard has turned too.
    turned = typing;
    if (typing) return;
    const noted = held;
    const settle = () => {
      const shown = noted.filter(({ line }) => line.checkVisibility()), [top] = shown;
      if (!top) return;
      const start = header(), room = innerHeight - start, setup = standing(top.line);
      // A setup that stood beside its results before the turn too leaves the page to the line being read there.
      const read = setup && top.beside ? shown[1] : top;
      if (width === top.wide) move(window, top.scroll - scrollY);
      // One that was above them until now is shown with them, both from their start.
      else if (setup && !top.beside) move(window, at(setup.parentElement).top - start - 24);
      else if (read) {
        // A line from far down a tall screen comes to the middle of a low one.
        const below = room < read.room ? Math.min(read.below, room / 2) : read.below;
        const free = edge();
        move(window, at(read.line).top - Math.max(free > start ? free + 8 : start, start + below));
      }
      // Beside its results a setup has a scroll of its own.
      if (setup) move(setup, at(top.line).top - start - Math.min(top.below, setup.clientHeight / 2));
      placed = scrollY;
      held = noted;
    };
    // Every other part has set itself for the new width by the next frame. Safari goes to the top of the page,
    // where a phone's header is taller than further down. A short result is pinned only once the page has moved.
    frames(1, () => { settle(); settle(); frames(3, settle); });
  };
  media.addEventListener('change', putBack);
  // Most phones keep the phone arrangement both ways and a tablet the wide one, so for them the turn itself is what tells.
  onSide.addEventListener('change', putBack);
}

export const keepLabPlace = () => keepReadingPlace(onPhone, 'main', 'main :is(input, select, summary, button)');
