import test from 'node:test';
import assert from 'node:assert/strict';
import { READING_POSITION_KEY, saveReadingPosition, takeReadingPosition } from '../public/data/reading-position.js';

function memoryStorage() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key), size: () => data.size };
}
const lesson = '/learn.html#lesson=swap-impact';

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

test('a position saved for another address is not used, and is cleared', () => {
  for (const other of ['/learn.html#lesson=pool-share', '/learn.html', '/liquidity.html#lesson=swap-impact', '/learn.html?x=1#lesson=swap-impact']) {
    const storage = memoryStorage(), get = () => storage;
    saveReadingPosition(other, 900, get);
    assert.equal(takeReadingPosition(lesson, get), null, other);
    assert.equal(storage.size(), 0);
  }
});

test('values that are not a position are neither saved nor restored', () => {
  const storage = memoryStorage(), get = () => storage;
  for (const top of [-1, NaN, Infinity, undefined, null, '400']) assert.equal(saveReadingPosition(lesson, top, get), false, String(top));
  assert.equal(saveReadingPosition('x'.repeat(3001), 10, get), false);
  assert.equal(saveReadingPosition(undefined, 10, get), false);
  assert.equal(storage.size(), 0);
  for (const raw of ['{broken', 'null', '[]', '400', JSON.stringify({ version: 2, address: lesson, top: 400 }), JSON.stringify({ version: 1, address: lesson, top: -5 }),
    JSON.stringify({ version: 1, address: lesson, top: 12.5 }), JSON.stringify({ version: 1, address: lesson, top: '400' }), JSON.stringify({ version: 1, address: lesson })]) {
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
