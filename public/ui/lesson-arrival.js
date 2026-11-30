import { readArrival } from '../lib/lesson-arrival.js';

// Read which lesson the reader came from, then take the marker out of the address.
export function initLessonArrival() {
  const arrival = readArrival(location.search);
  if (arrival.marked) history.replaceState(history.state, '', location.pathname + arrival.search + location.hash);
  return arrival;
}
