import { readLessonArrival } from '../lib/lending-links.js';

// Read once, as the page starts and before any lab draws. The landing place and
// the question leave the address, so a reload keeps the reader where they were
// and never brings a prompt back. "from=lesson" stays: see lib/lending-links.js.
export function initLendingArrival() {
  const arrival = readLessonArrival(location.search);
  if (arrival.marked) history.replaceState(history.state, '', location.pathname + arrival.search + location.hash);
  return arrival;
}
