// What is put online, the offline copy and the icons, as far as they can be tested without
// a browser. For whichever app the kit is in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { runInNewContext } from 'node:vm';
import { serve } from '../tools/serve.mjs';
import config from '../../app.config.mjs';
import { siteFiles } from '../tools/files.mjs';
import { artifactOf } from '../tools/make-artifact.mjs';
import { RECORD, recordOf, sizeOf } from '../tools/make-icons.mjs';
import { worker, workerFor } from '../tools/make-worker.mjs';
import { faultsOf, kitFiles, listOf, written } from '../tools/manifest.mjs';

const read = (path) => readFileSync(join(config.root, path)), files = siteFiles(config), paths = files.map(([p]) => p);
/** What a file asks for by name: [the file, what it wants]. Data files are named in the code without their ending. */
const asksOf = (list) => list.flatMap(([p, body]) => {
  const say = String(body), from = (re) => [...say.matchAll(re)].map((m) => m[1]), to = (list) => list.map((x) => [p, posix.normalize(posix.join(posix.dirname(p), x))]);
  if (p.endsWith('.js')) return to([...from(/^(?:import|export) [^;]*?from '(\.[^']+)';/gm), ...from(/new URL\('([^'`]+)', import\.meta\.url\)/g)]);
  if (p.endsWith('.html')) return to(from(/(?:href|src)="(?!https?:|#|data:)([^"]+)"/g));
  if (p.endsWith('.css')) return to(from(/url\(['"]?(?!data:|https?:)([^'")]+)['"]?\)/g));
  if (p.endsWith('.webmanifest')) return to(JSON.parse(say).icons.map((i) => i.src));
  return [];
}), asks = asksOf(files);

test('every file that a file asks for is in the site', () => {
  assert.ok(asks.length > 25);
  assert.deepEqual(asks.filter(([, wanted]) => !paths.includes(wanted)).map((x) => x.join(' asks for ')), []);
});
test('nothing is in the site that nothing asks for', () => {
  const code = files.filter(([p]) => p.endsWith('.js')).map(([, body]) => String(body)).join('\n'), wanted = new Set(['index.html', ...asks.map(([, w]) => w)]);
  const named = (p) => p.startsWith('data/') && code.includes(`'${posix.basename(p, '.json')}'`);
  assert.deepEqual(paths.filter((p) => !wanted.has(p) && !named(p)), []);
});
test('nothing is loaded from another site', () => {
  const calls = /(?:src|href)="https?:|url\(['"]?(?:https?:)?\/\/|@import ['"]?https?:|from ['"]https?:|import\(['"]?https?:|fetch\(['"`]https?:/;
  for (const [p, body] of files) if (/\.(html|css|js|webmanifest|svg)$/.test(p)) assert.doesNotMatch(String(body), calls, p);
});
test('sw.js is up to date (if not: npm run worker)', () => { assert.ok(String(read('sw.js')) === worker(config).source, 'npm run worker'); });

// ---------- To be installed ----------
test('it can be installed: name, start, colors and icons of the right size', () => {
  const m = JSON.parse(read('manifest.webmanifest')), app = config.load();
  assert.deepEqual([m.name, m.start_url, m.scope, m.display, m.theme_color, m.background_color], [app.name, './', './', 'standalone', app.ground.day, app.ground.day]);
  for (const need of ['192x192', '512x512']) assert.ok(m.icons.some((i) => i.sizes === need && i.type === 'image/png'), need);
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'), 'one that a phone may cut round');
  for (const i of m.icons.filter((x) => x.type === 'image/png')) assert.deepEqual(sizeOf(read(i.src)), i.sizes.split('x').map(Number), i.src);
  const page = String(read('index.html')), touch = page.match(/rel="apple-touch-icon" href="([^"]+)"/)?.[1];
  assert.deepEqual(sizeOf(read(touch)), [180, 180]);
  assert.equal(page.match(/<meta name="theme-color" content="([^"]+)"/)[1], app.ground.day);
});
test('the PNG icons are made from the drawings of today (if not: npm run icons)', () => {
  assert.deepEqual(JSON.parse(read(RECORD)), recordOf(config));
  for (const { to, size } of config.icons) assert.deepEqual(sizeOf(read(to)), [size, size], to);
});

// ---------- The copies of the kit, and the copy for claude.ai ----------
test('the kit is as its list says (after a change to the kit itself: npm run manifest)', () => { assert.deepEqual(faultsOf(written(), listOf(kitFiles())), []); });
test('the list of the kit sees what is gone, what is new and what has changed', () => {
  const was = listOf([['a.js', 'one'], ['b/c.js', 'two']]), now = (...list) => faultsOf(was, listOf(list));
  assert.deepEqual(now(['b/c.js', 'two'], ['a.js', 'one']), [], 'the order does not matter');
  assert.deepEqual(now(['a.js', 'one']), ['kit/b/c.js is gone']);
  assert.deepEqual(now(['a.js', 'one'], ['b/c.js', 'two'], ['d.js', '']), ['kit/d.js is not in the list']);
  assert.deepEqual(now(['a.js', 'One'], ['b/c.js', 'two']), ['kit/a.js has changed']);
  assert.deepEqual(faultsOf({ ...was, version: 'other' }, was), ['the version is not made from these files']);
  assert.notEqual(listOf([['a.js', 'One'], ['b/c.js', 'two']]).version, was.version);
});
test('the copy for claude.ai has every file that it asks for, and nothing of the installed app', () => {
  const folder = artifactOf(files), has = folder.map(([p]) => p), page = String(folder.find(([p]) => p === 'index.html')[1]);
  assert.deepEqual(asksOf(folder).filter(([, wanted]) => !has.includes(wanted)), []);
  assert.deepEqual(has.filter((p) => /^icons\/|webmanifest$|^sw\.js$/.test(p)), []);
  assert.match(page, /^<!doctype html>/i);
  assert.doesNotMatch(page, /manifest|touch-icon|offline/);
  assert.equal(page.match(/<link rel="stylesheet"/g).length, config.styles.length);
});

// ---------- The worker ----------
const template = readFileSync(join(import.meta.dirname, '../tools/worker.js'), 'utf8');
test('the same files give the same worker, and any change gives a new version', () => {
  const FILES = [['index.html', '<html>'], ['js/main.js', 'one'], ['sw.js', 'old']], v = (list, name = 'toy') => workerFor(template, name, list).version;
  assert.match(workerFor(template, 'toy', FILES).source, /const FILES = \{\s+"index\.html": "[0-9a-f]{16}",\s+"js\/main\.js": "[0-9a-f]{16}"\s+\}/);
  assert.equal(v(FILES), v(FILES.toReversed()));
  assert.equal(v(FILES), v([...FILES.slice(0, 2), ['sw.js', 'older']]), 'its own old text does not count');
  assert.notEqual(v(FILES), v([['index.html', '<html >'], ...FILES.slice(1)]), 'other content');
  assert.notEqual(v(FILES), v([['index2.html', '<html>'], ...FILES.slice(1)]), 'other name');
  assert.notEqual(v(FILES), workerFor(`${template}// changed`, 'toy', FILES).version, 'other worker');
  assert.throws(() => workerFor('no places to fill in', 'toy', FILES), /must have/);
});

const HOME = 'https://site/toy/';
/** A browser small enough to run the worker in: caches, a network, and events. */
const world = (site) => {
  const { source, version } = workerFor(template, 'toy', Object.entries(site)), caches = new Map(), handlers = {}, asked = [], net = { up: true, files: { ...site } };
  const open = (name) => { if (!caches.has(name)) caches.set(name, new Map()); const c = caches.get(name); return { put: async (k, v) => { c.set(k, v); }, match: async (k) => c.get(k) }; };
  runInNewContext(source, {
    URL, Promise, JSON, Error, Uint8Array, crypto,
    Request: class { constructor(url, how) { this.url = url; this.how = how; } },
    fetch: async (r) => { const path = r.url.slice(HOME.length); if (!net.up) throw new TypeError('no network'); asked.push(`${path} ${r.how?.cache}`); const body = net.files[path]; return { ok: path in net.files, status: path in net.files ? 200 : 404, body, clone: () => ({ arrayBuffer: async () => new TextEncoder().encode(body).buffer }) }; },
    caches: { open: async (n) => open(n), keys: async () => [...caches.keys()], delete: async (n) => caches.delete(n) },
    self: { addEventListener: (type, f) => { handlers[type] = f; }, skipWaiting: () => asked.push('skipWaiting'), clients: { claim: async () => {} }, registration: { scope: HOME } },
  });
  const wait = async (type) => { const all = []; handlers[type]({ waitUntil: (p) => all.push(p) }); await Promise.all(all); };
  const get = async (url, method = 'GET') => { const box = {}; handlers.fetch({ request: { url, method }, respondWith: (p) => { box.p = p; } }); return box.p ? (await box.p).body : 'left to the browser'; };
  return { caches, net, asked, wait, get, version, say: (data) => handlers.message({ data }) };
};
const SITE = { 'index.html': 'page', 'js/main.js': 'code' };

test('once it is installed, the app comes from the device, network or not', async () => {
  const w = world(SITE);
  await w.wait('install'); await w.wait('activate');
  assert.deepEqual(w.asked, ['index.html reload', 'js/main.js reload'], 'fresh copies, not what the browser still had');
  w.net.up = false;
  assert.deepEqual([await w.get(HOME), await w.get(`${HOME}?offline`), await w.get(`${HOME}index.html`), await w.get(`${HOME}js/main.js`)], ['page', 'page', 'page', 'code']);
  for (const other of [`${HOME}other`, 'https://site/index.html', 'https://elsewhere/toy/index.html']) assert.equal(await w.get(other), 'left to the browser', other);
  assert.equal(await w.get(HOME, 'POST'), 'left to the browser');
});
test('it is not installed when a file is missing', async () => {
  const w = world(SITE);
  delete w.net.files['js/main.js'];
  await assert.rejects(w.wait('install'), /main\.js: 404/);
});
test('it is not installed when a file is not the one of this version', async () => {
  const w = world(SITE);
  w.net.files['js/main.js'] = 'code of yesterday';
  await assert.rejects(w.wait('install'), /main\.js: not the file of version/);
});
test('it throws away its own earlier copies, and nothing of the other apps at the same address', async () => {
  const w = world(SITE);
  w.caches.set('toy-abc', new Map()); w.caches.set('toystory-1', new Map()); w.caches.set('someone-else', new Map());
  await w.wait('install'); await w.wait('activate');
  assert.deepEqual([...w.caches.keys()].toSorted(), ['someone-else', `toy-${w.version}`, 'toystory-1']);
});
test('it takes over only when the page says so', async () => {
  const w = world(SITE);
  await w.wait('install');
  assert.ok(!w.asked.includes('skipWaiting'));
  w.say('something'); assert.ok(!w.asked.includes('skipWaiting'));
  w.say('change over'); assert.ok(w.asked.includes('skipWaiting'));
});

test('the server of the checks keeps its connections open, however long a browser says nothing', async () => {
  const { url, close } = await serve({ root: join(import.meta.dirname, '../..'), base: '/x/' }), res = await fetch(url);
  await res.text(); await close();
  assert.deepEqual([res.status, res.headers.get('connection'), res.headers.get('keep-alive')], [200, 'keep-alive', null]);
});
