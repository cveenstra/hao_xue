// A small web server for this folder, at the same address path as the live site. For a look
// at the app on this machine, and for the other tools.
//   node kit/tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { loadConfig } from './files.mjs';

const KINDS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
/** Serves `root` under `base`. For tests, `change(path, content)` may answer with other content, and `headers` are added. Gives { url, close, asked }. */
export const serve = ({ root, base }, { port = 0, change = (_, content) => content, headers = {} } = {}) => new Promise((done) => {
  const asked = [];
  // No connection is closed for being idle: Safari's engine may be asking over it at that very moment, and says "The network connection was lost".
  const server = createServer({ keepAliveTimeout: 0 }, async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x'), path = normalize(decodeURIComponent(pathname)).replace(/\/$/, '/index.html');
    asked.push(pathname);
    if (!path.startsWith(base) || path.includes('..')) { res.writeHead(404).end(); return; }
    const file = path.slice(base.length), content = await readFile(join(root, file)).catch(() => null), body = change(file, content);
    if (body === null) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': KINDS[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache', ...headers }).end(body);
  });
  server.listen(port, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}${base}`, asked, close: () => new Promise((closed) => { server.closeAllConnections(); server.close(closed); }) }));
});
/** Chromium, or the one that BROWSER names: webkit, which is what iPhones have, or firefox. */
export const ENGINE = process.env.BROWSER ?? 'chromium';
/** A browser without a window. */
export const launch = async () => (await import('playwright-core'))[ENGINE].launch();
/** What makes a window a phone. Firefox cannot play one: there it is a small window with touch. */
export const AS_PHONE = { hasTouch: true, ...(ENGINE === 'firefox' ? {} : { isMobile: true }) };
if (import.meta.main) { const config = await loadConfig(), { url } = await serve(config, { port: Number(process.argv[2] ?? 8080) }); console.log(`${url}  (stop with Ctrl+C)`); }
