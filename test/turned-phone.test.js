import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const file = name => readFileSync(new URL('../public/' + name, import.meta.url), 'utf8');

test('every page keeps its text size when an iPhone is turned sideways', () => {
  assert.match(file('styles/foundation.css'), /^html\{-webkit-text-size-adjust:100%; text-size-adjust:100%\}$/m);
  for (const page of readdirSync(new URL('../public/', import.meta.url)).filter(name => name.endsWith('.html'))) {
    const sheets = [...file(page).matchAll(/<link rel="stylesheet" href="\/?([^"]+)"/g)].map(match => match[1]);
    assert.ok(sheets.some(sheet => /@import url\("\.\/(styles\/)?foundation\.css"\)/.test(file(sheet))), page + ' uses the shared foundation');
  }
});
