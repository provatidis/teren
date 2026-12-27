// On a wide screen a lab's setup scrolls inside its own card when it is taller than the window.
// While something waits below, the card's foot says so; pressing it moves the card on.
export function markMoreSettings(card) {
  if (!card) return;
  const foot = document.createElement('div'), button = document.createElement('button');
  foot.className = 'more-settings'; foot.hidden = true;
  // The fields themselves bring the card along for a keyboard or a screen reader, so the button is there for a pointer only.
  foot.setAttribute('aria-hidden', 'true'); button.tabIndex = -1;
  button.type = 'button'; button.className = 'text-button'; button.textContent = 'More settings ↓';
  button.addEventListener('mousedown', event => event.preventDefault());
  foot.append(button); card.append(foot);
  const left = () => card.scrollHeight - card.clientHeight - card.scrollTop;
  function place() {
    const { paddingBottom, overflowY } = getComputedStyle(card), edge = parseFloat(paddingBottom);
    // A card's foot covers its padding. A column of cards has none, and keeps their borders in sight.
    foot.style.setProperty('--edge', edge + 'px'); foot.style.setProperty('--side', edge ? -edge + 'px' : '1px');
    foot.hidden = left() < 24 || !/auto|scroll/.test(overflowY);
  }
  button.addEventListener('click', () => {
    const step = card.clientHeight * 0.75;
    card.scrollBy({ top: left() < step * 1.25 ? left() : step, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  card.addEventListener('scroll', place, { passive: true });
  const watch = new ResizeObserver(place);
  watch.observe(card); for (const child of card.children) if (child !== foot) watch.observe(child);
  place();
}
