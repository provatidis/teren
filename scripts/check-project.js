import { RPC_ENDPOINTS } from '../public/data/config.js';
import assert from 'node:assert/strict';
import { readdir, readFile, access } from 'node:fs/promises';
import { resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lessonPages } from './lib/lesson-pages.js';

const root = fileURLToPath(new URL('../public/', import.meta.url));
function assetPath(specifier) {
  const [path, query] = specifier.split('?');
  assert.ok(!query, 'Use canonical source imports; npm run build hashes the entire dependency graph.');
  return path;
}
async function filesIn(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const groups = await Promise.all(entries.map(entry => entry.isDirectory() ? filesIn(resolve(directory, entry.name)) : [resolve(directory, entry.name)]));
  return groups.flat();
}
const files = await filesIn(root);
const dependencies = new Map();
for (const file of files.filter(file => file.endsWith('.js'))) {
  const source = await readFile(file, 'utf8');
  dependencies.set(file, []);
  const path = relative(root, file).replaceAll('\\', '/');
  const layer = path.split('/')[0];
  const imports = [
    ...source.matchAll(/(?:import|export)\s+[^;]*?\sfrom\s*['"]([^'"]+)['"]/g),
    ...source.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g),
  ].map(match => match[1]);
  for (const specifier of imports) {
    assert.ok(specifier.startsWith('.') && assetPath(specifier).endsWith('.js'), path + ': use local explicit module paths.');
    const target = resolve(dirname(file), assetPath(specifier));
    assert.ok(relative(root, target) && !relative(root, target).startsWith('..'), path + ': imports must stay inside public/.');
    await access(target);
    dependencies.get(file).push(target);
    const targetLayer = relative(root, target).replaceAll('\\', '/').split('/')[0];
    if (layer === 'models') assert.equal(targetLayer, 'models', path + ': calculation models may only depend on models.');
    if (['data', 'lib', 'learning'].includes(layer)) assert.ok(['data', 'models', 'lib'].includes(targetLayer), path + ': domain and utility modules must not depend on UI.');
    if (layer === 'ui') assert.notEqual(targetLayer, 'ui', path + ': compose UI controllers through main.js and injected interfaces.');
  }
  if (['models', 'data', 'learning'].includes(layer)) assert.doesNotMatch(source, /\b(?:document|window)\s*\./, path + ': keep DOM code in UI.');
  if (layer === 'models') assert.doesNotMatch(source, /\bfetch\s*\(/, path + ': calculation models must not read the network.');
}
const visited = new Set(), active = new Set();
function visit(file, path = []) {
  assert.ok(!active.has(file), 'Circular module dependency: ' + [...path, file].map(value => relative(root, value)).join(' → '));
  if (visited.has(file)) return;
  active.add(file);
  for (const target of dependencies.get(file) || []) visit(target, [...path, file]);
  active.delete(file); visited.add(file);
}
for (const file of dependencies.keys()) visit(file);
for (const file of files.filter(file => file.endsWith('.css'))) {
  const source = await readFile(file, 'utf8');
  for (const match of source.matchAll(/@import\s+url\(["']([^"']+)["']\)/g)) await access(resolve(dirname(file), assetPath(match[1])));
}
const html = await readFile(resolve(root, 'index.html'), 'utf8');
const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
assert.ok(canonical, 'Publish the preferred homepage URL.');
const site = new URL(canonical);
assert.equal(site.protocol, 'https:');
assert.ok(site.pathname.endsWith('/'));
async function checkAsset(source) {
  const url = new URL(source, site);
  if (url.origin !== site.origin) return;
  assert.ok(url.pathname.startsWith(site.pathname), 'Asset must stay in the published project path: ' + source);
  const path = resolve(root, decodeURIComponent(url.pathname.slice(site.pathname.length)));
  assert.ok(!relative(root, path).startsWith('..'));
  await access(path);
}
const documents = new Map();
for (const document of ['index.html', 'liquidity.html', 'learn.html', 'one-fall.html', 'extra-10.html', 'about.html', 'methods.html', 'lending.html', 'lending-learn.html', 'yield.html', 'yield-learn.html', 'yield-inspect.html', '404.html']) {
  documents.set(document, await readFile(resolve(root, document), 'utf8'));
}
// The lessons' pages are written by the build. They answer without .html, and that is their address. So do the pages with one question each.
const lessons = await lessonPages(new URL('../public/', import.meta.url));
for (const [document, markup] of lessons) documents.set(document, markup);
const short = document => lessons.has(document) || ['one-fall.html', 'extra-10.html'].includes(document);
const address = document => new URL(document === 'index.html' ? './' : short(document) ? document.replace('.html', '') : document, site).href;
for (const [document, markup] of documents) {
  assert.match(markup, /<title>[^<]*Teren[^<]*<\/title>/, document + ': use the current public name.');
  assert.doesNotMatch(markup, /Passiko|ehipassiko|passiko-logo|download="passiko-/i, document + ': remove the former visible identity.');
  if (document !== '404.html') {
    const pageURL = address(document);
    assert.ok(markup.includes('<link rel="canonical" href="' + pageURL + '"'), document + ': canonical URLs must use the same site.');
    assert.ok(markup.includes('<meta property="og:url" content="' + pageURL + '"'), document + ': sharing URLs must match the canonical page.');
  }
  const policy = markup.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
  assert.ok(policy, document + ': provide the production CSP in HTML.');
  assert.ok(markup.indexOf('http-equiv="Content-Security-Policy"') < markup.indexOf('<link'), 'CSP must precede resource loading.');
  assert.ok(policy.includes("script-src 'self'") && policy.includes("object-src 'none'"));
  assert.ok(!policy.includes('unsafe-inline') && !policy.includes('unsafe-eval'));
  for (const endpoint of RPC_ENDPOINTS) assert.ok(policy.includes(new URL(endpoint).origin), 'CSP must allow the configured RPC providers.');
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, document + ': HTML IDs must be unique.');
  for (const tag of markup.matchAll(/<(?:link|script|img)\b[^>]*>/g)) {
    const source = tag[0].match(/(?:href|src)="([^"]+)"/)?.[1];
    if (source && !tag[0].includes('rel="canonical"')) {
      await checkAsset(source);
      if (tag[0].startsWith('<script') || tag[0].includes('rel="stylesheet"')) {
        assert.equal(new URL(source, site).search, '', document + ': keep source assets canonical; build generates content hashes.');
      }
    }
  }
}
const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"[^>]*><\/script>/g)].map(match => match[1]);
assert.deepEqual(scripts.map(assetPath), ['home-entry.js'], 'Home has a lightweight guarded entry point.');
const liquidity = await readFile(resolve(root, 'liquidity.html'), 'utf8');
assert.match(liquidity, /<script type="module" src="liquidity-entry.js">/);
const metadata = Object.fromEntries([...html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/g)].map(match => [match[1], match[2]]));
for (const field of ['description','og:title','og:description','og:image:alt','twitter:title','twitter:description','twitter:image:alt']) assert.ok(metadata[field]?.trim(), 'Missing identity metadata: ' + field);
assert.equal(metadata['og:url'],canonical);
assert.equal(metadata['og:type'],'website');
assert.equal(metadata['twitter:card'],'summary_large_image');
assert.equal(metadata['twitter:image'],metadata['og:image']);
await checkAsset(metadata['og:image']);
const social = await readFile(resolve(root, new URL(metadata['og:image']).pathname.slice(site.pathname.length)));
function pngSize(bytes) {
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a','Use an actual PNG file.');
  return [bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
}
assert.deepEqual(pngSize(social),[Number(metadata['og:image:width']),Number(metadata['og:image:height'])]);
assert.deepEqual(pngSize(await readFile(resolve(root,'assets/apple-touch-icon.png'))),[180,180]);
const manifest = JSON.parse(await readFile(resolve(root,'site.webmanifest'),'utf8'));
assert.equal(manifest.short_name, 'Teren');
assert.equal(metadata['application-name'], manifest.short_name);
assert.equal(metadata['og:site_name'], manifest.short_name);
assert.equal(new URL(manifest.id,site).href,canonical);
assert.equal(new URL(manifest.start_url,site).href,canonical);
assert.equal(new URL(manifest.scope,site).href,canonical);
for (const icon of manifest.icons) {
  await checkAsset(icon.src);
  assert.deepEqual(pngSize(await readFile(resolve(root,icon.src))),icon.sizes.split('x').map(Number));
  assert.ok(icon.purpose.split(' ').includes('maskable'));
}
const ico = await readFile(resolve(root,'favicon.ico'));
assert.equal(ico.readUInt16LE(0),0);
assert.equal(ico.readUInt16LE(2),1);
assert.equal(ico.readUInt16LE(4),3);
for(let i=0;i<3;i++){
  const offset=6+i*16;
  assert.equal(ico[offset],[16,32,48][i]);
  assert.equal(ico[offset+1],ico[offset]);
  assert.ok(ico.readUInt32LE(offset+12)+ico.readUInt32LE(offset+8)<=ico.length);
}
assert.match(html,/<a class="skip-link" href="#main-content">/);
assert.match(html,/<main id="main-content" tabindex="-1">/);
assert.match(html,/<noscript>/);
const learn = await readFile(resolve(root, 'learn.html'), 'utf8');
assert.match(learn, /<script type=\"module\" src=\"learn-entry.js\">/);
assert.match(learn, /id=\"learn-lesson-list\"/);
assert.match(learn, /href=\"learn.html\" aria-current=\"page\"/);
// A link to a page or a lesson of this site leads somewhere, and lessons are linked at their own addresses.
for (const [document, markup] of documents) for (const [, href] of markup.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
  const url = new URL(href, site);
  if (url.origin !== site.origin || !/^https?:$/.test(url.protocol)) continue;
  const name = url.pathname.slice(site.pathname.length);
  if (/\.(?!html$)\w+$/.test(name)) await access(resolve(root, name));
  else assert.ok(name === '' || documents.has(name) || documents.has(name + '.html'), document + ': no page at ' + href);
  assert.doesNotMatch(href, /#(?:learn$|(?:lesson|loop-lesson|lst-lesson|manage|applied)=)/, document + ': link the lesson at its own address.');
}
// The sitemap lists what a search can show: the labs, the information pages and each lesson, not the pages that only lead to a lesson.
const sitemap = [...(await readFile(resolve(root, 'sitemap.xml'), 'utf8')).matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
const listed = [...documents.keys()].filter(name => !['404.html', 'learn.html', 'lending-learn.html', 'yield-learn.html'].includes(name));
assert.deepEqual([...sitemap].sort(), listed.map(address).sort());
for (const [document, markup] of documents) {
  if (document === '404.html') continue;
  const picture = new URL(markup.match(/<meta property="og:image" content="([^"]+)"/)[1]);
  assert.equal(picture.origin, site.origin, document);
  assert.deepEqual(pngSize(await readFile(resolve(root, picture.pathname.slice(site.pathname.length)))), [1200, 630], document + ': a preview picture is 1200 by 630.');
}
console.log('PASS: module boundaries, assets, metadata, icon dimensions, manifest scope and accessible entry points');
