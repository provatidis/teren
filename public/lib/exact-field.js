import { parseNumber } from './number-field.js';

// A number field that shows cents while the lab keeps the exact amount.
// "Match holding" sets fees like 428.93218813452404: distracting to read, but
// rounding the amount itself would change the scenario the reader built, so the
// exact value is kept through save, share and reopen until the reader edits it.
export function exactField(input) {
  let kept = null;
  return {
    fill(value) {
      const cents = Math.round(value * 100) / 100;
      if (Number.isFinite(value) && Math.abs(value - cents) > 1e-9) {
        kept = { shown: cents.toFixed(2), value };
        input.value = kept.shown;
      } else { kept = null; input.value = String(value); }
    },
    // The exact amount while the field still shows what was filled in; otherwise what the reader typed.
    read() {
      const text = input.value.trim();
      return kept && text === kept.shown ? kept.value : parseNumber(text);
    },
  };
}
