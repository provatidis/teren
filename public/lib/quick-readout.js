// On a phone a lab's short result stays under the header only while the result itself is out of view.
// result: gives the number it repeats. start: what the reader passes before the short result can show.
// apart: a part with results of its own at another price. The short result would contradict them, so it steps aside.
export function followReadout(readout, result, button, start, apart = null) {
  let instead = null;
  function place() {
    const header = document.querySelector('.topbar').getBoundingClientRect().bottom, number = result().getBoundingClientRect();
    const passed = start.getBoundingClientRect().bottom <= header;
    const other = apart?.getBoundingClientRect(), besideOther = !!other?.height && other.top < innerHeight && other.bottom > header;
    readout.classList.toggle('is-away', passed && !besideOther && (number.top < header || number.bottom > innerHeight));
    const label = instead ?? (number.top < header ? 'Full result ↑' : 'Full result ↓');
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
