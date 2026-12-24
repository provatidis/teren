// The picture a link to a lesson shows, 1200 by 630. It is laid out in units of its own width,
// asks the lesson's question and leaves the answer blank. render-lesson-cards.js draws it.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { lessonRoute } from '../../public/lib/lesson-pages.js';
import { LESSON_HEADS, TOPICS } from './lesson-heads.js';

const logo = readFileSync(new URL('../../public/assets/teren-logo.svg', import.meta.url), 'utf8').match(/<g fill[\s\S]*<\/g>/)[0];
export const OPEN = '<b class="q">?</b>';
const usd = (value, cents) => '$' + value.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });

const rows = list => `<div class="rows r${list.length}">` + list.map(row => row.ask
  ? `<span>${row.label}</span><i class="t">${row.before ? `<em>${row.before} →</em>` : ''}${OPEN}</i>`
  : `<span>${row.label}</span><i class="t"><u class="${row.kind}" style="width:${(row.part * 100).toFixed(1)}%"></u></i><strong>${row.value}</strong>`).join('') + '</div>';

const boxes = list => `<div class="boxes n${list.length}">` + list.map(box => `<div><span>${box.label}</span><strong>`
  + (box.note ? `<em class="sm">${box.note}</em>` : '') + (box.value ? `<em>${box.value}</em>` : '')
  + (box.ask ? (box.value ? ' <s>→</s> ' : '') + OPEN : '') + '</strong></div>').join('') + '</div>';

// A rate that steps up on a day of a 90-day term.
const steps = days => '<div class="boxes n2">' + days.map(day => `<div><span>It rises on day ${day}</span><svg viewBox="0 0 300 70" preserveAspectRatio="none">`
  + `<path d="M0 70V54H${day / 90 * 300}V10H300V70Z"/></svg><strong><em class="sm">Interest</em> ${OPEN}</strong></div>`).join('') + '</div>';

function priceLine({ min, max, bands, from, to, cents }, asks) {
  const x = value => (value - min) / (max - min) * 100, two = bands.length > 1;
  const ends = ([low, high]) => two ? '' : `<small style="left:${x(low)}%">${usd(low, cents)}</small><small style="left:${x(high)}%">${usd(high, cents)}</small>`;
  const move = from === to ? '' : `<b class="dot from" style="left:${x(from)}%"></b><b class="mv" style="left:${Math.min(x(from), x(to))}%;width:${Math.abs(x(to) - x(from))}%"></b>`;
  return `<div class="axisrow"><div class="axis ${two ? 'two' : ''}">`
    + bands.map(band => `<u style="left:${x(band[0])}%;width:${x(band[1]) - x(band[0])}%"></u>` + ends(band)).join('') + move
    + `<b class="dot" style="left:${x(to)}%"></b><strong style="left:${x(to)}%">ETH ${usd(to, cents)}</strong></div>`
    + '<div class="asks">' + asks.map(label => `<div><span>${label}</span>${OPEN}</div>`).join('') + '</div></div>';
}

const drawing = picture => picture.rows ? rows(picture.rows) : picture.boxes ? boxes(picture.boxes)
  : picture.steps ? steps(picture.steps) : priceLine(picture.axis, picture.asks);
export const lessonTopic = address => TOPICS[lessonRoute(address).split('#')[0]];

const CSS = `
  body { margin: 0; background: #000; }
  .pic{container-type:inline-size;aspect-ratio:1200/630;background:#101c27;color:#f6f4ee;overflow:hidden;position:relative;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.2}
  .pic *{box-sizing:border-box;margin:0}
  .pic .top{position:absolute;left:5cqw;right:5cqw;top:4.2cqw;display:flex;justify-content:space-between;align-items:center;font-size:2.8cqw;color:#c0cbd3}
  .pic .lg{width:15cqw;height:4.2cqw;display:block}
  .pic h4{position:absolute;left:5cqw;right:4cqw;top:10.2cqw;height:13.4cqw;display:flex;align-items:center;font-size:5.6cqw;line-height:1.1;letter-spacing:-.025em;font-weight:700;text-wrap:balance}
  .pic .dr{position:absolute;left:4cqw;right:4cqw;bottom:3.6cqw;height:24.2cqw;background:#243747;border-radius:1.8cqw;padding:2.1cqw 2.6cqw 2.2cqw;display:flex;flex-direction:column}
  .pic .dr>p{font-size:2.9cqw;color:#c0cbd3;margin-bottom:1.3cqw;white-space:nowrap}
  .pic .q{display:inline-grid;place-items:center;border:.35cqw dashed #b3d7c8;color:#b3d7c8;border-radius:.9cqw;font-size:3.5cqw;line-height:1;font-weight:700;min-width:7cqw;height:4.7cqw}
  .pic .rows{flex:1;display:grid;grid-template-columns:auto 1fr auto;column-gap:2.2cqw;align-items:center;align-content:space-evenly;font-size:3.2cqw}
  .pic .rows span{white-space:nowrap}
  .pic .rows strong{font-size:3.5cqw;text-align:right;white-space:nowrap}
  .pic .t{display:flex;align-items:center;gap:1.4cqw;height:4.7cqw;font-style:normal}
  .pic .rows .t:has(.q){grid-column:2/4}
  .pic .t .q{flex:1}
  .pic .t em{font-style:normal;font-weight:700;font-size:3.5cqw}
  .pic .r3 .t{height:3.9cqw}
  .pic .r3 .q{height:3.9cqw;font-size:3cqw}
  .pic .r3 .t u{height:2.7cqw}
  .pic .t u{display:block;height:3.1cqw;border-radius:.5cqw;background:#c0cbd3;text-decoration:none}
  .pic .t u.eth{background:#f3d58e}
  .pic .t u.mint{background:#b3d7c8}
  .pic .t u.debt{background:repeating-linear-gradient(135deg,#e5bd85 0 .9cqw,#99815f .9cqw 1.3cqw)}
  .pic .boxes{flex:1;display:grid;grid-template-columns:repeat(2,1fr);gap:1.8cqw}
  .pic .boxes.n3{grid-template-columns:repeat(3,1fr)}
  .pic .boxes>div{background:#152735;border:.17cqw solid #526c80;border-radius:1.1cqw;padding:1.5cqw 1.9cqw;display:flex;flex-direction:column;justify-content:space-between;gap:.5cqw;font-size:3cqw;min-height:0}
  .pic .boxes span{color:#c0cbd3;white-space:nowrap}
  .pic .boxes strong{font-size:4cqw;display:flex;align-items:center;gap:1.3cqw;white-space:nowrap;min-height:4.7cqw}
  .pic .boxes em{font-style:normal}
  .pic .boxes em.sm{font-size:3cqw;font-weight:500;color:#c0cbd3}
  .pic .boxes s{text-decoration:none;color:#c0cbd3}
  .pic .boxes .q{flex:1}
  .pic .boxes.n3 strong{font-size:3.2cqw}
  .pic .boxes.n3>div{padding:1.5cqw}
  .pic .boxes.n3{gap:1.3cqw}
  .pic .boxes svg{width:100%;height:3.1cqw;display:block}
  .pic .boxes svg path{fill:#a9c7f5}
  .pic .axisrow{flex:1;display:grid;grid-template-columns:1fr auto;gap:3.4cqw;align-items:stretch}
  .pic .axis{position:relative;margin:0 1cqw}
  .pic .axis::before{content:"";position:absolute;left:0;right:0;top:50%;height:.35cqw;background:#8ba3b5}
  .pic .axis u{position:absolute;top:calc(50% - 2cqw);height:4.2cqw;background:#b3d7c84d;border-inline:.4cqw solid #b3d7c8;text-decoration:none}
  .pic .axis small{position:absolute;top:calc(50% + 2.9cqw);transform:translateX(-50%);font-size:2.7cqw;color:#c0cbd3;white-space:nowrap}
  .pic .axis strong{position:absolute;top:calc(50% - 6.4cqw);transform:translateX(-50%);font-size:3.1cqw;white-space:nowrap}
  .pic .dot{position:absolute;top:calc(50% - 1.05cqw);width:2.4cqw;height:2.4cqw;border-radius:50%;margin-left:-1.2cqw;background:#f3d58e;border:.35cqw solid #101c27}
  .pic .dot.from{background:#243747;border-color:#f3d58e}
  .pic .mv{position:absolute;top:calc(50% - .15cqw);height:.65cqw;background:#f3d58e}
  .pic .axis.two u:nth-of-type(1){top:calc(50% - 3.4cqw);height:3cqw}
  .pic .axis.two u:nth-of-type(2){top:calc(50% + .9cqw);height:3cqw}
  .pic .axis.two strong{top:calc(50% - 7.6cqw)}
  .pic .asks{display:grid;align-content:space-evenly;gap:1.2cqw;font-size:3cqw}
  .pic .asks div{display:flex;align-items:center;justify-content:space-between;gap:1.5cqw;white-space:nowrap}
`;

// The whole document to photograph. The labs' and Home's pictures in share-card.js use the same frame.
export const cardDocument = ({ title, corner, panel, kind = '', css = '' }) => '<!doctype html><html lang="en"><meta charset="utf-8"><title>' + title + '</title><style>' + CSS + css + '</style>'
  + '<div class="pic' + (kind && ' ' + kind) + '"><div class="top"><svg class="lg" viewBox="0 0 420 116" aria-hidden="true">' + logo + '</svg><span>' + corner + '</span></div>'
  + '<h4>' + title + '</h4><div class="dr">' + panel + '</div></div></html>';
export function lessonCard(address) {
  const { title, picture } = LESSON_HEADS[address];
  return cardDocument({ title, corner: lessonTopic(address) + ' lesson', panel: '<p>' + picture.caption + '</p>' + drawing(picture) });
}

// What the picture says, for readers who hear it: its words and the figures it opens with.
export function lessonCardAlt(address) {
  const { title, picture } = LESSON_HEADS[address];
  return lessonTopic(address) + ' lesson. ' + title + ' ' + picture.caption + (/[.?]$/.test(picture.caption) ? '' : '.');
}

// A committed picture is current while its document hashes to what it was drawn from.
export const cardHash = card => createHash('sha256').update(card).digest('hex').slice(0, 16);
export const lessonCardHash = address => cardHash(lessonCard(address));
