import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildSite } from './lib/build-site.js';
import { lessonPages } from './lib/lesson-pages.js';

const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const sourceURL = new URL('../public/', import.meta.url);
const lessons = await lessonPages(sourceURL);
const result = await buildSite({
  sourceRoot: fileURLToPath(sourceURL),
  outputRoot: fileURLToPath(new URL('../dist/', import.meta.url)),
  version,
  extraPages: lessons,
});
console.log('Built Teren ' + version + ': ' + Object.keys(result.assets).length + ' content-hashed assets, ' + lessons.size + ' lesson pages and transitive module preloads.');
