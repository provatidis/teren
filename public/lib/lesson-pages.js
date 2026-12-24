// Every lesson has a page of its own at a short address. Its route, the page and fragment
// it used to live at, is still the name it goes by: progress, bookmarks and each lab's
// prompt are kept under it, and a link to it opens the lesson at its address.
const ADDRESSES = Object.freeze({
  'learn.html#lesson=swap-impact': 'price-impact',
  'learn.html#lesson=pool-share': 'pool-share',
  'learn.html#lesson=token-balances': 'pool-balances',
  'learn.html#lesson=loss-vs-profit': 'impermanent-loss',
  'learn.html#lesson=fee-break-even': 'break-even-fees',
  'learn.html#lesson=range-boundaries': 'concentrated-liquidity',
  'learn.html#lesson=final-challenge': 'liquidity-challenge',
  'learn.html#manage=range-width': 'range-width',
  'learn.html#manage=fee-tiers': 'fee-tiers',
  'learn.html#manage=range-management': 'out-of-range',
  'learn.html#applied=fees-over-time': 'where-fees-go',
  'learn.html#applied=claim-tokens': 'what-a-position-holds',
  'learn.html#applied=period-vs-holding': 'position-vs-holding',
  'lending.html#lesson=supply': 'supply-and-collateral',
  'lending.html#lesson=borrow': 'borrowing',
  'lending.html#lesson=conditions': 'health-factor',
  'lending.html#lesson=respond': 'repay-or-add-collateral',
  'lending.html#loop-lesson=build': 'borrowing-loop',
  'lending.html#loop-lesson=stress': 'loop-price-fall',
  'lending.html#loop-lesson=unwind': 'unwind-a-loop',
  'lending.html#lst-lesson=discount': 'wsteth-discount',
  'yield-learn.html#lesson=split': 'pt-and-yt',
  'yield-learn.html#lesson=buyers': 'why-buy-pt-or-yt',
  'yield-learn.html#lesson=timing': 'yield-timing',
  'yield-learn.html#lesson=exit': 'sell-yield-early',
});
const ROUTES = Object.freeze(Object.fromEntries(Object.entries(ADDRESSES).map(([route, address]) => [address, route])));
export const LESSON_ADDRESSES = Object.freeze(Object.values(ADDRESSES));

export function lessonAddress(route) {
  if (!Object.hasOwn(ADDRESSES, route)) throw new RangeError('No lesson goes by ' + route);
  return ADDRESSES[route];
}
export const lessonRoute = address => Object.hasOwn(ROUTES, address) ? ROUTES[address] : null;

// The lesson an older link names, or null. The first lesson's pilot added a layout to its
// link, and one recorded lesson had another name before it changed its subject.
const FORMER = Object.freeze({
  'lesson=swap-impact&layout=play': 'lesson=swap-impact',
  'applied=between-samples': 'applied=claim-tokens',
});
export function lessonFromLink(page, hash) {
  const name = new URLSearchParams(hash.replace(/^#/, '')).toString();
  const route = page + '#' + (FORMER[name] ?? name);
  return Object.hasOwn(ADDRESSES, route) ? route : null;
}

// The address a path ends in, when it is a lesson's page. The host serves it with or without .html.
export function lessonAt(pathname) {
  const address = pathname.slice(pathname.lastIndexOf('/') + 1).replace(/\.html$/, '');
  return Object.hasOwn(ROUTES, address) ? address : null;
}

// The lesson this page holds, as one chapter names it. Null on another chapter's page.
export function pageLesson(prefix, address = document.body.dataset.lesson) {
  const route = lessonRoute(address);
  return route?.startsWith(prefix) ? route.slice(prefix.length) : null;
}
