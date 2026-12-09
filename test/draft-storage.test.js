import test from 'node:test';
import assert from 'node:assert/strict';
import { draftStorage } from '../public/data/draft-storage.js';
import { readLoanDraft, saveLoanDraft, LOAN_DRAFT_KEY } from '../public/data/lending-state.js';
import { LOAN_DEFAULTS } from '../public/models/collateral-loan-v2.js';

const store = (entries = {}) => { const map = new Map(Object.entries(entries)); return { getItem: key => map.has(key) ? map.get(key) : null, setItem: (key, value) => { map.set(key, String(value)); }, map }; };

test('a working setup is kept in the browser, and a copy left in the tab is still found', () => {
  const local = store(), session = store({ old: 'from the tab' });
  const drafts = draftStorage(() => local, () => session);
  assert.equal(drafts.getItem('old'), 'from the tab', 'A tab that was open before the change keeps its setup.');
  drafts.setItem('old', 'edited');
  assert.equal(local.map.get('old'), 'edited');
  assert.equal(session.map.get('old'), 'from the tab', 'Nothing more is written to the tab.');
  assert.equal(drafts.getItem('old'), 'edited', 'The browser’s copy is the one read from then on.');
  assert.equal(drafts.getItem('missing'), null);
});

test('a tab that refuses storage does not stop the browser’s copy from being read', () => {
  const local = store({ kept: 'yes' });
  const drafts = draftStorage(() => local, () => { throw new Error('blocked'); });
  assert.equal(drafts.getItem('kept'), 'yes');
  assert.equal(drafts.getItem('missing'), null);
});

test('a loan saved in one tab is the loan a new tab opens with', () => {
  const local = store();
  const input = { ...LOAN_DEFAULTS, borrow: 2500 };
  assert.equal(saveLoanDraft(input, () => draftStorage(() => local, () => store())), true);
  assert.ok(local.map.has(LOAN_DRAFT_KEY));
  const reopened = readLoanDraft(() => draftStorage(() => local, () => store()));
  assert.equal(reopened.status, 'ready');
  assert.equal(reopened.input.borrow, 2500);
});
