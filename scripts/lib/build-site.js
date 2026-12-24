import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, relative, posix } from 'node:path';

const moduleImports = /((?:import|export)\s+[^;]*?\sfrom\s*['"])([^'"]+)(['"])/g;
const dynamicImports = /(\bimport\s*\(\s*['"])([^'"]+)(['"]\s*\))/g;
const cssImports = /(@import\s+url\(["'])([^"']+)(["']\)\s*;)/g;
const digest = text => createHash('sha256').update(text).digest('hex').slice(0, 16);

async function filesIn(root, prefix = '') {
  const entries = await readdir(resolve(root, prefix), { withFileTypes: true });
  const groups = await Promise.all(entries.map(entry => {
    const name = posix.join(prefix, entry.name);
    if (entry.isSymbolicLink()) throw new Error('Build sources must not contain symlinks: ' + name);
    return entry.isDirectory() ? filesIn(root, name) : [name];
  }));
  return groups.flat().sort();
}

async function replaceAsync(source, pattern, transform) {
  const matches = [...source.matchAll(pattern)];
  const replacements = await Promise.all(matches.map(transform));
  for (let index = matches.length - 1; index >= 0; index--) {
    const match = matches[index];
    source = source.slice(0, match.index) + replacements[index] + source.slice(match.index + match[0].length);
  }
  return source;
}

// extraPages: documents written at build time, by file name. They are built like the ones in the source.
export async function buildSite({ sourceRoot, outputRoot, version, extraPages = new Map() }) {
  sourceRoot = resolve(sourceRoot);
  outputRoot = resolve(outputRoot);
  for (const [parent, child] of [[sourceRoot, outputRoot], [outputRoot, sourceRoot]]) {
    const path = relative(parent, child);
    if (!path || (!path.startsWith('..') && !path.startsWith('/'))) throw new Error('Source and output directories must be separate.');
  }
  const files = await filesIn(sourceRoot);
  const known = new Set(files);
  const assets = new Map();
  const dependencies = new Map();
  const targetFor = (owner, specifier) => {
    const plain = specifier.split(/[?#]/)[0];
    const target = plain.startsWith('/') ? plain.slice(1) : posix.normalize(posix.join(posix.dirname(owner), plain));
    if (target.startsWith('../') || !known.has(target)) throw new Error('Missing local asset: ' + owner + ' → ' + specifier);
    return target;
  };
  const relativeAsset = (owner, target, absolute = false) => {
    if (absolute) return '/' + target;
    const path = posix.relative(posix.dirname(owner), target);
    return path.startsWith('.') ? path : './' + path;
  };
  function rebaseCSS(source, from, to) {
    return source.replace(/url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)/g, (match, double, single, plain) => {
      const specifier = double ?? single ?? plain;
      if (/^(?:[a-z]+:|\/|#)/i.test(specifier)) return match;
      const target = targetFor(from, specifier);
      const suffix = specifier.slice(specifier.split(/[?#]/)[0].length);
      return 'url("' + relativeAsset(to, target) + suffix + '")';
    });
  }
  async function asset(name, ancestry = []) {
    if (ancestry.includes(name)) throw new Error('Circular build dependency: ' + [...ancestry, name].join(' → '));
    if (assets.has(name)) return assets.get(name);
    const operation = (async () => {
      let source = await readFile(resolve(sourceRoot, name), 'utf8');
      const imports = [];
      const javascript = name.endsWith('.js');
      if (javascript && /\bimport\s*\(/.test(source.replace(dynamicImports, ''))) {
        throw new Error('Dynamic imports must use a literal local path: ' + name);
      }
      for (const pattern of javascript ? [moduleImports, dynamicImports] : [cssImports]) {
        source = await replaceAsync(source, pattern, async match => {
          const target = targetFor(name, match[2]);
          imports.push(target);
          const built = await asset(target, [...ancestry, name]);
          if (name.endsWith('.css')) {
            if (!target.endsWith('.css')) throw new Error('CSS imports must reference CSS: ' + name);
            return '/* ' + target + ' */\n' + rebaseCSS(built.source, target, name);
          }
          return match[1] + relativeAsset(name, built.name, match[2].startsWith('/')) + match[3];
        });
      }
      // Fail safely if an unsupported import form would leave a network chain
      // or silently change media/layer semantics. Sources use plain local imports.
      if (name.endsWith('.css') && /@import\b/.test(source.replace(/\/\*[\s\S]*?\*\//g, ''))) {
        throw new Error('Unsupported CSS import: ' + name);
      }
      dependencies.set(name, imports);
      const extension = posix.extname(name);
      const outputName = name.slice(0, -extension.length) + '.' + digest(source) + extension;
      return { name: outputName, source };
    })();
    assets.set(name, operation);
    return operation;
  }
  // Resolve the graph and every page before clearing output. Bad input must not erase an existing build.
  for (const name of files.filter(name => /\.(js|css)$/.test(name))) await asset(name);
  const pages = new Map();
  const published = new Set();
  const reached = new Set();
  function reach(name) {
    if (reached.has(name)) return;
    reached.add(name);
    for (const child of dependencies.get(name) || []) reach(child);
  }
  const documents = new Map();
  for (const name of files.filter(name => name.endsWith('.html'))) documents.set(name, await readFile(resolve(sourceRoot, name), 'utf8'));
  for (const [name, source] of extraPages) {
    if (known.has(name)) throw new Error('Two documents share the name ' + name);
    documents.set(name, source);
  }
  for (const [name, document] of documents) {
    let source = document;
    const entries = [];
    source = await replaceAsync(source, /<(?:script|link)\b[^>]*>/g, async match => {
      const tag = match[0];
      const path = tag.match(/(?:src|href)="([^"]+)"/)?.[1];
      if (!path || /^(?:[a-z]+:|#)/i.test(path) || !/\.(?:js|css)(?:\?|$)/.test(path)) return tag;
      const target = targetFor(name, path);
      const built = await assets.get(target);
      if (!built) throw new Error('Asset was not compiled: ' + target);
      if (tag.startsWith('<script') && tag.includes('type="module"')) entries.push(target);
      published.add(target); reach(target);
      return tag.replace(path, relativeAsset(name, built.name, path.startsWith('/')));
    });
    const preload = new Set();
    function visit(name) {
      for (const child of dependencies.get(name) || []) {
        if (preload.has(child)) continue;
        preload.add(child); visit(child);
      }
    }
    entries.forEach(visit);
    const hints = await Promise.all([...preload].sort().map(async item => {
      const built = await assets.get(item);
      return '    <link rel="modulepreload" href="' + relativeAsset(name, built.name) + '">';
    }));
    pages.set(name, source.replace('</head>', hints.join('\n') + '\n  </head>'));
  }
  // A script or stylesheet that no page reaches is not part of the site.
  const unreached = [...assets.keys()].filter(name => !reached.has(name));
  if (unreached.length) throw new Error('No page reaches: ' + unreached.join(', '));
  // Every script a page reaches is published under its hashed name. A stylesheet is
  // published where a page links it; one that is only imported lives inside its bundle.
  for (const name of reached) if (name.endsWith('.js')) published.add(name);
  await rm(outputRoot, { recursive: true, force: true });
  await cp(sourceRoot, outputRoot, { recursive: true, filter: source => !/\.(?:js|css)$/.test(source) });
  for (const name of published) {
    const result = await assets.get(name);
    await mkdir(resolve(outputRoot, posix.dirname(result.name)), { recursive: true });
    await writeFile(resolve(outputRoot, result.name), result.source);
  }
  for (const [name, source] of pages) await writeFile(resolve(outputRoot, name), source);
  const mapping = Object.fromEntries(await Promise.all([...published].sort().map(async source => [source, (await assets.get(source)).name])));
  const manifest = { version, assets: mapping };
  await writeFile(resolve(outputRoot, 'build-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}
