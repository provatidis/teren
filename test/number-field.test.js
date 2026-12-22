import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseNumber } from '../public/lib/number-field.js';
import { fmt } from '../public/lib/format.js';

test('a number is read the way the pages print it, and a comma can mark decimals', () => {
  for (const [text, value] of [
    ['3000', 3000], ['3,000', 3000], ['21,974.32', 21974.32], ['1,234,567', 1234567], ['1,00,000', 100000],
    ['5.125', 5.125], ['5,125', 5125], ['5,1250', 5.125], ['−1.234.567,89', -1234567.89],
    ['12,34,567.89', 1234567.89], ['1\u202f234.56', 1234.56],
    ['0.5', .5], ['0,5', .5], ['0,500', .5], ['1,5', 1.5], ['1,25', 1.25], ['12345,678', 12345.678], ['3.000', 3], ['.5', .5], [',5', .5],
    ['1.234,5', 1234.5], ['1.234.567', 1234567], ['3 000', 3000], ['1 234 567,8', 1234567.8], ['3\u00a0000', 3000],
    ['-5', -5], ['−5', -5], ['-3,000', -3000], ['  12.5 ', 12.5], ['1e-7', 1e-7], ['1e3', 1000], ['0', 0], ['3,', 3], ['3.', 3],
  ]) assert.equal(parseNumber(text), value, JSON.stringify(text));
  for (const text of ['', ' ', ',', '.', '-', 'abc', '5 ETH', '1 5', '1,2.3,4', '0x10', 'Infinity', 'NaN', '--5', '1e']) assert.ok(Number.isNaN(parseNumber(text)), JSON.stringify(text));
});

test('malformed separators never scale a mistyped amount into a valid setup', () => {
  for (const text of [
    '5..125', '5,,125', '3,000,50', '3.000.50', '5.,125', '5,.125', '1,234,', '1.234.',
    '3.00,50', '3,00.50', '1,23,45', '1.2.345', '12 34 567', '1 234,567.89', '1.2 345',
    '1.234,567.89', '5,,125e2', '1e1,000', '0,500,000', '1,000,,000.50',
  ]) assert.ok(Number.isNaN(parseNumber(text)), JSON.stringify(text));
});

test('every amount the pages print is read back unchanged, and so is every amount a lab fills in', () => {
  for (const amount of [0, .01, .5, 9.07, 100, 999.99, 1000, 1234.5, 21974.32, 1e6, 123456789.01, 1e9]) {
    assert.equal(parseNumber(fmt(amount)), amount);
    assert.equal(parseNumber(String(amount)), amount);
  }
  for (const exact of [428.93218813452404, 1e-6, 1175.57251908397, 2675.8116935229707]) assert.equal(parseNumber(String(exact)), exact);
});

test('no page reads a number by the device’s region, and phones get a number pad', async () => {
  for (const page of ['liquidity', 'lending', 'yield', 'learn', 'yield-learn', 'yield-inspect']) {
    const html = await readFile(new URL('../public/' + page + '.html', import.meta.url), 'utf8');
    assert.doesNotMatch(html, /type="number"/, page);
    for (const [field] of html.matchAll(/<input[^>]*data-number[^>]*>/g)) {
      assert.match(field, /type="text"/, field);
      // A decimal pad has no minus key on an iPhone, so the one field that takes a loss keeps the full keyboard.
      assert.match(field, field.includes('lst-stakingAPY') ? /inputmode="text"/ : /inputmode="decimal"/, field);
    }
  }
});
