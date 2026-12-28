// One press of an arrow key moves a slider without steps by a hundredth of its length, as Chrome
// and Safari do by themselves. Firefox moves it by one: a dollar, or a day out of five years.
// Home, End and the page keys are the browser's own.
const DIRECTION = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

export function sliderAfterArrow(value, { min, max }, direction) {
  return Math.max(min, Math.min(max, Number((value + direction * (max - min) / 100).toPrecision(12))));
}

export function initSliderKeys() {
  document.addEventListener('keydown', event => {
    const slider = event.target, direction = DIRECTION[event.key];
    if (!direction || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!(slider instanceof HTMLInputElement) || slider.type !== 'range' || slider.step !== 'any') return;
    event.preventDefault();
    const value = Number(slider.value), next = sliderAfterArrow(value, { min: Number(slider.min), max: Number(slider.max) }, direction);
    if (next === value) return;
    slider.value = next;
    for (const type of ['input', 'change']) slider.dispatchEvent(new Event(type, { bubbles: true }));
  });
}
