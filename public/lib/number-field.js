// Numbers as readers write them. The pages print 3,000.50, and a phone set to Greece or
// Germany offers a comma as its only decimal key. A browser's own number field reads by
// the device's region alone: there "3,000" became 3 without a word. These fields hold
// text, read it the way the pages print it, and show what was understood when left.
//
// Check the whole grouping before removing any separator. A typo such as 5..125
// must never turn into 5125. Commas can also group lakhs (1,00,000).
const commaGroups = /^-?(?:[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d?(?:,\d{2})+,\d{3})(?:\.\d*)?$/;
const pointGroups = /^-?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d*)?$/;
const spaceGroups = /^-?[1-9]\d{0,2}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d*)?$/;
const decimal = /^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i;

export function parseNumber(text) {
  const value = String(text).trim().replace(/^[−-]\s*/, '-');
  // Order matters: 3,000 is three thousand as printed, 3.000 is three.
  if (commaGroups.test(value)) return Number(value.replaceAll(',', ''));
  if (decimal.test(value)) return Number(value.replace(',', '.'));
  if (pointGroups.test(value)) return Number(value.replaceAll('.', '').replace(',', '.'));
  if (spaceGroups.test(value)) return Number(value.replaceAll(/\s/g, '').replace(',', '.'));
  return NaN;
}

// The number in a field, or NaN while it is empty or holds something else.
export const readNumber = field => parseNumber(field.value);

const numberField = target => target instanceof HTMLInputElement && target.hasAttribute('data-number');

export function initNumberFields() {
  document.addEventListener('change', event => {
    if (!numberField(event.target)) return;
    const value = readNumber(event.target);
    if (Number.isFinite(value)) event.target.value = String(value);
  });
  // The arrow keys step by one, as they do in a browser's own number field.
  document.addEventListener('keydown', event => {
    const step = { ArrowUp: 1, ArrowDown: -1 }[event.key], field = event.target;
    if (!step || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !numberField(field)) return;
    const value = readNumber(field);
    if (!Number.isFinite(value)) return;
    event.preventDefault();
    field.value = String(Number((value + step).toPrecision(12)));
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
