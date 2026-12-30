// Android moves a slider to where a finger touches it before it knows whether that finger will drag the slider or
// scroll the page. A page scrolled from a slider would then change its number. So the first move under a finger waits
// for the next one, which only a drag makes, or for the finger to lift. A scroll ends it with nothing changed.
export function initSliderTouch() {
  let held = null;
  addEventListener('pointerdown', ({ target, pointerType, isPrimary }) => {
    const slider = pointerType === 'touch' && isPrimary && target instanceof HTMLInputElement && target.type === 'range';
    held = slider ? { slider: target, was: target.value, wanted: null } : null;
  }, true);
  addEventListener('input', event => {
    if (!held || event.target !== held.slider) return;
    const { slider, was, wanted } = held;
    if (slider.value !== was && (wanted !== null || held.moved)) { held = null; return; }
    held.wanted = slider.value === was ? null : slider.value;
    slider.value = was;
    event.stopImmediatePropagation();
  }, true);
  // Other browsers move a slider only once the finger moves. Nothing waits there.
  addEventListener('touchmove', () => { if (held && held.wanted === null) held.moved = true; }, { capture: true, passive: true });
  addEventListener('pointerup', () => {
    const tapped = held;
    held = null;
    if (!tapped || tapped.wanted === null) return;
    tapped.slider.value = tapped.wanted;
    tapped.slider.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  addEventListener('pointercancel', () => { held = null; }, true);
}
