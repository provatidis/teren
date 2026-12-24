import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { basename, dirname, resolve, sep, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), process.env.SITE_DIR || 'public');
const types = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.xml': 'application/xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.zip': 'application/zip', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain',
};
const headers = {
  // Every file is asked for again, but Back may show a page from memory, as on the published site.
  'Cache-Control': 'no-cache',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://ethereum-rpc.publicnode.com https://eth.drpc.org; object-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
// As on the published site, a page also answers without its .html. The lessons' pages are written
// by the build, so when the source itself is served they are written here from the same templates.
async function readPage(file, error) {
  if (error.code !== 'ENOENT' || dirname(file) !== root || !['', '.html'].includes(extname(file))) throw error;
  const name = basename(file, '.html');
  try { return await readFile(resolve(root, name + '.html')); }
  catch (missing) {
    const { lessonRoute } = await import('./public/lib/lesson-pages.js');
    if (missing.code !== 'ENOENT' || !lessonRoute(name) || await stat(resolve(root, 'build-manifest.json')).catch(() => null)) throw missing;
    const { lessonPage, lessonTemplate } = await import('./scripts/lib/lesson-pages.js');
    return lessonPage(name, await readFile(resolve(root, lessonTemplate(name)), 'utf8'));
  }
}
const server = http.createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { ...headers, Allow: 'GET, HEAD' }).end('Method not allowed');
    return;
  }
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const publicPath = pathname;
    const file = resolve(root, publicPath === '/' ? 'index.html' : '.' + publicPath);
    if (!file.startsWith(root + sep)) {
      response.writeHead(403, headers).end('Forbidden');
      return;
    }
    const body = await readFile(file).catch(error => readPage(file, error));
    const type = types[extname(file)] || (extname(file) ? 'application/octet-stream' : 'text/html');
    const charset = type.startsWith('text/') || ['image/svg+xml', 'application/xml', 'application/json', 'application/manifest+json'].includes(type) ? '; charset=utf-8' : '';
    response.writeHead(200, { ...headers, 'Content-Type': type + charset });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    const status = ['ENOENT', 'EISDIR', 'ENOTDIR'].includes(error.code) ? 404 : error instanceof URIError ? 400 : 500;
    const page = status === 404 ? await readFile(resolve(root, '404.html')).catch(() => null) : null;
    response.writeHead(status, { ...headers, 'Content-Type': page ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8' });
    response.end(request.method === 'HEAD' ? undefined : page || (status === 404 ? 'Not found' : 'Request failed'));
  }
});
server.listen(Number(process.env.PORT || 3000), process.env.HOST || '127.0.0.1', () => {
  console.log('Teren listening on port ' + server.address().port);
});
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close());
