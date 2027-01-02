import { tuckHeader } from './lib/header-rows.js';
import { keepLabPlace } from './lib/reading-place.js';

// Methods and About are plain pages, and read the same without this. Turned, a phone keeps the line being read, as in a lab.
keepLabPlace();

// Text enlarged on its own can put the topics on a row under the logo, which then scrolls away as it does on a zoomed phone.
const header = document.querySelector('.topbar');
new ResizeObserver(() => requestAnimationFrame(() => tuckHeader(header))).observe(header);
