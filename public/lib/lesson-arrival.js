// A lesson's lab link says which lesson the reader came from. The marker sits in
// the address's query, outside the lab's own strict link, and holds a lesson
// number only. The words a lab shows always come from this file, never from
// the address. The lab removes the marker once it has read it, so reloading,
// copying, saving or sharing never brings the prompt back.
import { usd } from './format.js';

const PARAM = 'from';
// The lab that shows each lesson's prompt. A lesson missing here carries no marker.
const LABS = { 1: 'sandbox', 2: 'sandbox', 3: 'full', 4: 'full', 5: 'full', 6: 'range', 7: 'full' };

export const arrivalQuery = lesson => Object.hasOwn(LABS, lesson) ? '?' + PARAM + '=lesson-' + lesson : '';

export function readArrival(search) {
  const params = new URLSearchParams(search), marked = params.has(PARAM);
  const values = params.getAll(PARAM), match = values.length === 1 ? /^lesson-([1-9])$/.exec(values[0]) : null;
  const lesson = match && Object.hasOwn(LABS, match[1]) ? Number(match[1]) : null;
  params.delete(PARAM);
  const rest = params.toString();
  return { lesson, lab: lesson ? LABS[lesson] : null, marked, search: rest ? '?' + rest : '' };
}

const EMPTY = 1e-9;
// The prompt sits beside the control the reader came to use, in the lab's own words.
export function sandboxPrompt(lesson, wallet) {
  if (lesson === 1) return { label: 'From lesson 1:', copy: 'Try two trade sizes before you execute either. What happens to the average price?' };
  if (lesson !== 2) return null;
  // The sandbox is saved in the browser. A reader who spent a token earlier cannot
  // add liquidity yet, and the site never resets their sandbox for them.
  const missing = wallet.lp > EMPTY ? '' : wallet.eth <= EMPTY ? 'ETH' : wallet.usdc <= EMPTY ? 'USDC' : '';
  return { label: 'From lesson 2:', copy: 'Add liquidity, make a trade, then compare what you could withdraw with what you put in.',
    blocked: missing ? 'Your virtual wallet has no ' + missing + ' left. Swap some ' + (missing === 'ETH' ? 'USDC' : 'ETH') + ' for it, or reset the sandbox, first.' : '' };
}

// Lessons 3 to 7 open a scenario in the full-range or the range lab. Each prompt
// sits beside the control it names and uses the lab's labels: "initial
// investment" and "the ETH and USDC you can withdraw", not "your start" and
// "your claim". scenario: the inputs the link opened.
export function labPrompt(lesson, scenario) {
  const copy = {
    3: () => 'Move ETH away from its starting price, then bring it back. What happens to the ETH and USDC you can withdraw?',
    // After a fall no fee amount gives a gain that trails holding, so the task is the mirror image.
    4: () => scenario.futurePrice < scenario.initialPrice
      ? 'Keep ETH at ' + usd(scenario.futurePrice) + '. Can fees put you ahead of holding while you’re still down on your initial investment?'
      : scenario.futurePrice > scenario.initialPrice ? 'Add fees. Can you gain on your initial investment and still trail holding?'
        : 'Change the future price, then add fees. Compare the result with your initial investment and with holding.',
    5: () => 'Match holding, then move the price. Does the match hold?',
    6: () => 'Move the price past each edge. Where does your range run out of a token?',
    // Asked of any example the link opens, whether or not it matched holding in the lesson.
    7: () => 'Add a cost. How does your example compare with holding now?',
  }[lesson];
  return copy ? { label: 'From lesson ' + lesson + ':', copy: copy() } : null;
}
