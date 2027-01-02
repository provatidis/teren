import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { barsAt, LEVEL, loopLink, loopSetup, RATE, SIZES, yearAt, yearWords } from '../public/lib/extra-ten.js';
import { lstHash, readLSTHash } from '../public/lib/lst-links.js';
import { calculateLST } from '../public/models/lst-loop-v2.js';

const file = name => readFile(new URL('../public/' + name, import.meta.url), 'utf8');
const html = await file('extra-10.html'), css = await file('styles/extra-ten.css'), home = await file('index.html');
const plain = markup => markup.replace(/<[^>]+>/g, '').replaceAll('&amp;', '&').replaceAll('&nbsp;', ' ').replace(/\s+/g, ' ').trim();
const inside = id => new RegExp('<(\\w+)[^>]*\\bid="ten-' + id + '"[^>]*>([\\s\\S]*?)</\\1>').exec(html)[2];
const rates = Array.from({ length: (RATE.max - RATE.min) / RATE.step + 1 }, (_, n) => RATE.min + n * RATE.step);
const each = work => { for (const borrowed of SIZES) for (const rate of rates) work(rate, borrowed); };
const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 1e-9, `${what}: ${actual}, not ${expected}`);
// The three changes under the page, each from its opening example.
const TAKES = { discount: .48, swap: .48, days: 39 };
const changed = (change, borrowed = SIZES[0]) => ({ ...loopSetup(RATE.start, borrowed), ...change });
const SETUPS = [changed({ discount: TAKES.discount }), changed({ swapCost: TAKES.swap }), changed({ rateChange: true, laterAPR: 8, changeDay: 365 - TAKES.days })];
const ahead = setup => Math.round(calculateLST(setup).vsHolding * 2000 * 100) / 100;

test('the page carries its opening example in full before any script runs', () => {
  const said = yearWords(RATE.start, SIZES[0]);
  assert.equal(plain(html.match(/<h2 id="ten-headline">([\s\S]*?)<\/h2>/)[1]), said.headline.join(' '));
  for (const name of ['borrowed', 'rate', 'shown', 'earned', 'interest', 'more', 'loop', 'holding', 'note']) assert.equal(plain(inside(name)), said[name], name);
  assert.ok(html.includes('Staking on the borrowed <span id="ten-on">' + said.borrowed + '</span>'));
  assert.ok(html.includes('data-state="' + said.state + '"'));
  assert.equal(plain(inside('jump')), 'Try 4%');
  assert.equal(html.match(/id="ten-lab" href="([^"]+)"/)[1].replaceAll('&amp;', '&'), loopLink(RATE.start, SIZES[0]));
  assert.ok(html.includes(`<input id="ten-slider" type="range" min="${RATE.min}" max="${RATE.max}" step="${RATE.step}" value="${RATE.start}" aria-valuetext="${said.shown}. ${said.headline.join(' ')}"`));
  assert.deepEqual([...html.matchAll(/<button type="button" value="(\d+)" aria-pressed="(\w+)" disabled>([^<]+)</g)].map(match => match.slice(1)), [['2000', 'true', '$2,000'], ['7000', 'false', '$7,000']]);
});

test('the stylesheet’s bars are as long as the numbers make them', () => {
  const { earned, interest } = barsAt(RATE.start), percent = value => Number(value.toFixed(2)) + '%';
  assert.ok(css.includes(`--earned: ${percent(earned)}`));
  assert.ok(css.includes(`.ten-cost { width: ${percent(interest)}`) && css.includes(`.ten-gap { left: ${percent(interest)}; width: ${percent(earned - interest)}`));
  for (const rate of rates) { near(barsAt(rate).earned, earned, 'staking does not depend on the loan’s rate'); assert.ok(barsAt(rate).interest <= 100); }
});

test('every step of the slider agrees with the same sums done by hand', () => {
  each((rate, borrowed) => {
    const year = yearAt(rate, borrowed), interest = borrowed * (Math.exp(rate / 10000) - 1), at = rate + ' on ' + borrowed;
    near(year.earned, borrowed * .04, 'staking at ' + at);
    near(year.interest, interest, 'interest at ' + at);
    near(year.more, borrowed * .04 - interest, 'beside holding at ' + at);
    near(year.holding, 1040, 'holding'); near(year.loop, 1040 + borrowed * .04 - interest, 'the loop at ' + at);
    near(year.health, (1000 + borrowed) * .94 / borrowed, 'health factor at ' + at);
    near(year.breakEven, Math.log(1.04) * 100, 'the break-even rate at ' + at);
    near(calculateLST(loopSetup(rate, borrowed)).start.debt * 2000, borrowed, 'the loan');
  });
});

test('the words change where the outcome does', () => {
  assert.equal(LEVEL, 392);
  each((rate, borrowed) => {
    const { more } = yearAt(rate, borrowed), said = yearWords(rate, borrowed), shown = said.headline.join(' ');
    assert.equal(said.state, rate === 392 ? '' : rate < 392 ? 'more' : 'less', shown);
    assert.equal(Math.sign(more), rate <= 392 ? 1 : -1, shown);
    if (rate !== 392) assert.match(shown, rate < 392 ? /^Borrow \$[27],000 for a year\. Earn \$[\d.]+ more\.$/ : /^Borrow \$[27],000 for a year\. Earn \$[\d.]+ less\.$/);
    for (const text of JSON.stringify(said).match(/"[^"]*"/g)) assert.doesNotMatch(text, /undefined|NaN|\$-|-\$|[+−]\$0\.00/, shown + text);
  });
  const headlines = [[344, 2000, 'Borrow $2,000 for a year. Earn $10 more.'], [344, 7000, 'Borrow $7,000 for a year. Earn $35 more.'], [390, 2000, 'Borrow $2,000 for a year. Earn $0.46 more.'],
    [392, 2000, 'At 3.92%, the loan costs what staking earns.'], [392, 7000, 'At 3.92%, the loan costs what staking earns.'], [394, 2000, 'Borrow $2,000 for a year. Earn $0.37 less.'],
    [400, 2000, 'Borrow $2,000 for a year. Earn $1.62 less.'], [500, 7000, 'Borrow $7,000 for a year. Earn $79 less.']];
  for (const [rate, borrowed, headline] of headlines) assert.equal(yearWords(rate, borrowed).headline.join(' '), headline);
  const note = rate => yearWords(rate, 2000).note;
  assert.equal(note(344), 'Interest on the interest makes 3.44% cost 3.5% over the year. Staking’s 4% already includes that. They meet at 3.92%.');
  assert.equal(note(390), 'Interest on the interest makes 3.9% cost 3.98% over the year. Staking’s 4% already includes that. They meet at 3.92%.');
  assert.equal(note(392), 'This is the line. Above it, just holding wins.');
  assert.equal(note(394), 'Interest on the interest makes 3.94% cost 4.02% over the year, more than the 4% staking earns. They meet at 3.92%.');
  assert.equal(note(500), 'Interest on the interest makes 5% cost 5.13% over the year, more than the 4% staking earns. They meet at 3.92%.');
  // The yearly cost in the note is the rate charged on its own interest too, the same for both loans, and on the right side of 4%.
  each((rate, borrowed) => {
    const said = yearWords(rate, borrowed).note.match(/^Interest on the interest makes ([\d.]+)% cost ([\d.]+)% over the year(, more)?/);
    if (rate === 392 || rate === 400) return assert.equal(said, null);
    assert.deepEqual([Number(said[1]), Number(said[2])], [rate / 100, Number((100 * (Math.exp(rate / 10000) - 1)).toFixed(2))]);
    assert.equal(Number(said[2]) > 4, rate > 392); assert.equal(Boolean(said[3]), rate > 392); assert.ok(Number(said[2]) > rate / 100);
  });
  assert.match(note(400), /^Both say 4%, so why less\? .* brings it to 4\.08%\.$/);
  assert.equal((yearAt(400, 2000).interest / 20).toFixed(2), '4.08');
});

test('the sentences that do not change are true of the same loop', () => {
  const page = plain(html), says = text => assert.ok(page.includes(text), text);
  says(`The break-even rate stays at ${LEVEL / 100}%. But your health factor starts at ${yearAt(344, 7000).health.toFixed(2)} instead of ${yearAt(344, 2000).health.toFixed(2)}, and below 1 the loan can be liquidated.`);
  // What the discount and the swap leave rounds to nothing beside $10, at both sizes, and one more hundredth of a percent ends behind.
  says(`If buyers pay ${TAKES.discount}% less for wstETH that day, the loop and holding both end at about $1,035. The $10 is gone, however much you borrowed.`);
  says(`Lose ${TAKES.swap}% when you swap the borrowed WETH for wstETH, and the $10 is gone too.`);
  for (const borrowed of SIZES) {
    for (const name of ['discount', 'swapCost']) { const left = ahead(changed({ [name]: .48 }, borrowed)); assert.ok(left >= 0 && left < .1, name + ' leaves ' + left); assert.ok(ahead(changed({ [name]: .49 }, borrowed)) < 0); }
    const { end, holding } = calculateLST(changed({ discount: .48 }, borrowed)); assert.deepEqual([Math.round(end.net * 2000), Math.round(holding * 2000)], [1035, 1035]);
  }
  says(`The loan costs 8% for ${TAKES.days} days and 3.44% for the rest of the year. You end 11 cents behind, because the average rate went above 3.92%.`);
  assert.equal(ahead(SETUPS[2]), -.11); assert.ok(calculateLST(SETUPS[2]).averageBorrowAPR > yearAt(344, 2000).breakEven);
  assert.ok(ahead(changed({ rateChange: true, laterAPR: 8, changeDay: 365 - TAKES.days + 1 })) > 0, 'one day fewer still ends ahead');
  says('With $2,000 borrowed, nothing is left. With $7,000, you keep $25.');
  assert.deepEqual(SIZES.map(borrowed => Math.round(yearAt(344, borrowed).more - 10)), [0, 25]);
  says('If ETH falls, the loop falls by the same share as just holding, because the debt is in WETH too. What can get it liquidated is wstETH losing value against ETH. With $7,000 borrowed, about 7% is enough, if the lender counts it.');
  for (const borrowed of SIZES) {
    const before = calculateLST(loopSetup(344, borrowed)), after = calculateLST({ ...loopSetup(344, borrowed), ethUSD: 1000 });
    near(after.end.net, before.end.net, 'the loop in ETH'); near(after.holding, before.holding, 'holding in ETH'); near(after.end.healthFactor, before.end.healthFactor, 'the health factor');
  }
  // If the lender counts what wstETH sells for, 6.9% less is still above 1 and 7% is not. If it does not, neither changes a thing.
  const health = (discount, oracleMode) => calculateLST({ ...loopSetup(344, 7000), oracleMode, days: 0, discount }).end.healthFactor;
  assert.ok(health(6.9, 'market') > 1 && health(7, 'market') < 1); near(health(7, 'rate'), health(0, 'rate'), 'a lender that does not count it');
});

test('each link opens the same loop in the wstETH lab', () => {
  each((rate, borrowed) => {
    const link = loopLink(rate, borrowed);
    assert.equal(link, 'lending.html' + lstHash(loopSetup(rate, borrowed), 'hold'));
    assert.equal(readLSTHash(link.slice('lending.html'.length)).status, 'ready');
  });
  const links = [...html.matchAll(/<a href="([^"]+)" aria-label="Open this loop: /g)].map(match => match[1].replaceAll('&amp;', '&'));
  assert.deepEqual(links, SETUPS.map(setup => 'lending.html' + lstHash(setup, 'hold')));
});

test('the page leads to the fall in ETH and to how its results are made', async () => {
  assert.match(html, /<a href="one-fall">One fall, four positions →<\/a>/);
  assert.match(html, /<a href="methods\.html#lst-loops">How the results are made/);
  assert.match(await file('methods.html'), /\bid="lst-loops"/);
});

test('Home links the page after One fall, four positions', () => {
  const cards = [...home.matchAll(/<a class="home-across" href="([^"]+)">([\s\S]*?)<\/a>/g)].map(match => [match[1], plain(match[2])]);
  assert.deepEqual(cards.map(([href]) => href), ['one-fall', 'extra-10']);
  assert.equal(cards[1][1], 'wstETH LOOPS The extra $10 → Would you borrow $2,000 to earn another $10?');
});
