import { onPhone } from './phone-order.js';

// A turned phone, or a zoomed window, lays the page out again at another width, and the browser
// lets go of the line being read. The top lines on the screen are noted while the page stands
// still. After the change the highest one still shown goes back to where it stood.
const NOTED = 6, STILL_MS = 80;
const at = part => part.getBoundingClientRect();
const frames = (count, then) => requestAnimationFrame(() => count > 1 ? frames(count - 1, then) : then());
const header = () => at(document.querySelector('.topbar')).bottom;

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

// controls: what a lab is worked with. The one used last comes before the lines, while it is on the screen.
export function keepReadingPlace(media, lines, controls = null) {
  let held = [], used = null, waiting = 0, placed = null;
  const inSight = (line, start) => {
    const { top, bottom, height } = at(line);
    return height > 1 && top >= start && (line === used ? bottom : top) < innerHeight && line.checkVisibility();
  };
  const note = () => {
    // A lab nobody has touched since the last turn goes back, on the next one, to where it was before both.
    if (controls && placed !== null && Math.abs(scrollY - placed) < 2) return;
    placed = null;
    const start = edge();
    held = scrollY === 0 ? [] : [...document.querySelectorAll(lines)].filter(line => inSight(line, start) && !standing(line))
      .sort((a, b) => at(a).top - at(b).top).slice(0, NOTED);
    if (used && inSight(used, start)) held.unshift(used);
    held = held.map(line => ({ line, below: at(line).top - header(), room: innerHeight - header(), scroll: scrollY, phone: media.matches }));
  };
  const later = () => { clearTimeout(waiting); waiting = setTimeout(note, STILL_MS); };
  const use = event => {
    if (controls) used = event.target.closest(controls) ?? used;
    placed = null;
    later();
  };
  addEventListener('scroll', later, { passive: true });
  for (const type of ['click', 'input']) document.addEventListener(type, use);
  media.addEventListener('change', () => {
    const noted = held;
    const settle = () => {
      const top = noted.find(({ line }) => line.checkVisibility());
      if (!top) return;
      const start = header(), room = innerHeight - start, setup = standing(top.line);
      const move = (part, by) => part.scrollBy({ top: by, behavior: 'instant' });
      if (setup) {
        // Beside its results a setup has a scroll of its own. The page shows both from their start, or goes back to the results it was at.
        move(window, media.matches === top.phone ? top.scroll - scrollY : at(setup.parentElement).top - start - 24);
        move(setup, at(top.line).top - start - Math.min(top.below, setup.clientHeight / 2));
      } else {
        // A line from far down a tall screen comes to the middle of a low one.
        const below = room < top.room ? Math.min(top.below, room / 2) : top.below;
        const free = edge();
        move(window, at(top.line).top - Math.max(free > start ? free + 8 : start, start + below));
      }
      placed = scrollY;
    };
    // Every other part has set itself for the new width by the next frame. Safari goes to the top of the page,
    // where a phone's header is taller than further down. A short result is pinned only once the page has moved.
    frames(1, () => { settle(); settle(); frames(3, settle); });
  });
}

export const keepLabPlace = () => keepReadingPlace(onPhone,
  'main :is(h1, h2, h3, h4, p, li, legend, label, figcaption, dt, dd, th, td, strong, output, summary, button)',
  'main :is(input, select, summary, button)');
