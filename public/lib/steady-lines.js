// A line that changes while a slider moves keeps the room of its longest version, and an amount
// keeps to one line, so nothing around them moves.

// Hidden copies of a line's longest versions, in the same grid cell as the line (.steady-line). A copy that
// is no longer needed is emptied.
export function keepRoom(line, ...versions) {
  const copies = [...line.parentElement.children].filter(child => child.hasAttribute('aria-hidden'));
  for (const copy of copies.slice(versions.length)) if (copy.textContent) copy.textContent = '';
  versions.forEach((text, index) => {
    let copy = copies[index];
    if (!copy) {
      copy = document.createElement(line.localName);
      copy.className = line.className;
      copy.setAttribute('aria-hidden', 'true');
      line.parentElement.append(copy);
    }
    if (copy.textContent !== text) copy.textContent = text;
  });
}

// The styles size an amount by its length, so a long one stays on its line.
export function showAmount(line, text) { line.textContent = text; line.style.setProperty('--letters', text.length); }

// Each wording of a line once; digits all have the same width.
export const wordings = texts => [...new Map(texts.map(text => [text.replace(/\d/g, '0'), text])).values()];
// The longest of a line's texts. Words of the same length differ in width ("more", "less"), so each wording
// within two letters of the longest is kept.
export function longest(texts) {
  const most = Math.max(0, ...texts.map(text => text.length));
  return wordings(texts.filter(text => text.length >= most - 2));
}
export const mostLetters = texts => Math.max(1, ...texts.map(text => text.length));
