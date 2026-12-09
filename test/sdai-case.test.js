import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadSdaiCase, summarizeSdaiCase } from '../public/data/sdai-case.js';

const capture = await readFile(new URL('../public/examples/pendle-sdai-march-2024.json', import.meta.url), 'utf8');
const record = JSON.parse(capture);

test('archived swap fills reconcile with settlement, expiry and the separate flat-rate scenario', () => {
  const result = summarizeSdaiCase(record);
  const historical = record.budgets['100'].outcomes['19529386'];
  for (const [key, recordedName] of [['pt', 'PT'], ['yt', 'YT'], ['hold', 'hold']]) {
    assert.equal(result.small[key].toFixed(2), Number(historical[recordedName]).toFixed(2));
  }
  assert.equal(result.original.pt.toFixed(2), Number(record.budgets['1000'].PT).toFixed(2));
  assert.equal(result.original.hold.toFixed(2), Number(record.budgets['1000'].hold).toFixed(2));
  assert.equal(result.original.yt, null);
  assert.equal(result.maximumYtDai.toFixed(2), '201.05');
  assert.equal(result.ytUnits, 22712.613887);
  assert.equal(result.flatYtDai.toFixed(2), '88.53');
  assert.equal(result.expiryYtDai.toFixed(2), '183.38');
  assert.equal(result.settlementDelaySeconds, 5807);
  assert.deepEqual([result.entrySavingsApy, result.changedSavingsApy, result.feePercent], [5, 15, 3]);
  assert.equal(result.entryImpliedApy.toFixed(2), '5.35');
  // The return the page states ends where its table is valued, at settlement about 97 minutes after expiry.
  assert.equal(result.periodYieldPercent.toFixed(4), '0.8350');
  assert.equal(result.annualizedYieldPercent.toFixed(2), '10.62');
  assert.equal(Math.round(result.settlementDelaySeconds / 60), 97);
});

test('a reader who multiplies the numbers on Results reaches the table', async () => {
  const result = summarizeSdaiCase(record);
  // As displayed: the return to four decimals, the principal as a whole number, the fee as 3%.
  const shown = Number(result.periodYieldPercent.toFixed(4)) / 100, principal = Math.round(result.ytUnits);
  assert.equal((1000 * (1 + shown)).toFixed(2), result.original.hold.toFixed(2));
  assert.equal((principal * shown * (1 - result.feePercent / 100)).toFixed(2), result.small.yt.toFixed(2));
  // Measured to the first block after expiry, as the sentence once was, the same sums miss the table.
  assert.notEqual((principal * 0.008324 * 0.97).toFixed(2), result.small.yt.toFixed(2));
  const page = await readFile(new URL('../public/yield-inspect.html', import.meta.url), 'utf8');
  assert.match(page, /By settlement, about 97 minutes after maturity, the deposit had earned <strong data-value="periodYieldPercent">/);
  assert.match(page, /The same 100 DAI purchase of YT would have paid about <strong data-value="flatYtDai">—<\/strong> at scheduled maturity\./);
  assert.match(page, /the PT buyer ended with <span data-value="small\.pt">—<\/span> DAI\. Holding sDAI ended at <span data-value="small\.hold">—<\/span>: it kept earning the savings rate after the rise, and the PT buyer’s return was fixed at entry\. The YT buyer received <span data-value="small\.yt">—<\/span> DAI/);
  assert.ok(result.small.pt < result.small.hold && result.small.hold < result.small.yt, 'The order the sentences describe.');
  assert.doesNotMatch(page, /(January|February|March) \d{1,2}\b(?! \d{4})|Try the same choice/, 'Dates are written day first, and no heading invites an action the page does not offer.');
});

test('the log numbers on Evidence are where the recorded receipts hold those amounts', async () => {
  const page = await readFile(new URL('../public/yield-inspect.html', import.meta.url), 'utf8');
  assert.match(page, /the redemption returned, in log 142\./); assert.match(page, /to the smallest unit, in logs 230 to 232\./);
  const amounts = (hash, index) => { const log = record.receipts[hash].logs.find(item => Number(item.logIndex) === index), data = log.data.slice(2);
    return Array.from({ length: data.length / 64 }, (_, word) => BigInt('0x' + data.slice(word * 64, word * 64 + 64))); };
  const units = text => { const [whole, fraction] = text.split('.'); return BigInt(whole) * 10n ** 18n + BigInt(fraction.padEnd(18, '0')); };
  const checks = record.receipt_checks;
  const redemption = amounts('0x3813f5216294922de90b79982a9e0ca897cc0aea0eb3a20d2dd1692f275ea8ad', 142);
  assert.ok(redemption.includes(units(checks.real_PT_burned)) && redemption.includes(units(checks.real_SY_for_PT)));
  const claim = '0x45367012f6706ce0c0c407cc67b89d1154106e5ec699338109c38e3046204224';
  assert.ok(amounts(claim, 230).includes(units(checks.real_claim_SY_to_treasury)));
  assert.ok(amounts(claim, 231).includes(units(checks.real_claim_SY_to_holder)) && amounts(claim, 232).includes(units(checks.real_claim_SY_to_holder)));
});

test('a settlement redemption preview cannot stand in for the prompt expiry preview', () => {
  const mixed = structuredClone(record);
  mixed.reads.yt_sale_claim_100_19528924 = mixed.reads.yt_sale_claim_100_19529386;
  assert.throws(() => summarizeSdaiCase(mixed), /recorded accounting/);
});

test('the case loader accepts only the exact published capture', async context => {
  const fetch = globalThis.fetch;
  let body = capture;
  context.mock.method(globalThis, 'fetch', (url, options) => {
    assert.match(url.pathname, /\/examples\/pendle-sdai-march-2024\.json$/);
    return fetch('data:application/json;base64,' + Buffer.from(body).toString('base64'), options);
  });
  assert.equal((await loadSdaiCase()).small.yt.toFixed(2), '183.96');
  // Extra whitespace leaves both the JSON and the arithmetic valid.
  body = capture + '\n';
  await assert.rejects(loadSdaiCase());
});
