import test from 'node:test';
import assert from 'node:assert/strict';
import { readBundledRecord } from '../public/data/bundled-record.js';

const words = { failed: 'It could not be opened.', unreachable: 'Check your connection.' };
const read = (fetchRecord, options) => readBundledRecord('record.json', { ...words, fetchRecord, ...options });

test('a bundled record arrives as its own text', async () => {
  let asked;
  assert.equal(await read(async url => { asked = url; return { ok: true, text: async () => '{"version":1}' }; }), '{"version":1}');
  assert.match(asked.pathname, /\/examples\/record\.json$/);
});

test('every failure to read a bundled record has the caller’s words, never the browser’s', async () => {
  await assert.rejects(read(async () => { throw new TypeError('Failed to fetch'); }), { message: words.unreachable });
  await assert.rejects(read(async () => ({ ok: true, text: async () => { throw new TypeError('network error'); } })), { message: words.unreachable });
  await assert.rejects(read(async () => ({ ok: false, status: 404 })), { message: words.failed });
  // A network's sign-in page, and a record cut short.
  for (const text of ['<!doctype html><title>Sign in</title>', '{"version":1,"poi', '']) await assert.rejects(read(async () => ({ ok: true, text: async () => text })), { message: words.failed });
  await assert.rejects(read(async () => { throw new TypeError('Failed to fetch'); }, { unreachable: undefined }), { message: words.failed });
});

test('a bundled record that never arrives, or stops halfway, is given up', async () => {
  const never = signal => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  await assert.rejects(read((_, { signal }) => never(signal), { timeoutMs: 20 }), { message: words.unreachable });
  await assert.rejects(read(async (_, { signal }) => ({ ok: true, text: () => never(signal) }), { timeoutMs: 20 }), { message: words.unreachable });
});
