// On a phone a lab's short result stays under the header only while the result itself is out of view.
// result: gives the number it repeats, or several of which one in view is enough. start: what the reader passes before the short result can show. It stands first in its lab, and the short result leaves with that lab.
// apart: a part with results of its own at another price. The short result would contradict them, so it steps aside.
export function followReadout(readout, result, button, start, apart = null) {
  let instead = null;
  function place() {
    const header = document.querySelector('.topbar').getBoundingClientRect().bottom, numbers = [result()].flat().map(number => number.getBoundingClientRect());
    const passed = start.getBoundingClientRect().bottom <= header, inLab = start.parentElement.getBoundingClientRect().bottom > readout.getBoundingClientRect().bottom;
    const other = apart?.getBoundingClientRect(), besideOther = !!other?.height && other.top < innerHeight && other.bottom > header;
    readout.classList.toggle('is-away', passed && inLab && !besideOther && numbers.every(number => number.top < header || number.bottom > innerHeight));
    const label = instead ?? (numbers[0].top < header ? 'Full result ↑' : 'Full result ↓');
    if (button.textContent !== label) button.textContent = label;
  }
  let waiting = false;
  function soon() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; place(); });
  }
  window.addEventListener('scroll', soon, { passive: true });
  window.addEventListener('resize', soon);
  // A part that opens or closes moves the result without a scroll.
  new ResizeObserver(soon).observe(start.parentElement);
  place();
  // Another label for the button, such as the way to an unfinished field.
  return { label(text) { instead = text; if (text) button.textContent = text; soon(); } };
}
