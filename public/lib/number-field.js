// Numbers as readers write them. The pages print 3,000.50, and a phone set to Greece or
// Germany offers a comma as its only decimal key. A browser's own number field reads by
// the device's region alone: there "3,000" became 3 without a word. These fields hold
// text, read it the way the pages print it, and show what was understood when left.
//
// One comma with three digits after it groups thousands (3,000); any other single comma
// marks decimals (0,5). One point always marks decimals. With both, the last one does.
export function parseNumber(text) {
  let value = String(text).trim().replace(/^[−-]\s*/, '-').replace(/(\d)\s(?=\d{3}(?!\d))/g, '$1');
  const commas = value.split(',').length - 1, points = value.split('.').length - 1;
  if (commas && points) {
    const [group, mark] = value.lastIndexOf('.') > value.lastIndexOf(',') ? [',', '.'] : ['.', ','];
    if (value.split(mark).length > 2) return NaN;
    value = value.replaceAll(group, '').replace(mark, '.');
  } else if (commas > 1 || /^-?[1-9]\d{0,2},\d{3}$/.test(value)) value = value.replaceAll(',', '');
  else if (points > 1) value = value.replaceAll('.', '');
  else value = value.replace(',', '.');
  return /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ? Number(value) : NaN;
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
