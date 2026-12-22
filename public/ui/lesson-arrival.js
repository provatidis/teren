import { readArrival } from '../lib/lesson-arrival.js';

// Keep the lab with this history entry so reload and Back preserve the example.
// The prompt is shown only on arrival, and copying the address carries neither.
export function initLessonArrival() {
  const arrival = readArrival(location.search);
  if (arrival.marked) history.replaceState({ ...history.state, terenLessonLab: arrival.lab }, '', location.pathname + arrival.search + location.hash);
  return arrival;
}
