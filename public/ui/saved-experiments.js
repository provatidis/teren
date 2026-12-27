import { isFullModel, isRangeModel } from '../models/liquidity-models.js';
import { EXPERIMENTS_KEY, MAX_LIBRARY_BYTES, emptyLibrary, readLibrary, writeLibrary, libraryJSON, parseLibrary, createExperiment, addExperiment, editExperiment, removeExperiment, mergeLibraries } from '../data/saved-experiments.js';
import { experimentView, defaultExperimentName, experimentFamily, experimentSummary, experimentCard } from '../lib/saved-experiments.js';
import { experimentComparison, comparisonNote, comparisonScope, equalFeesNote } from '../lib/experiment-comparison.js';
import { experimentTable, fitExperimentTable } from '../lib/experiment-table.js';
import { usd } from '../lib/format.js';
import { saveExperimentLocation } from '../data/experiment-location.js';
import { downloadBlob } from '../lib/download.js';

export function initSavedExperiments({ labs, onOpen = () => {} }) {
  const $ = id => document.getElementById(id);
  const saveButtons = { 'cp50-v2': 'scenario', 'cl-range-v2': 'cl', 'cp50-v1': 'scenario', 'cl-range-v1': 'cl', 'collateral-loan-v1': 'loan', 'collateral-loan-v2': 'loan', 'borrowing-loop-v1': 'loop', 'lst-loop-v1': 'lst', 'lst-loop-v2': 'lst' };
  let saved = readLibrary(), library = saved.library, temporary = saved.status === 'unavailable';
  let recovery = ['invalid','incompatible'].includes(saved.status), removed = null, editor = null, returnFocus = null;
  const selected = new Set();
  const element = (tag, className, text) => {
    const node = document.createElement(tag); if (className) node.className = className;
    if (text !== undefined) node.textContent = text; return node;
  };
  function status(text, error = false) { $('experiments-status').textContent = text; $('experiments-status').dataset.error = String(error); }
  function button(text, action, className = 'button secondary') {
    const node = element('button', className, text); node.type = 'button'; node.addEventListener('click', action); return node;
  }
  function pair(list, label, value, className = '') {
    const row = element('div', className); row.append(element('dt', '', label), '\n', element('dd', '', value)); list.append(row);
  }
  function sourceLine(entry) {
    if (!entry.origin) return element('p', 'experiment-source', 'Hypothetical · ' + experimentView(entry).modelName);
    const source = entry.origin.snapshot;
    const line = element('p', 'experiment-source', entry.origin.kind === 'position' ? 'Position #' + source.tokenId + ' · ' : 'Pool starting price · ');
    const link = element('a', '', 'Ethereum block ' + source.block.number + ' ↗');
    link.href = 'https://etherscan.io/block/' + source.block.number; link.target = '_blank'; link.rel = 'noopener noreferrer';
    line.append(link, '\n', element('span', '', 'Exact source retained in the experiment file. Not refreshed.')); return line;
  }
  function openLibrary() {
    $('saved-experiments').open = true;
    requestAnimationFrame(() => {
      $('saved-experiments').querySelector('summary').focus({ preventScroll: true });
      $('saved-experiments').scrollIntoView({ block: 'start', behavior: 'instant' });
    });
  }
  function openExperiment(entry) {
    const view = experimentView(entry);
    if (!labs[entry.model]) { location.href = view.page + '#saved=' + entry.id; return; }
    const url = new URL(location.href);
    if (view.page === 'lending.html' && url.searchParams.get('from') === 'lesson') {
      // Opening a named setup makes it the working copy in this tab.
      url.searchParams.delete('from');
      if (url.searchParams.get('show') === 'liquidation') url.searchParams.delete('show');
      history.replaceState(history.state, '', url);
    }
    labs[entry.model].setExperiment(entry);
    history.replaceState(null, '', location.pathname + location.search + view.hash);
    saveExperimentLocation(entry.model, view.hash);
    onOpen(entry);
  }
  function commit(change) {
    if (recovery) throw new Error('Download or discard the unreadable saved copy before changing this library.');
    // Read the latest saved collection before each edit, so another tab’s additions survive.
    const fresh = temporary ? null : readLibrary();
    if (fresh && ['invalid','incompatible'].includes(fresh.status)) throw new Error('The saved library changed to an unreadable copy. Export this tab’s experiments before reloading.');
    const base = fresh && fresh.status !== 'unavailable' ? fresh.library : library;
    const next = change(base); libraryJSON(next);
    const persisted = writeLibrary(next); library = next; temporary = !persisted;
    render(); return persisted;
  }
  function beginEditor(mode, draft, trigger) {
    if (recovery) { openLibrary(); status('Download or discard the unreadable saved copy before saving experiments.', true); return; }
    editor = { mode, draft }; returnFocus = trigger;
    const view = experimentView(draft);
    $('experiment-dialog-title').textContent = mode === 'edit' ? 'Edit name and notes' : 'Save experiment';
    $('experiment-save-confirm').textContent = mode === 'edit' ? 'Save changes' : 'Save experiment';
    $('experiment-dialog-context').textContent = view.modelName + ' · ' + experimentSummary(draft)
      + (view.family === 'liquidity' ? ' · ' + usd(view.result.feeIncome ?? view.result.fees) + ' assumed cash fees' : ' · hypothetical, before liquidation')
      + (mode === 'edit' ? '. The saved assumptions stay the same.' : '. This saves a new copy of the current assumptions.');
    $('experiment-name').value = mode === 'edit' ? draft.name : mode === 'duplicate' ? (draft.name.slice(0, 68) + ' · variation') : defaultExperimentName(draft);
    $('experiment-notes').value = mode === 'new' ? '' : draft.notes;
    $('experiment-dialog-error').textContent = '';
    $('experiment-dialog').showModal(); $('experiment-name').focus(); $('experiment-name').select();
  }
  function saveFromLab(model, trigger) {
    const draft = labs[model].getExperimentDraft();
    if (draft) beginEditor('new', draft, trigger);
  }
  // Multiple saved model versions can reopen in one current lab. Bind its save
  // control once; the lab supplies the current version in its draft.
  const controls = new Map(Object.keys(labs).map(model => [saveButtons[model], model]));
  for (const [prefix, model] of controls) $(prefix + '-save').addEventListener('click', event => saveFromLab(model, event.currentTarget));
  $('experiment-save-form').addEventListener('submit', event => {
    event.preventDefault(); if (!editor) return;
    try {
      const { mode, draft } = editor, name = $('experiment-name').value, notes = $('experiment-notes').value;
      const entry = mode !== 'edit' ? createExperiment(draft, name, notes) : null;
      const persisted = commit(base => mode !== 'edit' ? addExperiment(base, entry) : editExperiment(base, draft, name, notes));
      const message = (mode !== 'edit' ? 'Saved “' : 'Updated “') + name.trim() + '”' + (persisted ? ' in this browser.' : ' for this tab only. Export the library to keep it.');
      status(message);
      if (mode !== 'edit') {
        const line = $(saveButtons[draft.model] + '-save-status');
        if (line) line.textContent = message;
        saveExperimentLocation(draft.model, experimentView(draft).hash);
      }
      $('experiment-dialog').close();
    } catch (error) { $('experiment-dialog-error').textContent = error.message; }
  });
  $('experiment-save-cancel').addEventListener('click', () => $('experiment-dialog').close());
  $('experiment-dialog').addEventListener('close', () => {
    // A previous close event can arrive after this native dialog has reopened.
    if ($('experiment-dialog').open) return;
    const previous = editor;
    editor = null;
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    else if (previous?.mode === 'edit') $('experiments-list').querySelector('[data-experiment-id="' + previous.draft.id + '"] button')?.focus({ preventScroll: true });
    else $('saved-experiments').querySelector('summary').focus({ preventScroll: true });
  });
  function remove(entry) {
    try {
      const persisted = commit(base => removeExperiment(base, entry)); removed = entry;
      selected.delete(entry.id); render();
      status('Removed “' + entry.name + '”' + (persisted ? '. Undo is available until this tab reloads or another experiment is removed.' : ' for this tab only. The stored copy has not changed.'));
      $('experiments-undo').focus();
    } catch (error) { status(error.message, true); }
  }
  const filtering = () => Boolean($('experiments-search').value.trim()) || $('experiments-model').value !== 'all';
  // The bar under the list says what a tick did, and stays at the bottom of the screen while something is selected.
  function renderSelection(message = '') {
    const count = selected.size, line = $('experiments-selection');
    const text = message || (count === 0 ? 'Select two or three experiments to compare.'
      : (count === 1 ? '1 selected. Add one or two more.' : count + ' of 3 selected.') + (filtering() ? ' Selection is kept while filtering.' : ''));
    if (line.textContent !== text) line.textContent = text;
    line.classList.toggle('is-message', Boolean(message));
    $('experiments-compare').disabled = count < 2;
    $('experiments-clear-selection').hidden = count === 0;
    $('experiments-comparison-controls').classList.toggle('is-selecting', count > 0);
    for (const input of $('experiments-list').querySelectorAll('[data-compare-id]')) input.disabled = count === 3 && !selected.has(input.dataset.compareId);
  }
  function compareToggle(entry, { result, modelName, family }) {
    const label = element('label', 'experiment-compare-toggle'), checkbox = element('input');
    checkbox.type = 'checkbox'; checkbox.dataset.compareId = entry.id; checkbox.checked = selected.has(entry.id);
    checkbox.setAttribute('aria-label', 'Compare ' + entry.name + ' · ' + modelName + (family === 'liquidity' ? ' · assumed cash fees ' + usd(result.feeIncome ?? result.fees) : ''));
    checkbox.addEventListener('change', () => {
      const other = library.experiments.find(item => selected.has(item.id));
      if (checkbox.checked && other && experimentFamily(other.model) !== family) {
        checkbox.checked = false; renderSelection(family === 'correlated' || experimentFamily(other.model) === 'correlated' ? 'Compare wstETH loops with other wstETH loops. Clear the selection to switch model families.' : 'Compare experiments within one topic. Clear the selection to switch topics.'); return;
      }
      if (checkbox.checked && selected.size < 3) selected.add(entry.id); else selected.delete(entry.id);
      $('experiments-comparison').hidden = true; renderSelection();
    });
    label.append(checkbox, ' Compare'); return label;
  }
  function figures(rows) {
    const list = element('dl', 'experiment-entry-figures'); for (const [label, value, warned] of rows) pair(list, label, value, warned ? 'is-warn' : ''); return list;
  }
  // Name, setup and two results. The other figures, the notes and the rest of the actions wait under More.
  const expanded = new Set();
  function card(entry) {
    const view = experimentView(entry), { result, modelName, family } = view, { results, more, note } = experimentCard(entry);
    const item = element('li', 'experiment-entry'); item.dataset.experimentId = entry.id;
    const top = element('div', 'experiment-entry-top'); top.append(element('h3', '', entry.name), compareToggle(entry, view));
    // A line breaks between two facts, not inside one.
    const setup = element('p', 'experiment-assumptions');
    (modelName + ' · ' + experimentSummary(entry)).split(' · ').forEach((part, index, parts) => setup.append(element('span', '', part + (index < parts.length - 1 ? ' ·' : '')), ' '));
    item.append(top, setup);
    if (isRangeModel(entry.model)) item.append(element('p', 'experiment-assumptions', 'Range ' + usd(result.lowerPrice) + ' – ' + usd(result.upperPrice)));
    if (family === 'liquidity') item.append(element('p', 'experiment-assumptions', 'Assumed fees: ' + usd(result.feeIncome ?? result.fees)));

    const rest = element('div', 'experiment-entry-more'); rest.id = 'experiment-more-' + entry.id; rest.hidden = !expanded.has(entry.id);
    rest.append(figures(more));
    for (const text of [note, entry.notes]) if (text) rest.append(element('p', 'experiment-entry-notes', text));
    rest.append(sourceLine(entry), element('p', 'experiment-saved-date', 'Saved ' + new Date(entry.updatedAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })));
    const others = element('div', 'experiment-entry-actions');
    others.append(button('Duplicate as variation', event => beginEditor('duplicate', entry, event.currentTarget), 'text-button'), button('Edit name / notes', event => beginEditor('edit', entry, event.currentTarget), 'text-button'), button('Remove', () => remove(entry), 'text-button'));
    rest.append(others);

    const actions = element('div', 'experiment-entry-actions'), open = button('Open in lab', () => openExperiment(entry));
    const toggle = button(entry.notes ? 'Notes and more' : 'More', () => {
      rest.hidden = !rest.hidden; toggle.setAttribute('aria-expanded', String(!rest.hidden));
      if (rest.hidden) expanded.delete(entry.id); else expanded.add(entry.id);
    }, 'text-button experiment-entry-toggle');
    toggle.setAttribute('aria-expanded', String(!rest.hidden)); toggle.setAttribute('aria-controls', rest.id);
    for (const control of [open, toggle]) control.setAttribute('aria-label', control.textContent + ': ' + entry.name);
    actions.append(open, toggle); item.append(figures(results), actions, rest); return item;
  }
  function renderList() {
    const query = $('experiments-search').value.trim().toLocaleLowerCase(), model = $('experiments-model').value;
    const matches = library.experiments.filter(entry => (model === 'all' || entry.model === model
      || isFullModel(model) && isFullModel(entry.model) || isRangeModel(model) && isRangeModel(entry.model)
      || model === 'collateral-loan-v1' && entry.model === 'collateral-loan-v2'
      || model === 'lst-loop-v1' && experimentFamily(entry.model) === 'correlated')
      && (entry.name + '\n' + entry.notes).toLocaleLowerCase().includes(query));
    $('experiments-no-match').hidden = !library.experiments.length || matches.length > 0;
    $('experiments-list').replaceChildren(...matches.map(card));
    renderSelection();
  }
  // A width that did not change needs no new measuring, and a folded table has none.
  const widths = new WeakMap(), fitting = new ResizeObserver(changes => {
    for (const { target } of changes) if (widths.get(target) !== target.clientWidth) { widths.set(target, target.clientWidth); fitExperimentTable(target); }
  });
  function fold(title, ...content) {
    const details = element('details', 'experiment-comparison-details'); details.append(element('summary', '', title), ...content); return details;
  }
  function renderComparison() {
    const entries = library.experiments.filter(entry => selected.has(entry.id));
    if (entries.length < 2) { $('experiments-comparison').hidden = true; return; }
    const names = entries.map(entry => entry.name), { results, differs, same, more } = experimentComparison(entries), folds = [];
    $('experiments-comparison-context').textContent = comparisonNote(entries, differs);
    $('experiments-comparison-scope').textContent = comparisonScope(entries);
    if (more.length) folds.push(fold('More figures', experimentTable(names, [{ kind: 'is-more', rows: more }], { caption: 'More figures' })));
    if (same.length) {
      const list = element('dl', 'experiment-comparison-same'); for (const [label, value] of same) pair(list, label, value);
      folds.push(fold(same.length === 1 ? '1 setting is the same' : same.length + ' settings are the same', list));
    }
    const told = entries.filter(entry => entry.notes || entry.origin);
    if (told.length) folds.push(fold(told.some(entry => entry.origin) ? 'Notes and sources' : 'Notes', ...told.map(entry => {
      const box = element('div', 'experiment-comparison-note'); box.append(element('h4', '', entry.name));
      if (entry.notes) box.append(element('p', 'experiment-comparison-notes', entry.notes));
      if (entry.origin) box.append(sourceLine(entry));
      return box;
    })));
    const table = experimentTable(names, [{ title: 'Results', rows: results, note: equalFeesNote(entries) }, { title: 'What differs', kind: 'is-setting', rows: differs }],
      { caption: 'Saved experiments compared', open: index => openExperiment(entries[index]) });
    $('experiments-comparison-table').replaceChildren(table, ...folds);
    fitting.disconnect(); for (const item of $('experiments-comparison-table').querySelectorAll('.experiment-table')) fitting.observe(item);
  }
  function render() {
    const ids = new Set(library.experiments.map(entry => entry.id)); for (const id of selected) if (!ids.has(id)) selected.delete(id);
    $('experiments-count').textContent = recovery ? 'Saved copy needs attention' : library.experiments.length + (temporary ? ' in this tab' : ' saved');
    $('experiments-storage').textContent = temporary ? 'Browser saving is unavailable. Changes are kept for this tab only; export a backup before leaving.' : 'Stored in this browser. Export a backup to keep it elsewhere.';
    $('experiments-recovery').hidden = !recovery;
    $('experiments-recovery-copy').textContent = saved.status === 'incompatible' ? 'The saved library uses an unsupported version. Its original data has been kept; download it before discarding the saved copy.' : 'The saved library is unreadable. Its original data has been kept; download it before discarding the saved copy.';
    $('experiments-export').disabled = !library.experiments.length;
    $('experiments-file').disabled = recovery;
    $('experiments-empty').hidden = recovery || library.experiments.length > 0;
    // Search and the model filter wait until there is enough to look through.
    $('experiments-controls').hidden = library.experiments.length < 6 && !filtering();
    $('experiments-comparison-controls').hidden = library.experiments.length < 2;
    $('experiments-undo-row').hidden = !removed;
    $('experiments-undo-copy').textContent = removed ? 'Removed “' + removed.name + '”.' : '';
    renderList(); if (!$('experiments-comparison').hidden) renderComparison();
  }
  $('experiments-search').addEventListener('input', renderList); $('experiments-model').addEventListener('change', renderList);
  $('experiments-compare').addEventListener('click', () => {
    renderComparison(); $('experiments-comparison').hidden = false; $('experiments-comparison').focus({ preventScroll: true });
    $('experiments-comparison').scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  $('experiments-close-comparison').addEventListener('click', () => { $('experiments-comparison').hidden = true; $('experiments-compare').focus({ preventScroll: true }); });
  $('experiments-clear-selection').addEventListener('click', () => {
    // Focus returns to the setup ticked last, which is the nearest one.
    const last = [...selected].at(-1); selected.clear(); $('experiments-comparison').hidden = true; renderList();
    ($('experiments-list').querySelector('[data-compare-id="' + last + '"]') || $('experiments-list').querySelector('[data-compare-id]') || $('saved-experiments').querySelector('summary')).focus({ preventScroll: true });
  });
  $('experiments-undo').addEventListener('click', () => {
    if (!removed) return;
    try {
      const { id, name } = removed, persisted = commit(base => addExperiment(base, removed));
      removed = null; render(); status('Restored “' + name + '”' + (persisted ? '.' : ' for this tab only.'));
      ($('experiments-list').querySelector('[data-experiment-id="' + id + '"] button') || $('saved-experiments').querySelector('summary')).focus({ preventScroll: true });
    }
    catch (error) { status(error.message, true); }
  });
  $('experiments-export').addEventListener('click', () => downloadBlob(new Blob([libraryJSON(library)], { type: 'application/json' }), 'teren-experiments-v1.json'));
  $('experiments-file').addEventListener('change', async () => {
    const file = $('experiments-file').files[0]; $('experiments-file').value = ''; if (!file) return;
    status('Reading experiment file…');
    try {
      if (file.size > MAX_LIBRARY_BYTES) throw new Error('Experiment libraries must be at most 512 KB.');
      const incoming = parseLibrary(await file.text()); let outcome;
      const persisted = commit(base => { outcome = mergeLibraries(base, incoming); return outcome.library; });
      status(outcome.added === 0 ? 'All imported experiments are already in this library.' : 'Imported ' + outcome.added + ' experiment' + (outcome.added === 1 ? '' : 's') + (outcome.copies ? '. Conflicting IDs were kept as separate copies' : '') + (persisted ? '.' : '. Kept for this tab only; export to keep them.'));
    } catch (error) { status(error.message + ' Your current experiments are unchanged.', true); }
  });
  $('experiments-export-recovery').addEventListener('click', () => downloadBlob(new Blob([saved.raw], { type: 'application/json' }), 'teren-experiments-recovery.json'));
  $('experiments-discard').addEventListener('click', () => {
    try { globalThis.localStorage.removeItem(EXPERIMENTS_KEY); saved = { library: emptyLibrary(), status: 'empty', raw: null }; library = saved.library; recovery = false; temporary = false; render(); status('Unreadable saved library discarded. Your snapshots, lessons and sandbox are unchanged.'); }
    catch { status('Browser storage is unavailable; the saved copy could not be discarded.', true); }
  });
  window.addEventListener('storage', event => {
    if (event.key !== EXPERIMENTS_KEY && event.key !== null) return;
    if (temporary) { status('The library changed in another tab. Export this tab’s experiments before reloading.', true); return; }
    saved = readLibrary(); library = saved.library; recovery = ['invalid','incompatible'].includes(saved.status); render();
    status('Saved experiments refreshed from another tab.');
  });
  for (const link of document.querySelectorAll('a[href="#saved-experiments"]')) link.addEventListener('click', openLibrary);
  window.addEventListener('hashchange', () => { if (location.hash === '#saved-experiments') openLibrary(); });
  function openSavedLink() {
    const match = /^#saved=([0-9a-f-]{36})$/i.exec(location.hash);
    if (!match) return;
    const entry = library.experiments.find(item => item.id === match[1].toLowerCase());
    if (entry) openExperiment(entry);
    else { openLibrary(); status('That saved experiment is not available in this browser. Import its library file to restore it.', true); }
  }
  window.addEventListener('hashchange', openSavedLink);
  render(); if (location.hash === '#saved-experiments') openLibrary();
  openSavedLink();
}
