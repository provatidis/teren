// Maintainer tool: draws the pictures that links to the lessons, Home, the labs, the sDAI month, One fall and The extra $10 show, with Chromium,
// and commits them as PNGs. Run it after the words or a figure in a picture change:
//   CHROMIUM_BIN=/path/to/chrome node scripts/render-lesson-cards.js
// A picture is drawn only when its document changed. test/lesson-pages.test.js and test/share-card.test.js notice one that is out of date.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LESSON_ADDRESSES } from '../public/lib/lesson-pages.js';
import { cardHash, lessonCard } from './lib/lesson-card.js';
import { SHARE_CARDS } from './lib/share-card.js';

const assets = new URL('../public/assets/', import.meta.url), record = new URL('./lesson-cards.json', import.meta.url);
const drawn = JSON.parse(await readFile(record, 'utf8').catch(() => '{}'));
const cards = [...LESSON_ADDRESSES.map(address => ({ name: address, file: 'lessons/' + address + '.png', document: lessonCard(address) })),
  ...Object.entries(SHARE_CARDS).map(([name, card]) => ({ name, ...card }))];
const due = cards.filter(card => drawn[card.name] !== cardHash(card.document));
for (const folder of ['lessons', 'labs']) await mkdir(new URL(folder, assets), { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'teren-cards-'));
const chrome = spawn(process.env.CHROMIUM_BIN || 'chromium', ['--headless', '--remote-debugging-port=0', '--hide-scrollbars', '--user-data-dir=' + profile, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
try {
  const endpoint = await new Promise((resolve, reject) => {
    let output = '';
    chrome.stderr.on('data', chunk => { output += chunk; const match = output.match(/DevTools listening on ws:\/\/([^/\s]+)/); if (match) resolve(match[1]); });
    chrome.once('error', reject); chrome.once('exit', code => reject(new Error('Chromium exited ' + code + '\n' + output)));
  });
  const page = await (await fetch('http://' + endpoint + '/json/new?about:blank', { method: 'PUT' })).json();
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  let sequence = 0;
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence, timer = setTimeout(() => reject(new Error('Chromium did not answer ' + method)), 15000);
    const listen = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id !== id) return;
      clearTimeout(timer); socket.removeEventListener('message', listen);
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
    };
    socket.addEventListener('message', listen);
    socket.send(JSON.stringify({ id, method, params }));
  });
  await call('Page.enable'); await call('Page.bringToFront');
  await call('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  const { frameTree } = await call('Page.getFrameTree');
  for (const { name, file, document: html } of due) {
    await call('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
    // The title takes two lines at most, nothing leaves its panel or covers other words, and no line runs through a label.
    const { result } = await call('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: `document.fonts.ready.then(() => {
      const problems = [], text = node => { const range = document.createRange(); range.selectNodeContents(node); return range.getBoundingClientRect(); };
      const title = document.querySelector('h4'), panel = document.querySelector('.dr').getBoundingClientRect();
      if (Math.round(text(title).height / parseFloat(getComputedStyle(title).lineHeight)) > 2) problems.push('the title takes three lines');
      for (const node of document.querySelectorAll('.dr *')) {
        const box = node.getBoundingClientRect();
        if (box.width && (box.left < panel.left - 1 || box.right > panel.right + 1 || box.top < panel.top - 1 || box.bottom > panel.bottom + 1)) problems.push('outside its panel: ' + node.textContent);
      }
      const words = [...document.querySelectorAll('.dr span, .dr strong, .dr small, .dr p, .days i')].map(node => [node.textContent, text(node)]);
      words.forEach(([name, a], index) => { for (const [other, b] of words.slice(index + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 3 && b.top < a.bottom - 3) problems.push(name + ' covers ' + other); });
      for (const label of document.querySelectorAll('.ch small')) for (const line of document.querySelectorAll('.ch .mint')) {
        const box = text(label), screen = line.getScreenCTM(), length = line.getTotalLength();
        if (Array.from({ length: 301 }, (_, i) => line.getPointAtLength(length * i / 300).matrixTransform(screen)).some(({ x, y }) => x > box.left && x < box.right && y > box.top + 5 && y < box.bottom - 3)) problems.push('a line runs through ' + label.textContent);
      }
      return problems;
    })` });
    assert.deepEqual(result.value, [], name);
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(file, assets), Buffer.from(data, 'base64'));
    drawn[name] = cardHash(html);
  }
  socket.close();
} finally {
  chrome.kill();
  await new Promise(resolve => chrome.exitCode === null && chrome.signalCode === null ? chrome.once('exit', resolve) : resolve());
  await rm(profile, { recursive: true, force: true });
}
await writeFile(record, JSON.stringify(Object.fromEntries(cards.map(({ name }) => [name, drawn[name]])), null, 2) + '\n');
console.log(due.length ? 'Drew ' + due.length + ' pictures.' : 'Every picture is up to date.');
