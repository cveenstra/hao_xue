// The offline copy. This is the pattern: make-worker.mjs fills in the app's name, its files
// with a mark of what is in each, and a version, and writes sw.js beside index.html.
//
// A new version is fetched in the background and waits. The page says when to change over
// (kit/updates.js), so nothing changes in the middle of a lesson. Each file has to be what
// its mark says: right after publishing, a server can still give an old file here and
// there, and a mix of old and new is never kept. The browser tries again later.
const PREFIX = '__PREFIX__';
const VERSION = '__VERSION__';
const FILES = { __FILES__: '' }; // { path: the start of its SHA-256 }
const NAME = PREFIX + VERSION;
const HOME = self.registration.scope; // the files are named from here, so the app can live in any folder

const markOf = async (body) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function keep(cache, [file, mark]) {
  const address = new URL(file, HOME).href, res = await fetch(new Request(address, { cache: 'reload' }));
  if (!res.ok || res.redirected) throw new Error(`${file}: ${res.status}`);
  if (!(await markOf(await res.clone().arrayBuffer())).startsWith(mark)) throw new Error(`${file}: not the file of version ${VERSION}`);
  return cache.put(address, res);
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NAME).then((cache) => Promise.all(Object.entries(FILES).map((f) => keep(cache, f)))));
});
self.addEventListener('activate', (e) => {
  const old = (names) => names.filter((n) => n.startsWith(PREFIX) && n !== NAME);
  e.waitUntil(caches.keys().then((names) => Promise.all(old(names).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'change over') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const { origin, pathname } = new URL(e.request.url), plain = origin + pathname, file = plain.startsWith(HOME) ? plain.slice(HOME.length) || 'index.html' : null;
  if (e.request.method !== 'GET' || file === null || !Object.hasOwn(FILES, file)) return;
  e.respondWith(caches.open(NAME).then((cache) => cache.match(new URL(file, HOME).href)).then((hit) => hit || fetch(e.request)));
});
