// The thin edges: the window, a file, the storage, the account, new versions. Each is given
// a stand-in for the outside, so no browser is needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileName, fileOf, readFile } from '../backup.js';
import { cloudOf } from '../cloud.js';
import { frameOf } from '../frame.js';
import { blank, join, tidy } from '../progress.js';
import { storeOf } from '../store.js';
import { updatesOf } from '../updates.js';
import { TOY } from './toy.mjs';

// ---------- The window ----------
test('each kind of window has its shape', () => {
  const shape = (width, height, more) => frameOf({ width, height, ...more }).shape;
  for (const [w, h] of [[320, 568], [390, 844], [414, 896], [768, 1024], [600, 700]]) assert.equal(shape(w, h), 'tall', `${w}x${h}`);
  for (const [w, h] of [[667, 375], [568, 320], [844, 390], [1000, 420]]) assert.equal(shape(w, h), 'side', `${w}x${h}`);
  for (const [w, h] of [[1280, 720], [1440, 900], [1024, 768]]) assert.equal(shape(w, h), 'wide', `${w}x${h}`);
});
test('a keyboard that is open is noticed, and a phone held upright stays upright', () => {
  assert.deepEqual(frameOf({ width: 390, height: 480, full: 844, typing: true }), { shape: 'tall', keys: true, width: 390, height: 480 });
  assert.deepEqual([frameOf({ width: 320, height: 250, full: 568, typing: true }).shape, frameOf({ width: 667, height: 200, full: 375, typing: true }).shape], ['tall', 'side']);
  assert.equal(frameOf({ width: 390, height: 480, full: 844 }).keys, false, 'a small window alone is no keyboard');
  assert.equal(frameOf({ width: 390, height: 800, full: 844, typing: true }).keys, false, 'the browser’s own bar is no keyboard');
});

// ---------- A backup ----------
const SAVE = { ...blank(), xp: 40, days: { '2026-12-22': 40 }, done: { a1: 2 }, srs: { 'item:one': { box: 3, due: '2027-01-02', miss: 1, seen: 5 } }, later: { x: 1 } };
test('a backup comes back as it was, and says what is in it', () => {
  const text = fileOf(TOY, { kept: SAVE, settings: { theme: 'dark' } }, '2026-12-23T08:00:00Z'), back = readFile(TOY, text);
  assert.deepEqual([back.kept, back.settings], [SAVE, { theme: 'dark' }]);
  assert.equal(back.said.replaceAll('\u00a0', ' '), 'Done. 1 finished lesson and 1 card from the file are in.');
  assert.equal(fileName(TOY, '2026-12-23'), 'toy-2026-12-23.json');
  assert.deepEqual(readFile(TOY, JSON.stringify(SAVE)).kept, SAVE, 'a bare save is fine too');
});
test('a file that is no backup says so, and nothing is touched', () => {
  for (const [text, says] of [['', 'not a backup'], ['{', 'not a backup'], ['[1]', 'not a backup'], ['"x"', 'not a backup'], ['{"app":"other","kept":{}}', 'another app, other'], ['{"app":"toy"}', 'no progress'], ['{"app":"toy","kept":[]}', 'no progress'], ['{"xp":5}', 'no progress']]) {
    const got = readFile(TOY, text);
    assert.match(got.fault, new RegExp(says), text);
    assert.equal(got.kept, undefined);
  }
});

// ---------- The storage ----------
test('no storage, a full one and a damaged one do not stop the app', () => {
  const none = storeOf(null), full = storeOf({ getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } }), bad = storeOf({ getItem: () => '{oops', setItem: () => {} });
  assert.deepEqual([none.read('k'), none.write('k', {}), full.read('k'), full.write('k', {}), bad.read('k')], [null, false, null, false, null]);
  const map = new Map(), good = storeOf({ getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) });
  assert.ok(good.write('k', SAVE));
  assert.deepEqual(good.read('k'), SAVE);
});

// ---------- The account ----------
/** A stand-in for claude.ai: one document for each person. `fail()` gives an error for a call, or null. */
const account = (fail = () => null) => {
  const kept = { doc: null, sets: 0 }, code = (what) => { const c = fail(what); if (c) throw Object.assign(new Error(c), { code: c }); };
  const doc = { get: async () => { code('get'); return { exists: kept.doc !== null, data: () => Object.freeze(structuredClone(kept.doc)) }; }, set: async (x) => { code('set'); kept.sets += 1; kept.doc = structuredClone(x); } };
  return { kept, claude: { use: async (name) => ({ db: { doc: (path) => { assert.equal(path, 'data/users/me/progress'); return doc; } }, user: { id: async () => 'me' } })[name] ?? null } };
};
const device = (claude, start) => { const own = { kept: tidy(start), told: [] }; return { own, cloud: cloudOf({ claude, mine: () => own.kept, take: (copy) => { own.kept = join(own.kept, copy); }, tell: (s) => own.told.push(s), wait: 1 }) }; };

test('two devices end up with the same progress, whichever comes first', async () => {
  const { claude, kept } = account(), phone = device(claude, SAVE), desk = device(claude, { ...blank(), xp: 10, days: { '2026-12-21': 10 }, done: { a1: 1, b1: 1 }, more: 'x' });
  assert.equal(await phone.cloud.start(), true);
  await desk.cloud.start();
  phone.cloud.changed(); await phone.cloud.now();
  assert.deepEqual(phone.own.kept, desk.own.kept);
  assert.deepEqual(kept.doc, phone.own.kept);
  assert.deepEqual([kept.doc.done, kept.doc.xp, kept.doc.more, kept.doc.later], [{ a1: 2, b1: 1 }, 40, 'x', { x: 1 }]);
  assert.equal(phone.cloud.status(), 'synced');
});
test('a copy that could not be read is never written over', async () => {
  const down = { yes: true }, { claude, kept } = account((what) => (what === 'get' && down.yes ? 'internal' : null)), phone = device(claude, SAVE);
  kept.doc = { ...blank(), xp: 9000, done: { b2: 1 } };
  await phone.cloud.start();
  phone.cloud.changed(); await phone.cloud.now();
  assert.deepEqual([kept.sets, kept.doc.xp, phone.cloud.status()], [0, 9000, 'error']);
  down.yes = false;
  phone.cloud.changed(); await phone.cloud.now();
  assert.deepEqual([kept.doc.xp, kept.doc.done, phone.cloud.status()], [9000, { a1: 2, b2: 1 }, 'synced']);
});
test('a busy account is asked once more, and one that is gone is left alone', async () => {
  const asked = { n: 0 }, busy = account((what) => (what === 'set' && asked.n++ === 0 ? 'unavailable' : null)), one = device(busy.claude, SAVE);
  await one.cloud.start();
  assert.deepEqual([busy.kept.doc.xp, one.cloud.status()], [40, 'synced']);
  const gone = account(() => 'revoked'), two = device(gone.claude, SAVE);
  await two.cloud.start(); two.cloud.changed();
  assert.deepEqual([two.cloud.status(), await two.cloud.now(), gone.kept.sets], ['off', null, 0]);
});
test('outside claude.ai there is no account, and nothing goes wrong', async () => {
  for (const claude of [null, undefined, {}, { use: async () => null }, { use: async () => { throw new Error('no'); } }]) {
    const one = device(claude, SAVE);
    assert.equal(await one.cloud.start(), false);
    one.cloud.changed();
    assert.deepEqual([one.cloud.status(), await one.cloud.now()], ['off', null]);
  }
});

// ---------- New versions ----------
/** A stand-in for the browser's service worker, with what happens to it. */
const workers = ({ running = true, waiting = null } = {}) => {
  const hear = {}, said = [], fresh = { state: 'installing', postMessage: (m) => said.push(m), addEventListener: (_, f) => { hear.fresh = f; } }, reg = { waiting: waiting ? fresh : null, installing: null, addEventListener: (_, f) => { hear.found = f; }, update: async () => { said.push('look'); } };
  const sw = { controller: running ? {} : null, addEventListener: (_, f) => { hear.change = f; }, register: (file, how) => { said.push(`${file} ${how.updateViaCache}`); return Promise.resolve(reg); } };
  return { sw, said, arrive: () => { reg.installing = fresh; hear.found(); fresh.state = 'installed'; hear.fresh(); }, change: () => hear.change() };
};
const SITE = { protocol: 'https:', search: '', reload: () => {} }, tick = () => new Promise((done) => { setTimeout(done, 0); });
const visit = async (w, more = {}) => { const loads = { n: 0 }, page = { hidden: false, addEventListener: (_, f) => { page.show = f; } }, u = updatesOf({ sw: w.sw, place: SITE, page, reload: () => { loads.n += 1; }, ...more }); u.start(); await tick(); return { u, loads, page }; };

test('a new version waits while a lesson is open, and comes in right after it', async () => {
  const w = workers(), { u, loads } = await visit(w);
  u.calm(false); w.arrive();
  assert.deepEqual(w.said, ['sw.js none'], 'it is not asked in the middle of a lesson');
  u.calm(true);
  assert.deepEqual(w.said, ['sw.js none', 'change over']);
  w.change();
  assert.equal(loads.n, 1);
});
test('a version that was already waiting comes in at the start of a visit', async () => { const w = workers({ waiting: true }); await visit(w); assert.deepEqual(w.said, ['sw.js none', 'change over']); });
test('the very first visit does not load twice', async () => { const w = workers({ running: false }), { loads } = await visit(w); w.arrive(); w.change(); assert.deepEqual([w.said, loads.n], [['sw.js none'], 0]); });
test('it looks for a new version when you come back after a while', async () => {
  const w = workers(), { page } = await visit(w, { every: -1 });
  page.show();
  assert.equal(w.said.at(-1), 'look');
});
test('there is no worker where there is none to have: a plain address, a claude.ai artifact', async () => {
  for (const place of [{ protocol: 'http:', search: '' }, { protocol: 'about:', search: '' }]) { const w = workers(); await visit(w, { place }); assert.deepEqual(w.said, []); }
  await visit({ sw: undefined });
  const offline = workers(); await visit(offline, { place: { protocol: 'http:', search: '?offline' } });
  assert.deepEqual(offline.said, ['sw.js none'], 'for the tests on this machine');
});
