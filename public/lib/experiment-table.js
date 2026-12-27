// Saved experiments beside each other: a row for each figure, a column for each setup.
// On a phone the figure's name stands over its values. The roles keep it a table for a screen reader.
const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};
const part = (tag, role, className, text) => {
  const element = node(tag, className, text); element.setAttribute('role', role); return element;
};
const corner = (role, text) => {
  const element = part('th', role, 'experiment-table-corner'); element.append(node('span', 'sr-only', text)); return element;
};
function cell(name, className) {
  const box = part('td', 'cell', className), label = node('span', 'experiment-table-name', name);
  label.setAttribute('aria-hidden', 'true'); box.append(label); return box;
}

// groups: [{ title, kind, note, rows: [{ label, cells: [{ text, words, warn, note, tone, empty }] }] }]. A group's note runs the whole width under its rows. open(index) adds a button under each setup.
export function experimentTable(names, groups, { caption, open = null }) {
  const table = part('table', 'table', 'experiment-table'); table.style.setProperty('--count', names.length);
  table.append(node('caption', 'sr-only', caption));
  const head = part('thead', 'rowgroup'), heading = part('tr', 'row');
  heading.append(corner('columnheader', 'Figure'), ...names.map(name => part('th', 'columnheader', '', name)));
  head.append(heading); table.append(head);
  for (const { title, kind = '', rows, note = rows.length ? null : 'No setting differs.' } of groups) {
    const body = part('tbody', 'rowgroup', kind);
    if (title) {
      const row = part('tr', 'row', 'experiment-table-title'), name = part('th', 'rowheader', '', title);
      name.colSpan = names.length + 1; row.append(name); body.append(row);
    }
    for (const { label, cells } of rows) {
      const row = part('tr', 'row'), words = cells.some(item => item.words || /[A-Za-z]{3}/.test(item.text));
      row.append(part('th', 'rowheader', '', label), ...cells.map((item, index) => {
        const box = cell(names[index], item.warn || item.tone ? 'is-warn' : item.empty ? 'is-empty' : '');
        const value = node('span', 'experiment-table-value' + (words ? ' is-text' : ''), item.text);
        if (item.warn) value.append(node('small', '', item.warn));
        if (item.note) value.append(node('small', 'is-note', item.note));
        box.append(value); return box;
      }));
      body.append(row);
    }
    if (note) {
      const row = part('tr', 'row', 'experiment-table-remark'), box = part('td', 'cell', '', note);
      box.colSpan = names.length + 1; row.append(box); body.append(row);
    }
    table.append(body);
  }
  if (open) {
    const body = part('tbody', 'rowgroup'), row = part('tr', 'row', 'experiment-table-actions');
    row.append(corner('rowheader', 'Open'), ...names.map((name, index) => {
      const box = cell(name, ''), button = node('button', 'button secondary', 'Open in lab');
      button.type = 'button'; button.setAttribute('aria-label', 'Open in lab: ' + name); button.addEventListener('click', () => open(index));
      box.append(button); return box;
    }));
    body.append(row); table.append(body);
  }
  return table;
}

// The numbers of a table share one size: the largest at which each fits its column. Words may wrap, but none is cut.
// Below 12px there is no room for columns, and each value takes a line of its own beside its setup's name.
export function fitExperimentTable(table) {
  table.classList.remove('is-stacked'); for (const name of ['--size', '--words']) table.style.removeProperty(name);
  if (!table.clientWidth) return;
  const line = document.createRange(), values = [...table.querySelectorAll('.experiment-table-value')];
  const fitted = (value, share) => Math.floor(parseFloat(getComputedStyle(value).fontSize) * share * 10) / 10;
  // A system font spaces its small sizes wider, so the text is measured again at each new size.
  for (let pass = 0; pass < 4; pass++) {
    let size = 99, words = 99;
    for (const value of values) {
      if (value.classList.contains('is-text')) {
        if (value.scrollWidth > value.clientWidth) words = Math.min(words, fitted(value, value.clientWidth / value.scrollWidth));
        continue;
      }
      line.selectNodeContents(value.firstChild);
      const text = line.getBoundingClientRect().width, box = value.parentElement;
      const room = box.getBoundingClientRect().width - parseFloat(getComputedStyle(box).paddingLeft);
      if (text > room) size = Math.min(size, fitted(value, (room - .5) / text));
    }
    if (size === 99 && words === 99) return;
    if (size < 99) table.style.setProperty('--size', Math.max(12, size) + 'px');
    if (words < 99) table.style.setProperty('--words', Math.max(12, words) + 'px');
    if (Math.min(size, words) < 12) { table.classList.add('is-stacked'); return; }
  }
}
