import { loanModel, loanModelForInput } from '../models/loan-models.js';
import { LIQUIDATION_MODEL, LIQUIDATION_LIMITS, validateLiquidation } from '../models/loan-explanations.js';
import { LEARNING_ROUTES } from './entry-links.js';
import { LINKED_SETUP } from './setup-address.js';

export function isLendingLessonExample() {
  return new URLSearchParams(location.search).get('from') === 'lesson';
}

// kept: what the lab says of the reader's own setup, when the link names that one.
export function linkedSetupNote(kept) {
  return isLendingLessonExample()
    ? 'Lesson setup. Copy a link or save a named experiment to keep your changes.'
    : kept || LINKED_SETUP;
}

// A lesson link can name the part of a lab its subject is on ("show"), and the
// lesson whose question belongs there ("ask"). Both are read once and leave the
// address. "from=lesson" stays for as long as the reader is in that example:
// it is what keeps a lesson example from overwriting their own saved setup.
const PLACES = {
  loan: ['price', 'loan', 'time', 'health', 'balances', 'responses'],
  loop: ['outcome', 'unwind'],
  lst: ['discount', 'liquidation'],
};
// Each question a lesson hands over: the place it belongs to and the lab's own words for it.
// The reader can change the inputs beside it, so it states no number or result they can
// change, its question has an answer whatever they set, and it names no control that only
// one screen size has.
const ASKS = {
  supply: { place: 'price', route: 'lending.html#lesson=supply',
    copy: 'Lower ETH’s price again. What happens to your supplied ETH, and to its dollar value?' },
  borrow: { place: 'loan', route: 'lending.html#lesson=borrow',
    copy: 'Keep ETH at $1,800. Borrow less in your starting loan. What happens to the health factor?' },
  conditions: { place: 'time', route: 'lending.html#lesson=conditions',
    copy: 'Move the elapsed time from the start to one year. How do the supply and borrow rates explain what happens to the health factor?' },
  respond: { place: 'responses', route: 'lending.html#lesson=respond',
    copy: 'At $1,500, spend the same $1,000 each way. Then let ETH fall again. Which of the two becomes eligible for liquidation first?' },
  unwind: { place: 'unwind', route: 'lending.html#loop-lesson=unwind',
    copy: 'Step through until the debt reaches zero. Where is the ETH you’re keeping? Take the last step.' },
  discount: { place: 'discount', route: 'lending.html#lst-lesson=discount',
    copy: 'Move the market discount. Can it push this loan below a health factor of 1?' },
  bonus: { place: 'liquidation', route: 'lending.html#lst-lesson=discount',
    copy: 'Keep the debt repaid at 50%. Raise the liquidation bonus. Does more debt get repaid, or is more wstETH removed?' },
};
const labOf = place => Object.keys(PLACES).find(lab => PLACES[lab].includes(place)) || null;

// The address a lesson's link opens: the lab page, where to land, and whose question to show.
export function lessonLabPath(place, ask) {
  if (place !== undefined && !labOf(place)) throw new RangeError('Choose a place in a lending lab.');
  if (ask !== undefined && (!Object.hasOwn(ASKS, ask) || ASKS[ask].place !== place)) throw new RangeError('That question belongs to another place.');
  return 'lending.html?from=lesson' + (place ? '&show=' + place : '') + (ask ? '&ask=' + ask : '');
}

// What a lesson's link asks of the lab. search: what is left of the address once it is read.
// fbclid goes too, the tag Facebook adds to a link. From an address with it, Firefox tells the next
// page only the site it came from, and a lesson could not lead back to the setup in this lab.
export function readLessonArrival(search = location.search) {
  const params = new URLSearchParams(search);
  const one = key => params.getAll(key).length === 1 ? params.get(key) : null;
  const marked = ['show', 'ask', 'fbclid'].some(name => params.has(name));
  const place = one('from') === 'lesson' && labOf(one('show')) ? one('show') : null;
  const ask = place && Object.hasOwn(ASKS, one('ask') ?? '') && ASKS[one('ask')].place === place ? one('ask') : null;
  for (const name of ['show', 'ask', 'fbclid']) params.delete(name);
  const rest = params.toString();
  return { lab: place ? labOf(place) : null, place, ask, marked, search: rest ? '?' + rest : '' };
}

// The line a lab shows beside the control a lesson's question names, headed by the lesson's name.
export function lendingPrompt(ask) {
  return Object.hasOwn(ASKS, ask ?? '') ? { label: 'From ' + LEARNING_ROUTES[ASKS[ask].route] + ':', copy: ASKS[ask].copy } : null;
}

export function loanHash(input, liquidation) {
  const { LOAN_MODEL, keys, validateLoan } = loanModelForInput(input);
  if (Object.keys(validateLoan(input)).length) throw new RangeError('Use a valid loan setup.');
  const params = new URLSearchParams({ loan: LOAN_MODEL });
  for (const key of keys) params.set(key, String(input[key]));
  if (liquidation) {
    if (Object.keys(validateLiquidation(liquidation)).length) throw new RangeError('Use valid liquidation assumptions.');
    params.set('liquidation', LIQUIDATION_MODEL);
    for (const key of Object.keys(LIQUIDATION_LIMITS)) params.set(key, String(liquidation[key]));
  }
  return '#' + params;
}

export function readLoanHash(hash) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  if (!params.has('loan')) return { status: 'none' };
  const model = loanModel(params.get('loan'));
  if (hash.length > 2000 || !model) return { status: 'invalid' };
  const { keys, LOAN_LIMITS, validateLoan } = model;
  const allowed = ['loan', ...keys, 'liquidation', ...Object.keys(LIQUIDATION_LIMITS)];
  if ([...params.keys()].some(key => !allowed.includes(key) || params.getAll(key).length !== 1)) return { status: 'invalid' };
  const input = {};
  for (const key of Object.keys(LOAN_LIMITS)) {
    const value = params.get(key);
    if (value === null || value.trim() === '') return { status: 'invalid' };
    input[key] = Number(value);
  }
  if (!['true', 'false'].includes(params.get('collateralEnabled'))) return { status: 'invalid' };
  input.collateralEnabled = params.get('collateralEnabled') === 'true';
  if (keys.includes('interestMode')) input.interestMode = params.get('interestMode');
  if (Object.keys(validateLoan(input)).length) return { status: 'invalid' };
  const extra = Object.keys(LIQUIDATION_LIMITS);
  if (!params.has('liquidation')) return extra.some(key => params.has(key)) ? { status: 'invalid' } : { status: 'ready', input };
  if (params.get('liquidation') !== LIQUIDATION_MODEL || extra.some(key => !params.get(key)?.trim())) return { status: 'invalid' };
  const liquidation = Object.fromEntries(extra.map(key => [key, Number(params.get(key))]));
  return Object.keys(validateLiquidation(liquidation)).length ? { status: 'invalid' } : { status: 'ready', input, liquidation };
}
