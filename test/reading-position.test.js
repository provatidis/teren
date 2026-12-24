import test from 'node:test';
import assert from 'node:assert/strict';
import { READING_POSITION_KEY, saveReadingPosition, takeReadingPosition } from '../public/data/reading-position.js';

function memoryStorage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key), size: () => data.size };
}
const lesson = '/price-impact';

test('a reading position is kept for one address and restored once', () => {
  const storage = memoryStorage(), get = () => storage;
  assert.equal(takeReadingPosition(lesson, get), null);
  assert.equal(saveReadingPosition(lesson, 1200.4, get), true);
  assert.equal(takeReadingPosition(lesson, get), 1200);
  assert.equal(takeReadingPosition(lesson, get), null, 'Taking it clears it.');
  assert.equal(storage.size(), 0);
  // The top of the page is a position too.
  saveReadingPosition(lesson, 0, get); assert.equal(takeReadingPosition(lesson, get), 0);
  // The latest save wins.
  saveReadingPosition(lesson, 300, get); saveReadingPosition(lesson, 2500, get);
  assert.equal(takeReadingPosition(lesson, get), 2500);
});

test('a position saved for another address is not used, and waits for its own page', () => {
  for (const other of ['/pool-share', '/', '/price-impact.html', '/price-impact?x=1', '/price-impact#lesson=unknown']) {
    const storage = memoryStorage(), get = () => storage;
    saveReadingPosition(other, 900, get);
    assert.equal(takeReadingPosition(lesson, get), null, other);
    assert.equal(takeReadingPosition(other, get), 900, 'A step further back still finds it.');
    assert.equal(storage.size(), 0);
  }
});

test('the last eight pages keep their places, the oldest going first', () => {
  const storage = memoryStorage(), get = () => storage, pages = Array.from({ length: 10 }, (_, index) => '/page-' + index);
  pages.forEach((page, index) => saveReadingPosition(page, index * 100, get));
  assert.deepEqual(pages.map(page => takeReadingPosition(page, get)), [null, null, 200, 300, 400, 500, 600, 700, 800, 900]);
  // A page left again moves to the end of the line.
  pages.slice(0, 8).forEach(page => saveReadingPosition(page, 10, get)); saveReadingPosition(pages[0], 20, get); saveReadingPosition(pages[8], 30, get);
  assert.deepEqual([takeReadingPosition(pages[0], get), takeReadingPosition(pages[1], get)], [20, null]);
});

test('values that are not a position are neither saved nor restored', () => {
  const storage = memoryStorage(), get = () => storage;
  for (const top of [-1, NaN, Infinity, undefined, null, '400']) assert.equal(saveReadingPosition(lesson, top, get), false, String(top));
  assert.equal(saveReadingPosition('x'.repeat(3001), 10, get), false);
  assert.equal(saveReadingPosition(undefined, 10, get), false);
  assert.equal(storage.size(), 0);
  const kept = place => JSON.stringify({ version: 2, places: [place] });
  for (const raw of ['{broken', 'null', '[]', '400', JSON.stringify({ version: 1, address: lesson, top: 400 }), JSON.stringify({ version: 2, places: {} }), kept(null), kept({ address: lesson, top: -5 }),
    kept({ address: lesson, top: 12.5 }), kept({ address: lesson, top: '400' }), kept({ address: lesson }), kept({ address: 'x'.repeat(3001), top: 5 })]) {
    storage.setItem(READING_POSITION_KEY, raw);
    assert.equal(takeReadingPosition(lesson, get), null, raw);
    assert.equal(storage.size(), 0, 'A value that cannot be used is cleared.');
  }
});

test('blocked or full storage never stops the page', () => {
  const blocked = () => { throw new Error('blocked'); };
  assert.equal(saveReadingPosition(lesson, 400, blocked), false);
  assert.equal(takeReadingPosition(lesson, blocked), null);
  assert.equal(saveReadingPosition(lesson, 400, () => ({ setItem: blocked })), false);
  assert.equal(takeReadingPosition(lesson, () => ({ getItem: blocked })), null);
});
