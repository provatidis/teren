// A yield lesson's link opens its setup as a lesson example, and the recorded sDAI
// month opens itself as an example too. "from=lesson" or "from=case" marks
// it and stays in the address: the lab reads it again on a reload, and it is
// what keeps an example out of the reader's own saved setup. A link can
// also name the part of the lab its subject is on ("show") and, for an answer
// link, the lesson's question ("ask"). Both are read once and leave the address,
// so a reload or a copied address never brings a question back.
const SOURCES = ['lesson', 'case'];
// 'path' is the panel with the slider; 'split' the one with the two buyers, which a phone shows below it.
const PLACES = ['path', 'split'];
// The words a lab shows always come from this file, never from the address. They
// use the lab's own labels and state no rate and no price: the reader can change
// both while the question is on screen, and the lines beside it show them.
const ASKS = {
  falling: { from: 'lesson', place: 'path', label: 'From lesson 3:', copy: 'Move the rate change later. By maturity, can the interest cover what the YT buyer paid?' },
  // The recorded month asks lesson 3's question of itself: the vote came on day 13 of 30.
  later: { from: 'case', place: 'path', label: 'From A month of sDAI:', copy: 'Move the rate change later. By maturity, can the interest cover what the YT buyer paid?' },
};

// The recorded month in the lab's terms: 30 days, 5% then 15% from day 13, and the
// YT price the simulated 100 DAI purchase paid, 100 / 22,713. The lab counts whole
// days, ends at maturity and takes its own 5% fee, so its figures sit near the record's.
export const SDAI_MONTH_PATH = 'yield.html?from=case&show=path&ask=later#yield=pendle-split-v1&ytPrice=0.0044&days=30&firstApy=5&secondApy=15&switchDay=13&budget=100';

// Home's yield example opens the lab at its chart. It is the reader's own to change, as Home's
// other two are, so edits are kept: "from=home" is not an example. It stays in the address, so
// that a reload does not call the setup shared.
export function yieldFromHome(search) {
  const from = new URLSearchParams(search).getAll('from');
  return from.length === 1 && from[0] === 'home';
}

// Which kind of example the address opens, if any.
export function yieldExampleSource(search) {
  const params = new URLSearchParams(search);
  return params.getAll('from').length === 1 && SOURCES.includes(params.get('from')) ? params.get('from') : null;
}

// The address a lesson's link opens: the lab page, where to land, and which question to show.
export function yieldLessonPath(place, ask) {
  if (place !== undefined && !PLACES.includes(place)) throw new RangeError('Choose a place in the yield lab.');
  if (ask !== undefined && (!Object.hasOwn(ASKS, ask) || ASKS[ask].place !== place || ASKS[ask].from !== 'lesson')) throw new RangeError('That question belongs to another place.');
  return 'yield.html?from=lesson' + (place ? '&show=' + place : '') + (ask ? '&ask=' + ask : '');
}

// What a lesson's link, the recorded month's or Home's asks of the lab. search: what is left of the address once it is read.
export function readYieldArrival(search) {
  const params = new URLSearchParams(search);
  const one = key => params.getAll(key).length === 1 ? params.get(key) : null;
  const marked = params.has('show') || params.has('ask');
  const from = yieldExampleSource(search);
  const place = (from || yieldFromHome(search)) && PLACES.includes(one('show')) ? one('show') : null;
  const ask = place && Object.hasOwn(ASKS, one('ask') ?? '') && ASKS[one('ask')].place === place && ASKS[one('ask')].from === from ? one('ask') : null;
  params.delete('show'); params.delete('ask');
  const rest = params.toString();
  return { place, ask, marked, search: rest ? '?' + rest : '' };
}

// The line the lab shows beside the control a lesson's question names.
export function yieldPrompt(ask) {
  return Object.hasOwn(ASKS, ask ?? '') ? { label: ASKS[ask].label, copy: ASKS[ask].copy } : null;
}
