// A page that keeps room for its longest sentences measures that room, and measures it again here: when the window gets
// another width, and when the text gets another size or spacing. Firefox can enlarge the text alone, and an extension can
// space it out, and neither tells the page. So a few characters, out of sight, are watched for it.
export function watchTextRoom(measure) {
  let width = innerWidth, started = false;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; measure(); } });
  const sample = document.createElement('span');
  sample.textContent = '0 0';
  sample.setAttribute('aria-hidden', 'true');
  Object.assign(sample.style, { position: 'absolute', top: 0, left: 0, whiteSpace: 'pre', visibility: 'hidden', pointerEvents: 'none' });
  document.body.append(sample);
  // The first answer is the size the page has already been measured at.
  new ResizeObserver(() => { if (started) measure(); started = true; }).observe(sample);
}
