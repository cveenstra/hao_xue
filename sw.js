// The offline copy. This is the pattern: make-worker.mjs fills in the app's name, its files
// with a mark of what is in each, and a version, and writes sw.js beside index.html.
//
// A new version is fetched in the background and waits. The page says when to change over
// (kit/updates.js), so nothing changes in the middle of a lesson. Each file has to be what
// its mark says: right after publishing, a server can still give an old file here and
// there, and a mix of old and new is never kept. The browser tries again later.
const PREFIX = "hao_xue-";
const VERSION = "75e0a34056bb";
const FILES = {
 "art/mi-day.svg": "13cca7c58e759898",
 "art/mi-night.svg": "2efd77b38c6e5473",
 "css/hao-xue.css": "91297ab3f5b6b19c",
 "data/chars.json": "0fd1eb0a6bdd46c0",
 "data/course.json": "b2cd1d42cc970e2f",
 "data/pinyin.json": "94ebb6ec6397dfdb",
 "data/strokes-1.json": "8a25e248ba31fe73",
 "data/strokes-2.json": "0c7136ff42ca65c7",
 "fonts/besley-1.woff2": "e08077328c45e941",
 "fonts/fonts.css": "a6a032ac6a4d2b21",
 "fonts/wenkai-1.woff2": "17d049ff19d7baae",
 "icons/icon-192.png": "e60392f69a05dab9",
 "icons/icon-512.png": "583520eaf97fa569",
 "icons/icon.svg": "75ebbf7ffcf7fb37",
 "icons/plate-180.png": "5baf7290c4a4a0be",
 "icons/plate-512.png": "8e0c72e89784c3de",
 "index.html": "b2d58cd4c0227691",
 "js/engine.js": "e3f46c3407348b00",
 "js/hao-xue.js": "fc3993bfa66b558b",
 "js/kinds.js": "5b85e62b203da0df",
 "js/main.js": "1f584c345c3a2f23",
 "js/orders.js": "2f4c85a6f34a9a63",
 "js/pinyin.js": "595e5a388b0ec7e2",
 "js/saved.js": "16bc81c7adf0be9b",
 "js/sheet.js": "f2320653783efdc9",
 "js/sheets.js": "d0308185192df04a",
 "js/strokes.js": "14f41fcc69516541",
 "js/words.js": "1af2a6c3a26ad5dc",
 "kit/backup.js": "597c8bd94956d2b6",
 "kit/cloud.js": "96c50ddf11f75706",
 "kit/course.js": "2e141f00aab1340c",
 "kit/dice.js": "1132574f105f0955",
 "kit/frame.js": "f196243478492183",
 "kit/html.js": "f723fb8150a54d07",
 "kit/icons.js": "60fe6b06995259c0",
 "kit/kit.css": "e9d64f71129e1937",
 "kit/names.js": "1e7712923548cd47",
 "kit/own.js": "8b741ef823bae1b7",
 "kit/pages.js": "3628632ac0c085d7",
 "kit/parts.js": "d9cb01eac24e2d33",
 "kit/patch.js": "b4e5b28dbce52fe8",
 "kit/pen.js": "7447a6553450bbde",
 "kit/progress.js": "e0dfc04f4537332d",
 "kit/search.js": "93156699b6829b9e",
 "kit/settings.js": "dd327e12ddc259ca",
 "kit/sitting.js": "1867ec1ff5148651",
 "kit/spacing.js": "87dcef7411d79030",
 "kit/speech.js": "07461b008e0ca9e2",
 "kit/start.js": "e8e751398637cc0f",
 "kit/state.js": "40c968ea2cdb7908",
 "kit/store.js": "ebc6f8f400e79980",
 "kit/updates.js": "39c17dd10fd146c2",
 "kit/view.js": "760faad69dc30e97",
 "manifest.webmanifest": "091e4ba4510cc4d1"
}; // { path: the start of its SHA-256 }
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
