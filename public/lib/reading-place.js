// A turned phone, or a zoomed window, lays the page out again at another width, and the browser
// lets go of the line being read. The top lines on the screen are noted while the page stands
// still. After the change the highest one still shown goes back to where it stood.
const NOTED = 6, STILL_MS = 80;
const header = () => document.querySelector('.topbar').getBoundingClientRect().bottom;

export function keepReadingPlace(media, lines) {
  let held = [], waiting = 0;
  const note = () => {
    const edge = header();
    held = scrollY === 0 ? [] : [...document.querySelectorAll(lines)]
      .map(line => ({ line, below: line.getBoundingClientRect().top - edge }))
      .filter(({ line, below }) => below >= 0 && below < innerHeight - edge && line.checkVisibility())
      .sort((a, b) => a.below - b.below).slice(0, NOTED);
  };
  const later = () => { clearTimeout(waiting); waiting = setTimeout(note, STILL_MS); };
  addEventListener('scroll', later, { passive: true });
  document.addEventListener('click', later);
  // Every other part has set itself for the new width by the next frame.
  media.addEventListener('change', () => {
    const noted = held;
    requestAnimationFrame(() => {
      const top = noted.find(({ line }) => line.checkVisibility());
      if (!top) return;
      const settle = () => {
        const edge = header(), place = edge + Math.min(top.below, (innerHeight - edge) / 2);
        scrollBy({ top: top.line.getBoundingClientRect().top - place, behavior: 'instant' });
      };
      // Safari goes to the top of the page, where a phone's header is taller than further down.
      settle(); settle();
    });
  });
}
