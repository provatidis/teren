// Maintainer tool: draws each lesson's preview picture with Chromium and commits it as a PNG.
// Run it after a lesson's question, or a figure in its picture, changes:
//   CHROMIUM_BIN=/path/to/chrome node scripts/render-lesson-cards.js
// A picture is drawn only when its document changed. test/lesson-pages.test.js notices one that is out of date.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LESSON_ADDRESSES } from '../public/lib/lesson-pages.js';
import { lessonCard, lessonCardHash } from './lib/lesson-card.js';

const pictures = new URL('../public/assets/lessons/', import.meta.url), record = new URL('./lesson-cards.json', import.meta.url);
const drawn = JSON.parse(await readFile(record, 'utf8').catch(() => '{}'));
const due = LESSON_ADDRESSES.filter(address => drawn[address] !== lessonCardHash(address));
await mkdir(pictures, { recursive: true });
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
  for (const address of due) {
    await call('Page.setDocumentContent', { frameId: frameTree.frame.id, html: lessonCard(address) });
    // The question takes two lines at most, and nothing leaves its panel or covers other words.
    const { result } = await call('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: `document.fonts.ready.then(() => {
      const problems = [], text = node => { const range = document.createRange(); range.selectNodeContents(node); return range.getBoundingClientRect(); };
      const title = document.querySelector('h4'), panel = document.querySelector('.dr').getBoundingClientRect();
      if (Math.round(text(title).height / parseFloat(getComputedStyle(title).lineHeight)) > 2) problems.push('the question takes three lines');
      for (const node of document.querySelectorAll('.dr *')) {
        const box = node.getBoundingClientRect();
        if (box.width && (box.left < panel.left - 1 || box.right > panel.right + 1 || box.top < panel.top - 1 || box.bottom > panel.bottom + 1)) problems.push('outside its panel: ' + node.textContent);
      }
      const words = [...document.querySelectorAll('.dr span, .dr strong, .dr small, .dr > p')].map(node => [node.textContent, text(node)]);
      words.forEach(([name, a], index) => { for (const [other, b] of words.slice(index + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 3 && b.top < a.bottom - 3) problems.push(name + ' covers ' + other); });
      return problems;
    })` });
    assert.deepEqual(result.value, [], address);
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(address + '.png', pictures), Buffer.from(data, 'base64'));
    drawn[address] = lessonCardHash(address);
  }
  socket.close();
} finally {
  chrome.kill();
  await new Promise(resolve => chrome.exitCode === null && chrome.signalCode === null ? chrome.once('exit', resolve) : resolve());
  await rm(profile, { recursive: true, force: true });
}
await writeFile(record, JSON.stringify(Object.fromEntries(LESSON_ADDRESSES.map(address => [address, drawn[address]])), null, 2) + '\n');
console.log(due.length ? 'Drew ' + due.length + ' lesson pictures.' : 'Every lesson picture is up to date.');
