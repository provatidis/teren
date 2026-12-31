// The pictures that links to Home, the three labs, the sDAI month, One fall and The extra $10 show, in the lesson pictures' frame. Home's
// is the example it opens on, and One fall's is the fall it opens on, with what each position is worth afterwards. A lab's shows what the reader moves and leaves the results open, with no amounts:
// a link to somebody's own setup shows the lab's picture too, and must not contradict that setup.
// The sDAI month is a record, so its picture gives the recorded rate and days, and leaves the results open.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { summarizeSdaiCase } from '../../public/data/sdai-case.js';
import { HOME_EXAMPLES } from '../../public/lib/home-examples.js';
import { RATE, SIZES, yearAt, yearWords } from '../../public/lib/extra-ten.js';
import { FALL, fallAt, fallWords, START } from '../../public/lib/one-fall.js';
import { priceAt, SLIDER_STEPS } from '../../public/lib/price-slider.js';
import { calculateLoan, LOAN_DEFAULTS } from '../../public/models/collateral-loan-v2.js';
import { calculateScenario, DEFAULT_SCENARIO, LIMITS } from '../../public/models/cp50-v2.js';
import { DEPOSIT, grossYieldAt, splitDeposit, SPLIT_DEFAULTS, YT_FEE } from '../../public/models/split-yield-v1.js';
import { cardDocument, OPEN } from './lesson-card.js';

// Charts are drawn in percent of their box, with room above the highest line and below the lowest.
const line = points => 'M' + points.map(([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2)).join(' L');
const height = (value, low, high) => 95 - (value - low) / (high - low) * 90;
const svg = paths => '<svg viewBox="0 0 100 100" preserveAspectRatio="none">' + paths.map(([kind, d]) => `<path class="${kind}" d="${d}"/>`).join('') + '</svg>';
const level = y => `M0 ${y}L100 ${y}`;
const tag = (words, x, y, kind) => `<small class="${kind}" style="left:${x}%;top:${y}%">${words}</small>`;
const plot = (caption, chart, at) => `<div class="plot">${caption ? `<p>${caption}</p>` : ''}<div class="ch">${chart}</div><div class="sl"><b style="left:${at}%"></b></div></div>`;

function home() {
  const example = HOME_EXAMPLES.liquidity, { start, steps, point, y } = example, { headline } = example.view(start), paths = example.paths();
  // The picture's shorter words stand for these amounts, so the example must still use them.
  assert.equal(example.view(point).headline, 'Same price. Same $1,000.'); assert.equal(example.shown(point), '$2,000');
  assert.match(headline, /^Up \$\d+, yet \$\d+ behind holding\.$/); assert.match(example.view(start).values[1][0], /before fees/);
  const at = start / steps * 100, spot = `style="left:${at}%;top:${100 * y(start)}%"`;
  const chart = svg([['gap', paths.area], ['dash', paths.line], ['mint', paths.curve]]) + `<b class="stem" ${spot}></b><b class="ring" ${spot}></b>` + tag(example.level, 0, 100 * y(point), 'up');
  const setup = ['$1,000 in a pool, before fees.', `ETH rose from ${example.shown(point)} to ${example.shown(start)}.`];
  return { kind: 'home', corner: 'DeFi lessons and experiments', title: 'Look closely.',
    panel: `<div class="say"><strong>${headline.replace(', yet', ',<br>yet')}</strong><p>${setup.join('<br>')}</p></div>` + plot('', chart, at),
    alt: `$1,000 in a pool, before fees, as ETH rose from ${example.shown(point)} to ${example.shown(start)}: ${headline.replace('Up', 'up')}` };
}

const lab = ({ caption, chart, at, results, ...words }) => ({ ...words, kind: 'lab',
  panel: plot(caption, chart, at) + `<div class="asks a${results.length}">` + results.map(([label, key]) => `<div>${key ? `<u class="${key}"></u>` : ''}<span>${label}</span>${OPEN}</div>`).join('') + '</div>' });

// The curves part more clearly after a doubling with some fees than at the lab's own opening price.
const DOUBLED = { ...DEFAULT_SCENARIO, futurePrice: 4000, fees: 100 };
function liquidity() {
  const [low, high] = [-SLIDER_STEPS, SLIDER_STEPS].map(step => priceAt(step, DOUBLED.initialPrice, LIMITS.futurePrice));
  const results = Array.from({ length: 81 }, (_, i) => calculateScenario({ ...DOUBLED, futurePrice: low + (high - low) * i / 80 }));
  const least = Math.min(...results.map(result => result.lpValue)), most = Math.max(...results.map(result => result.holdValue));
  const [hold, pool] = ['holdValue', 'lpValue'].map(key => results.map((result, i) => [i / 80 * 100, height(result[key], least, most)]));
  return lab({ corner: 'Liquidity lab', title: 'Change price, range or fees. Compare with holding.', caption: 'Move the ETH price',
    chart: svg([['gap', line([...hold, ...pool.toReversed()]) + 'Z'], ['dash', line(hold)], ['mint', line(pool)]]), at: (DOUBLED.futurePrice - low) / (high - low) * 100,
    results: [['Holding', 'key dashed'], ['Your position', 'key']],
    alt: 'A slider for the ETH price, under a chart of holding and your position.' });
}

function lending() {
  // The lab's slider runs from a quarter of the starting price to one and three quarters of it.
  const [low, high] = [LOAN_DEFAULTS.start * .25, LOAN_DEFAULTS.start * 1.75], x = price => (price - low) / (high - low) * 100;
  const health = future => calculateLoan({ ...LOAN_DEFAULTS, future }).end.healthFactor, y = factor => height(factor, 0, health(high));
  const boundary = x(calculateLoan(LOAN_DEFAULTS).end.boundaryPrice);
  return lab({ corner: 'Lending lab', title: 'Supply ETH, borrow USDC, then change price or time.', caption: 'Move the ETH price',
    chart: svg([['risk', `M0 0H${boundary}V100H0Z`], ['dash', level(y(1))], ['mint', line([[0, y(health(low))], [100, y(health(high))]])]]) + tag('Liquidation boundary', 100, y(1), 'down'), at: x(LOAN_DEFAULTS.future),
    results: [['Health factor', 'key'], ['Assets minus debt']],
    alt: 'A slider for the ETH price, under a chart of the health factor and the liquidation boundary.' });
}

function yieldTrading() {
  const { days, switchDay } = SPLIT_DEFAULTS, cost = splitDeposit(SPLIT_DEFAULTS).ytCost, y = amount => height(amount, 0, cost * 1.3);
  const interest = Array.from({ length: days + 1 }, (_, day) => [day / days * 100, y(DEPOSIT * grossYieldAt(SPLIT_DEFAULTS, day) * (1 - YT_FEE))]);
  return lab({ corner: 'Yield trading lab', title: 'How much would you pay today for future interest?', caption: 'Move the day the rate changes',
    chart: svg([['dash', level(y(cost))], ['mint', line(interest)]]) + tag('What it cost', 100, y(cost), 'up end') + tag('Interest after fees', 100, 79, 'own'), at: switchDay / days * 100,
    results: [['Buy PT'], ['Buy YT'], ['Hold']],
    alt: 'A slider for the day the rate changes, under a chart of the interest after fees and what it cost.' });
}

function sdaiMonth() {
  const record = JSON.parse(readFileSync(new URL('../../public/examples/pendle-sdai-march-2024.json', import.meta.url), 'utf8')), { reads } = record;
  const { entrySavingsApy, changedSavingsApy } = summarizeSdaiCase(record), time = read => record.block_headers[read.block].timestamp;
  const start = time(reads.yt_entry_index), change = time(reads.dsr_after_change), end = Number(reads.contract_expiry.result);
  // The rate is drawn from zero, against the days it applied.
  const x = (change - start) / (end - start) * 100, [before, after] = [entrySavingsApy, changedSavingsApy].map(rate => 96 - rate / changedSavingsApy * 66);
  const day = seconds => new Date(seconds * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const year = new Date(end * 1000).getUTCFullYear(), rates = `M0 ${before}H${x}V${after}H100`, choices = ['Buy PT', 'Buy YT', 'Hold sDAI'];
  return { kind: 'case', corner: 'Pendle · Historical case', title: 'A month of sDAI', css: CASE_CSS,
    panel: '<div class="plot"><p>Dai Savings Rate</p><div class="ch">' + svg([['gap', rates + 'V100H0Z'], ['mint', rates], ['base', 'M0 100H100']])
      + `<strong style="left:0;top:${before}%">${entrySavingsApy}%</strong><strong style="left:${x + 2}%;top:${after}%">${changedSavingsApy}%</strong></div>`
      + `<div class="days"><i style="left:0">${day(start)}</i><i class="mid" style="left:${x}%">${day(change)}</i><i class="end" style="left:100%">${day(end)} ${year}</i></div></div>`
      + '<div class="asks">' + choices.map(label => `<div><span>${label}</span>${OPEN}</div>`).join('') + '</div>',
    alt: `The Dai Savings Rate from ${day(start)} to ${day(end)} ${year}: ${entrySavingsApy}%, then ${changedSavingsApy}% from ${day(change)}. The results of ${choices[0]}, ${choices[1]} and ${choices[2]} are left open.` };
}

// The headline the page opens with, over the same fall and the four positions once ETH is back.
function oneFall() {
  const low = FALL.start, { headline, at, rows } = fallWords(low), { line } = fallAt(low).loan, names = { pool: 'Pool', loan: 'Loan', loop: 'wstETH loop', split: 'PT and YT' };
  // The words say that only the loan ends lower, and only if it is liquidated.
  assert.deepEqual(Object.values(rows).map(row => row.back === '$1,000'), [true, false, true, true]); assert.equal(rows.loan.condition, 'if liquidated');
  // The price has the picture's own scale: the fall takes more of the box than on the page.
  const top = 29, bottom = 73, y = price => top + (bottom - top) * (START - price) / (START - low), across = 50 * (y(line) - top) / (bottom - top);
  const chart = `<i class="zone" style="top:${y(line)}%"></i>` + svg([['mint', `M0 ${top}L50 ${bottom}L100 ${top}`], ['amber', `M${across} ${y(line)}L50 ${bottom}L${100 - across} ${y(line)}`]])
    + `<b class="at" style="top:${y(low)}%"></b><small class="from">$2,000</small><small class="to">$2,000</small><small class="edge">Loan at risk</small><small class="low">${at}</small>`;
  const bars = Object.entries(rows).map(([key, { back, again, condition }]) => `<div class="${key}"><i><u style="width:${again}%"><span>${names[key]}${condition && `<em>, ${condition}</em>`}</span></u></i><strong>${back}</strong></div>`);
  return { kind: 'fall', corner: 'One fall, four positions', title: headline.replace('. ', '.\n'), css: FALL_CSS,
    panel: `<div class="move"><p>ETH price</p><div class="ch">${chart}</div></div><div class="four"><p>Each started with $1,000</p>${bars.join('')}</div>`,
    alt: `Each started with $1,000. ETH fell from $2,000 to ${at}, then returned to $2,000. ${names.pool}, ${names.loop}, and ${names.split}: ${rows.pool.back}. ${names.loan}, ${rows.loan.condition}: ${rows.loan.back}.` };
}

// The question Home asks for the page, over the sums it opens with. Both bars start from zero, so the piece missing from the loan's is the $10.
function extraTen() {
  const { earned, interest, more } = yearAt(RATE.start, SIZES[0]), said = yearWords(RATE.start, SIZES[0]), short = interest / earned * 100;
  // The title's whole amounts stand for these sums.
  assert.deepEqual([said.borrowed, said.more, Math.round(more)], ['$2,000', '+$10.00', 10]);
  const bar = (kind, label, width, amount) => `<div class="${kind}"><i><u style="width:${width}%"><span>${label}</span></u></i><strong>${amount}</strong></div>`;
  const rates = `Staking earns 4% a year. The loan costs ${said.rate}.`;
  return { kind: 'ten', corner: 'The extra $10', title: 'Would you borrow $2,000\nto earn another $10?', css: TEN_CSS,
    panel: `<p>${rates}</p>` + bar('earned', 'Staking on the borrowed ' + said.borrowed, 100, said.earned) + bar('cost', 'Interest on the loan', short, said.interest)
      + `<div class="total"><span>Compared with just holding</span><strong>${said.more}</strong></div>`,
    alt: `${rates} Staking on the borrowed ${said.borrowed}: ${said.earned}. Interest on the loan: ${said.interest}. Compared with just holding: ${said.more}.` };
}

const CSS = `
  .pic .plot{display:flex;flex-direction:column;min-width:0;flex:1}
  .pic .plot>p{font-size:2.9cqw;color:#c0cbd3;margin-bottom:1.5cqw;white-space:nowrap}
  .pic .ch{position:relative;flex:1;min-height:0}
  .pic .ch svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
  .pic .ch path{fill:none;vector-effect:non-scaling-stroke}
  .pic .ch .mint{stroke:#b3d7c8;stroke-width:.42cqw}
  .pic .ch .dash{stroke:#f6f4ee;stroke-width:.25cqw;stroke-dasharray:.9cqw .6cqw}
  .pic .ch .gap{fill:#35686a}
  .pic .ch .risk{fill:#e5bd85;opacity:.22}
  .pic .ch small{position:absolute;font-size:2.4cqw;line-height:1;color:#c0cbd3;white-space:nowrap}
  .pic .ch small.up{transform:translateY(-135%)}
  .pic .ch small.up.end{transform:translate(-100%,-135%)}
  .pic .ch small.down{transform:translate(-100%,45%)}
  .pic .ch small.own{transform:translateX(-100%);color:#b3d7c8}
  .pic .sl{position:relative;height:3.4cqw;margin-top:.7cqw}
  .pic .sl::before{content:"";position:absolute;left:0;right:0;top:calc(50% - .3cqw);height:.6cqw;border-radius:1cqw;background:#8ba3b5}
  .pic .sl b{position:absolute;top:0;width:3.4cqw;height:3.4cqw;margin-left:-1.7cqw;border-radius:50%;background:#12302a;border:.42cqw solid #f6f4ee}
  .pic.lab .dr{flex-direction:row;gap:3.6cqw}
  .pic.lab .asks{gap:0;align-content:space-evenly}
  .pic.lab .asks div{justify-content:flex-start}
  .pic.lab .asks .q{margin-left:auto}
  .pic.lab .asks.a3 .q{height:4.2cqw;font-size:3.1cqw}
  .pic .key{width:2.6cqw;border-top:.42cqw solid #b3d7c8;text-decoration:none}
  .pic .key.dashed{border-top:.3cqw dashed #f6f4ee}
  .pic.home h4{font-size:8.6cqw;top:9.2cqw;letter-spacing:-.045em}
  .pic.home .dr{flex-direction:row;gap:3.5cqw;align-items:stretch;padding-top:3cqw}
  .pic.home .say{display:flex;flex-direction:column;justify-content:center;gap:1.2cqw}
  .pic.home .say strong{font-size:4.1cqw;line-height:1.12;letter-spacing:-.02em;white-space:nowrap}
  .pic.home .say p{font-size:2.7cqw;color:#c0cbd3;white-space:nowrap}
  .pic.home .ch{margin-top:2.4cqw}
  .pic .ring{position:absolute;width:2.2cqw;height:2.2cqw;margin:-1.1cqw;border-radius:50%;background:#b3d7c8;border:.4cqw solid #101c27;outline:.25cqw solid #b3d7c8}
  .pic .stem{position:absolute;bottom:-1.5cqw;width:.17cqw;margin-left:-.08cqw;background:#c0cbd3}
`;

const CASE_CSS = `
  .pic.case h4{font-size:8.6cqw;top:9.2cqw;letter-spacing:-.045em}
  .pic.case .dr{flex-direction:row;gap:3.6cqw}
  .pic.case .ch .base{stroke:#8ba3b5;stroke-width:.25cqw}
  .pic.case .ch strong{position:absolute;font-size:4.4cqw;line-height:1;letter-spacing:-.02em;transform:translateY(-125%)}
  .pic.case .days{position:relative;height:3cqw;margin-top:1.1cqw;font-size:2.4cqw;color:#c0cbd3}
  .pic.case .days i{position:absolute;font-style:normal;white-space:nowrap;line-height:1.1}
  .pic.case .days .mid{transform:translateX(-50%)}
  .pic.case .days .end{transform:translateX(-100%)}
  .pic.case .asks{gap:0;align-content:space-evenly}
  .pic.case .asks div{justify-content:flex-start;gap:2cqw}
  .pic.case .asks .q{margin-left:auto;height:4.2cqw;font-size:3.1cqw}
`;

const FALL_CSS = `
  .pic.fall h4{font-size:5.8cqw;top:9.7cqw;white-space:pre-line}
  .pic.fall .dr{flex-direction:row;gap:3.4cqw}
  .pic.fall .dr p{font-size:2.9cqw;color:#c0cbd3;margin-bottom:1.1cqw;white-space:nowrap}
  .pic.fall .move{flex:0 0 38cqw;display:flex;flex-direction:column;min-width:0}
  .pic.fall .ch{border-radius:1cqw;background:#152735;overflow:hidden}
  .pic.fall .ch path{stroke:#b3d7c8;stroke-width:.5cqw;stroke-linejoin:round}
  .pic.fall .ch .amber{stroke:#e5bd85}
  .pic.fall .zone{position:absolute;inset:auto 0 0;border-top:.2cqw dashed #e5bd85;background:repeating-linear-gradient(135deg,#e5bd8524 0 .6cqw,transparent .6cqw 1.3cqw)}
  .pic.fall .ch small{font-size:2.5cqw}
  .pic.fall .ch .from{left:1.3cqw;top:1cqw}
  .pic.fall .ch .to{right:1.3cqw;top:1cqw}
  .pic.fall .ch .edge{left:1.3cqw;bottom:1.05cqw;color:#e5bd85}
  .pic.fall .ch .low{left:calc(50% + 2.1cqw);bottom:1.05cqw;color:#e5bd85;font-weight:700}
  .pic.fall .at{position:absolute;left:50%;width:2.4cqw;height:2.4cqw;margin:-1.2cqw;border-radius:50%;background:#e5bd85;border:.4cqw solid #152735;outline:.25cqw solid #e5bd85}
  .pic.fall .four{flex:1;min-width:0;display:grid;grid-template-columns:1fr auto;column-gap:1.8cqw;align-items:center;align-content:space-between;font-size:2.9cqw;line-height:1.1}
  .pic.fall .four p{grid-column:1/-1;margin-bottom:.3cqw}
  .pic.fall .four div{display:contents}
  .pic.fall .four i{height:3.5cqw;border-radius:.7cqw;overflow:hidden;background:repeating-linear-gradient(135deg,#e5bd85 0 .6cqw,#99815f .6cqw 1.05cqw);font-style:normal}
  .pic.fall .four u{display:flex;align-items:center;height:100%;background:#b3d7c8;text-decoration:none}
  .pic.fall .four .loan u{border-right:.3cqw solid #243747}
  .pic.fall .four span{padding-left:1.1cqw;color:#101c27;font-weight:600;font-size:2.6cqw;white-space:nowrap}
  .pic.fall .four em{font-style:normal;font-weight:500}
  .pic.fall .four strong{font-size:3.2cqw;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
  .pic.fall .four .loan strong{color:#e5bd85}
`;

const TEN_CSS = `
  .pic.ten h4{font-size:5.8cqw;top:9.7cqw;white-space:pre-line}
  .pic.ten .dr{display:grid;grid-template-columns:1fr auto;column-gap:2.4cqw;align-items:center;align-content:space-between}
  .pic.ten .dr>p{grid-column:1/-1;margin:0}
  .pic.ten .dr>div{display:contents}
  .pic.ten i{height:3.8cqw;display:flex;font-style:normal}
  .pic.ten .cost i::after{content:"";flex:1;border:.25cqw dashed #b3d7c8;border-left:0;border-radius:0 .7cqw .7cqw 0}
  .pic.ten u{display:flex;align-items:center;height:100%;border-radius:.7cqw;background:#b3d7c8;text-decoration:none}
  .pic.ten .cost u{border-radius:.7cqw 0 0 .7cqw;background:#7fa3bd}
  .pic.ten i span{padding-left:1.3cqw;color:#101c27;font-weight:600;font-size:2.8cqw;line-height:1;white-space:nowrap}
  .pic.ten strong{font-size:3.5cqw;line-height:1;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
  .pic.ten .total span,.pic.ten .total strong{align-self:stretch;display:flex;align-items:center;padding-top:1.3cqw;border-top:.17cqw solid #526c80}
  .pic.ten .total span{font-size:3.1cqw;font-weight:600;margin-right:-2.4cqw}
  .pic.ten .total strong{font-size:4.7cqw;line-height:1;color:#b3d7c8;justify-content:flex-end}
`;

// A title can break at a set place. Its description reads on.
const picture = (file, { alt, css = '', ...card }) => Object.freeze({ file, title: card.title, document: cardDocument({ ...card, css: CSS + css }),
  alt: (card.kind === 'home' ? 'Teren. ' + card.title + ' ' + card.corner : card.corner + '. ' + card.title.replace('\n', ' ')).replace(/([^.?])$/, '$1.') + ' ' + alt });
export const SHARE_CARDS = Object.freeze({
  'index.html': picture('social-preview.png', home()),
  'liquidity.html': picture('labs/liquidity.png', liquidity()),
  'lending.html': picture('labs/lending.png', lending()),
  'yield.html': picture('labs/yield.png', yieldTrading()),
  'yield-inspect.html': picture('sdai-month.png', sdaiMonth()),
  'one-fall.html': picture('one-fall.png', oneFall()),
  'extra-10.html': picture('extra-10.png', extraTen()),
});
// Pages without a picture of their own show Home's.
export const shareCard = page => SHARE_CARDS[page] ?? SHARE_CARDS['index.html'];
