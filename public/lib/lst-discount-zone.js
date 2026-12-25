import { calculateLST, validateLST } from '../models/lst-loop-v2.js';
import { fmt } from './format.js';
import { healthLabel, loanStatus } from './lending-presentation.js';
import { keepRoom, longest } from './steady-lines.js';

// The discount at which a loop reaches its liquidation boundary after the chosen time. Only an oracle that
// follows the market moves with the discount, so with any other it is null, as it is without debt.
export const boundaryDiscount = ({ input, end, rate, boundaryPrice }) =>
  end.debt === 0 || input.oracleMode !== 'market' ? null : (1 - boundaryPrice / rate) * 100;

export function discountEdge(result) {
  const at = boundaryDiscount(result);
  return at === null || at < 0 ? 'Same at any discount' : 'Boundary: ' + fmt(at, 2) + '% discount';
}

// Where the stripes start on a slider that ends at the largest discount: 0 for all of it, null for none.
export function stripedFrom(result, largest) {
  if (!result || result.end.debt === 0) return null;
  const at = boundaryDiscount(result) ?? (result.end.status === 'eligible' ? 0 : largest);
  return at < largest ? Math.max(0, at) : null;
}

const IGNORES = 'The lender ignores the discount.';
const keyText = comparing => 'Striped = eligible for liquidation.' + (comparing ? ' Top: your setup. Bottom: reference.' : '');

// Stripes on the market-discount slider, and each loop's status beside it: in the card between the two
// sliders on a phone, under the choice of oracle on a wider page.
export function initDiscountZone() {
  const $ = id => document.getElementById('lst-' + id);
  const largest = Number($('discount').max), longestTime = Number($('days').max);
  let roomsFor = null, stripedWith = []; // stripedWith: the oracles that can stripe the slider at some time

  // With either oracle, so that choosing the other one moves nothing around the slider.
  const everyTime = input => ['rate', 'market'].flatMap(oracleMode => [0, input.rateChange ? input.changeDay : 0, longestTime].map(days => ({ ...input, oracleMode, days })))
    .filter(other => !Object.keys(validateLST(other)).length).map(calculateLST);
  function makeRoom(result, reference, comparing) {
    const setup = JSON.stringify([comparing, ...[result, reference].map(one => one && { ...one.input, oracleMode: null, days: null, discount: null })]);
    if (setup === roomsFor) return;
    roomsFor = setup;
    const mine = everyTime(result.input), others = reference ? everyTime(reference.input) : [];
    // "Above the liquidation boundary" is the longest of a loan's three states.
    for (const [part, results] of [['carry', mine], ['side', mine], ['reference', others]]) {
      keepRoom($(part + '-status'), ...longest(results.map(({ end }) => loanStatus(end.debt === 0 ? end : { status: 'above' }))));
      keepRoom($(part + '-edge'), ...longest(results.map(discountEdge)));
    }
    keepRoom($('zone-key'), keyText(comparing), IGNORES);
    stripedWith = [...mine, ...others].filter(one => stripedFrom(one, largest) !== null).map(one => one.input.oracleMode);
  }
  // The stripes start where the middle of the slider's 28px thumb stands at the boundary, 14px in from each end.
  function stripe(zone, result) {
    const from = stripedFrom(result, largest);
    zone.hidden = from === null;
    if (from !== null) zone.style.width = from === 0 ? '100%' : 'calc(14px + (100% - 28px) * ' + (largest - from) / largest + ')';
    return from !== null;
  }
  function say(part, result) {
    $(part + '-status').textContent = result ? loanStatus(result.end) : '\u00a0';
    $(part + '-edge').textContent = result ? discountEdge(result) : '\u00a0';
  }

  // reference: the other loop while comparing, null when its target is unavailable.
  function render(result, reference, comparing) {
    makeRoom(result, reference, comparing);
    const striped = [stripe($('discount-zone'), result), stripe($('discount-zone-reference'), reference)].includes(true);
    // Each loop has a line of its own where either can become eligible. Elsewhere the slider stays plain.
    $('slide').classList.toggle('is-pair', comparing && stripedWith.includes(result.input.oracleMode));
    // Under the slider: what the stripes mean, or why the discount brings none.
    const ignored = !striped && result.input.oracleMode === 'rate';
    $('zone-key').textContent = ignored ? IGNORES : keyText(comparing);
    $('zone-line').dataset.comparing = String(comparing);
    $('zone-line').hidden = !stripedWith.length;
    $('zone-line').style.visibility = striped || ignored ? '' : 'hidden';
    $('carry-preview').dataset.comparing = String(comparing);
    for (const id of ['carry-preview', 'setup-side', 'side-now']) $(id).dataset.state = result.end.status;
    $('reference-preview').dataset.state = reference ? reference.end.status : 'unavailable';
    for (const part of ['status', 'edge']) $('reference-' + part).parentElement.hidden = !reference;
    $('side-now').hidden = comparing;
    $('side-health').textContent = healthLabel(result.end.healthFactor);
    say('carry', result);
    say('side', result);
    if (reference) say('reference', reference);
  }
  // No result: the stripes and states go, and the room they had stays, so the field being typed in does not move.
  function clear() {
    for (const id of ['discount-zone', 'discount-zone-reference']) $(id).hidden = true;
    $('zone-line').style.visibility = 'hidden';
    for (const id of ['carry-preview', 'setup-side', 'side-now', 'reference-preview']) $(id).dataset.state = 'unavailable';
    $('side-health').textContent = 'Unavailable';
    for (const part of ['carry', 'side', 'reference']) say(part, null);
  }
  return { render, clear };
}
