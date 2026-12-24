// Every lesson's own page: its topic's page with one lesson named in it. The head carries what a
// link to it shows, and the lesson's title, opening and first question stand in the document, so
// they can be read without running it. The page's script then fills in the rest.
import { readFile } from 'node:fs/promises';
import { LESSON_ADDRESSES, lessonRoute } from '../../public/lib/lesson-pages.js';
import { LESSONS } from '../../public/learning/liquidity-essentials.js';
import { lessonSetup, runLesson } from '../../public/models/lesson-experiments.js';
import { lessonPrediction } from '../../public/lib/lesson-narration.js';
import { MANAGEMENT_CHAPTER, MANAGEMENT_SUBTITLE, MANAGEMENT_LESSONS } from '../../public/learning/choosing-ranges.js';
import { APPLIED_CHAPTER, APPLIED_SUBTITLE, APPLIED_LESSONS, appliedLesson } from '../../public/learning/applied-liquidity.js';
import { createAppliedRecordLoader } from '../../public/data/applied-records.js';
import { LENDING_LESSONS } from '../../public/learning/lending-essentials.js';
import { LOOP_LESSONS } from '../../public/learning/borrowing-loops.js';
import { LST_DISCOUNT_LESSON } from '../../public/learning/lst-discount-lesson.js';
import { YIELD_LESSONS } from '../../public/learning/yield-lessons.js';
import { LESSON_HEADS } from './lesson-heads.js';
import { lessonCardAlt } from './lesson-card.js';

const SITE = 'https://teren.sh/';
const loadRecord = createAppliedRecordLoader(async url => ({ ok: true, json: async () => JSON.parse(await readFile(url, 'utf8')) }));
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Each chapter's lessons in order, and where its page shows one. The liquidity chapters share a document.
const lending = (lessons, title, subtitle) => ({ page: 'lending-learn.html', tab: 'Lending', lessons, prefix: 'lend-', question: 'question',
  words: { 'lending-page-title': title, 'lending-page-subtitle': subtitle } });
const later = (article, prefix, lessons, title, subtitle) => ({ page: 'learn.html', tab: 'Liquidity', lessons, prefix, question: 'prediction-question',
  words: { 'learn-page-title': title, 'learn-page-subtitle': subtitle }, article });
const CHAPTERS = {
  'learn.html#lesson=': { page: 'learn.html', tab: 'Liquidity', lessons: LESSONS, prefix: 'learn-', title: 'lesson-title', number: 'lesson-number', question: 'prediction-question',
    ask: lesson => lessonPrediction(lesson, lessonSetup(lesson.id, 0), () => runLesson(lesson.id, lessonSetup(lesson.id, 0), 0).result).question },
  'learn.html#manage=': later('learn-management', 'manage-', MANAGEMENT_LESSONS, MANAGEMENT_CHAPTER, MANAGEMENT_SUBTITLE),
  'learn.html#applied=': { ...later('learn-applied', 'applied-', APPLIED_LESSONS, APPLIED_CHAPTER, APPLIED_SUBTITLE),
    open: async entry => ({ ...entry, ...appliedLesson(entry.id, await loadRecord(entry.caseId)) }) },
  'lending.html#lesson=': lending(LENDING_LESSONS, 'Lending essentials', 'Supply, borrow, change conditions and compare responses.'),
  'lending.html#loop-lesson=': lending(LOOP_LESSONS, 'Borrowing loops', 'Build a loop, change conditions, then explore unwinding.'),
  'lending.html#lst-lesson=': lending([LST_DISCOUNT_LESSON], 'wstETH discounts', 'Follow a wstETH market discount through a WETH loan.'),
  'yield-learn.html#lesson=': { page: 'yield-learn.html', tab: 'Yield trading', lessons: YIELD_LESSONS, prefix: 'yl-', question: 'prediction-question' },
};

// One replacement each, or the template no longer matches what is written here.
function once(source, pattern, replacement, what) {
  const count = [...source.matchAll(new RegExp(pattern.source, pattern.flags.replace('g', '') + 'g'))].length;
  if (count !== 1) throw new Error('A lesson page needs one ' + what + ', not ' + count + '.');
  return source.replace(pattern, replacement);
}
const fill = (source, id, text) => once(source, new RegExp('(<(\\w+)\\b[^>]*\\bid="' + id + '"[^>]*>)[^<]*(</\\2>)'), (_, open, tag, close) => open + escape(text) + close, 'plain element #' + id);
const show = (source, id) => once(source, new RegExp('(<\\w+\\b[^>]*\\bid="' + id + '"[^>]*?) hidden(>)'), '$1$2', 'hidden element #' + id);
const hide = (source, id) => once(source, new RegExp('(<\\w+\\b[^>]*\\bid="' + id + '"[^>]*)>'), '$1 hidden>', 'element #' + id);
const meta = (source, name, content) => once(source, new RegExp('(<meta (?:name|property)="' + name + '" content=")[^"]*(">)'), (_, open, close) => open + escape(content) + close, 'meta ' + name);

function withHead(source, address, lesson, tab) {
  const { title, description } = LESSON_HEADS[address], url = SITE + address, picture = SITE + 'assets/lessons/' + address + '.png', alt = lessonCardAlt(address);
  source = once(source, /<title>[^<]*<\/title>/, () => '<title>' + escape(lesson.short + ' · ' + tab + ' lessons · Teren') + '</title>', 'title');
  source = once(source, /(<link rel="canonical" href=")[^"]*(">)/, (_, open, close) => open + url + close, 'canonical link');
  for (const [name, content] of [['description', description], ['og:title', title], ['og:description', description], ['og:url', url], ['og:image', picture], ['og:image:alt', alt],
    ['twitter:title', title], ['twitter:description', description], ['twitter:image', picture], ['twitter:image:alt', alt]]) source = meta(source, name, content);
  return source;
}

export async function lessonPage(address, template) {
  const route = lessonRoute(address), prefix = Object.keys(CHAPTERS).find(name => route?.startsWith(name)), chapter = CHAPTERS[prefix];
  if (!chapter) throw new Error('No lesson has the address ' + address);
  const index = chapter.lessons.findIndex(entry => entry.id === route.slice(prefix.length));
  const entry = chapter.lessons[index], lesson = chapter.open ? await chapter.open(entry) : entry;
  let source = withHead(template, address, entry, chapter.tab);
  source = once(source, /<body\b/, '<body data-lesson="' + address + '"', 'body');
  for (const [id, text] of Object.entries(chapter.words ?? {})) source = fill(source, id, text);
  if (chapter.article) {
    source = show(hide(source, 'learn-essential'), chapter.article);
    if (chapter.article === 'learn-applied') source = show(source, 'applied-activity');
  }
  const question = chapter.ask ? chapter.ask(lesson) : lesson.prediction?.question ?? lesson.question;
  for (const [id, text] of [[chapter.title ?? 'title', lesson.title], ['intro', lesson.intro], [chapter.question, question],
    [chapter.number ?? 'number', 'LESSON ' + (index + 1) + ' OF ' + chapter.lessons.length]]) source = fill(source, chapter.prefix + id, text);
  return source;
}

export const lessonTemplate = address => CHAPTERS[Object.keys(CHAPTERS).find(name => lessonRoute(address)?.startsWith(name))].page;

// Every page by file name, from the site's three lesson documents.
export async function lessonPages(sourceRoot) {
  const templates = new Map();
  for (const address of LESSON_ADDRESSES) {
    const page = lessonTemplate(address);
    if (!templates.has(page)) templates.set(page, await readFile(new URL(page, sourceRoot), 'utf8'));
  }
  return new Map(await Promise.all(LESSON_ADDRESSES.map(async address => [address + '.html', await lessonPage(address, templates.get(lessonTemplate(address)))])));
}
