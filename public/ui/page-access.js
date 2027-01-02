import { tuckHeader } from '../lib/header-rows.js';
import { keyboardOpen, roomLeft } from '../lib/keyboard-room.js';
import { initSliderKeys } from '../lib/slider-keys.js';
import { initSliderTouch } from '../lib/slider-touch.js';

// The app uses fragments for shared scenarios; keyboard navigation must preserve them.
export function initPageAccess() {
  initSliderKeys();
  initSliderTouch();
  // Native anchors and scrollIntoView share the measured sticky-header offset.
  const header = document.querySelector('.topbar');
  const feedback = [...document.querySelectorAll('.lab-quick-result')];
  function refreshOffsets() {
    // On phones the wordmark scrolls away while primary navigation stays visible.
    tuckHeader(header);
    const bounds = header.getBoundingClientRect();
    // With a keyboard open Safari measures from the part of the page in view, and still places what is sticky from the top
    // of the page's own window. A setup beside its results would otherwise move at every scroll, and Safari after its field.
    const unseen = keyboardOpen() ? visualViewport.offsetTop - (visualViewport.pageTop - window.scrollY) : 0;
    const visibleHeight = Math.max(0, Math.min(bounds.height, bounds.bottom + unseen));
    document.documentElement.style.setProperty('--header-height', visibleHeight + 'px');
    // A scroll that starts at the top of the page ends with the header at its stuck height,
    // so a scroll target is placed under that height and not under the full header.
    const style = getComputedStyle(header);
    const stuckHeight = style.position === 'sticky' ? Math.max(0, bounds.height + Math.min(0, parseFloat(style.top) || 0)) : 0;
    document.documentElement.style.setProperty('--header-stuck-height', stuckHeight + 'px');
    document.documentElement.style.setProperty('--lab-feedback-height', Math.max(0, ...feedback.map(node => node.getBoundingClientRect().height)) + 'px');
    // On its side a phone's keyboard can leave less than the header and a lab's short result take together. The short result
    // stays under the header only while at least a line of the page still shows below it.
    for (const node of feedback) node.classList.toggle('is-unpinned', stuckHeight + node.offsetHeight + 40 > roomLeft());
  }
  refreshOffsets();
  let scheduled = false;
  function refreshNextFrame() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; refreshOffsets(); });
  }
  // iPhone Safari keeps its old scale, and the page then slides sideways, when these
  // values are written while it is still changing the page zoom. The next frame is safe.
  const observer = new ResizeObserver(refreshNextFrame);
  observer.observe(header);
  for (const node of feedback) observer.observe(node);
  window.addEventListener('scroll', refreshNextFrame, { passive: true });
  window.addEventListener('resize', refreshNextFrame);
  visualViewport.addEventListener('resize', refreshNextFrame);
  // SVG text scales with its viewBox. Keep labels at least 12 screen pixels
  // on narrow cards, including charts revealed after a workspace/tab switch.
  const charts = [...document.querySelectorAll('svg')].filter(chart => chart.querySelector('.chart-label'));
  const chartObserver = new ResizeObserver(entries => {
    for (const { target: chart, contentRect } of entries) {
      if (!contentRect.width) continue;
      const size = Math.max(12, 12 * chart.viewBox.baseVal.width / contentRect.width);
      chart.style.setProperty('--chart-label-size', size + 'px');
    }
  });
  for (const chart of charts) chartObserver.observe(chart);
  const skip = document.querySelector('.skip-link');
  const content = document.getElementById('main-content');
  skip.addEventListener('click', event => {
    event.preventDefault();
    content.focus({ preventScroll: true });
    content.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  return { refreshOffsets };
}
