// A message stands under the button it answers. One that answers none, or whose place is out of sight, stands in
// `rest`. Only one shows. When one above the pressed button goes, the page follows, so the button stays under the
// reader's finger.
export function createButtonMessages({ rest, places, inSight = () => true }) {
  const $ = id => document.getElementById(id);
  return function say(message, source = null, failed = false) {
    const place = (inSight() && places[source]) || rest;
    const above = $(place).previousElementSibling, before = above.getBoundingClientRect().top;
    for (const id of new Set([rest, ...Object.values(places)])) {
      $(id).textContent = id === place ? message : '';
      $(id).dataset.error = String(id === place && failed);
    }
    const moved = above.getBoundingClientRect().top - before;
    if (moved) scrollBy({ top: moved, behavior: 'instant' });
  };
}
