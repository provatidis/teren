// A yield lesson's link opens its setup as a lesson example. "from=lesson" marks
// it and stays in the address: the lab reads it again on a reload, and it is
// what keeps a lesson example out of the reader's own saved setup. A link can
// also name the part of the lab its subject is on ("show") and, for an answer
// link, the lesson's question ("ask"). Both are read once and leave the address,
// so a reload or a copied address never brings a question back.
const PLACES = ['path'];
// The words a lab shows always come from this file, never from the address. They
// use the lab's own labels and state no rate and no price: the reader can change
// both while the question is on screen, and the lines beside it show them.
const ASKS = {
  falling: { place: 'path', label: 'From lesson 3:', copy: 'Move the rate change later. By maturity, can the interest cover what the YT buyer paid?' },
};

// The address a lesson's link opens: the lab page, where to land, and which question to show.
export function yieldLessonPath(place, ask) {
  if (place !== undefined && !PLACES.includes(place)) throw new RangeError('Choose a place in the yield lab.');
  if (ask !== undefined && (!Object.hasOwn(ASKS, ask) || ASKS[ask].place !== place)) throw new RangeError('That question belongs to another place.');
  return 'yield.html?from=lesson' + (place ? '&show=' + place : '') + (ask ? '&ask=' + ask : '');
}

// What a lesson's link asks of the lab. search: what is left of the address once it is read.
export function readYieldArrival(search) {
  const params = new URLSearchParams(search);
  const one = key => params.getAll(key).length === 1 ? params.get(key) : null;
  const marked = params.has('show') || params.has('ask');
  const place = one('from') === 'lesson' && PLACES.includes(one('show')) ? one('show') : null;
  const ask = place && Object.hasOwn(ASKS, one('ask') ?? '') && ASKS[one('ask')].place === place ? one('ask') : null;
  params.delete('show'); params.delete('ask');
  const rest = params.toString();
  return { place, ask, marked, search: rest ? '?' + rest : '' };
}

// The line the lab shows beside the control a lesson's question names.
export function yieldPrompt(ask) {
  return Object.hasOwn(ASKS, ask ?? '') ? { label: ASKS[ask].label, copy: ASKS[ask].copy } : null;
}
