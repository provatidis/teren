// Dragging a slider should move its bars with the thumb, without easing behind
// it. Mark the page from the first press on a range input until it is released;
// styles/motion.css eases bars only outside that window.
export function initMotion(root = document.documentElement) {
  const isSlider = target => target instanceof HTMLInputElement && target.type === 'range';
  const start = event => { if (isSlider(event.target)) root.dataset.scrubbing = 'true'; };
  const end = () => { delete root.dataset.scrubbing; };
  addEventListener('pointerdown', start, true);
  // Any later release clears the mark, so a missed pointerup cannot leave it set.
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, end, true);
  // Pressing a slider can blur a just-edited number field. Its change event
  // arrives after pointerdown, while the slider drag is only beginning.
  addEventListener('change', event => { if (isSlider(event.target)) end(); }, true);
}
