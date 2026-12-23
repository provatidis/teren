// A line that changes while a slider moves keeps the room of its longest version, and an amount
// keeps to one line, so nothing around them moves.

// Hidden copies of a line's longest versions, in the same grid cell as the line (.steady-line).
export function keepRoom(line, ...versions) {
  const copies = [...line.parentElement.children].filter(child => child.hasAttribute('aria-hidden'));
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

export const longest = texts => texts.reduce((most, text) => text.length > most.length ? text : most, '');
