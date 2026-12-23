// Uses the app as a person does, in a real browser, with real taps and keys: a lesson from
// start to finish, a miss that comes back, a unit opened by its test, an old saved state,
// two copies joined, no storage at all, no network from the second visit on, and a new
// version that waits for the lesson to end. For whichever app the kit is in.
//
//   node kit/tools/flows.mjs                 all of them
//   node kit/tools/flows.mjs offline join    those with one of these words in their name
//   BROWSER=webkit node kit/tools/flows.mjs  in the browser that iPhones have, or firefox
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join as path } from 'node:path';
import { join, tidy } from '../progress.js';
import { loadConfig, siteFiles } from './files.mjs';
import { workerFor } from './make-worker.mjs';
import { AS_PHONE, launch, serve as open_ } from './serve.mjs';

const PHONE = { viewport: { width: 390, height: 844 }, ...AS_PHONE, reducedMotion: 'reduce' }, DESK = { viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' };
const AT_ONCE = 3;
const sites = []; // every server that a flow has started, to be stopped at the end whatever happens
const serve = async (...how) => { const site = await open_(...how); sites.push(site); return site; };

// ---------- One person at one device ----------
/** Opens the app. `kept` is what its storage has from before, `before` runs ahead of the page's own code, `closed` puts it in a frame that may only run scripts. */
const open = async ({ browser, site, app }, { device = PHONE, kept = {}, before = null, at = '', closed = false } = {}) => {
  const context = await browser.newContext(device), page = await context.newPage(), wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !(closed && /focus-without-user-activation/.test(m.text()))) wrong.push(m.text()); });
  if (before) await context.addInitScript(before);
  if (Object.keys(kept).length) await context.addInitScript((list) => { if (!sessionStorage.getItem('put')) { Object.entries(list).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))); sessionStorage.setItem('put', 'yes'); } }, kept);
  await page.goto(site.url + (closed ? 'sw.js' : at));
  if (closed) await Promise.all([page.waitForEvent('frameattached'), page.evaluate((src) => { document.head.innerHTML = '<meta name="viewport" content="width=device-width, initial-scale=1">'; document.body.innerHTML = `<iframe sandbox="allow-scripts" src="${src}" style="position:fixed;inset:0;border:0;width:100vw;height:100vh"></iframe>`; }, site.url)]);
  const view = closed ? page.frames()[1] : page, ready = () => view.waitForFunction(() => globalThis.kit, null, { timeout: 10000 });
  await ready();
  const press = async (selector) => { const b = view.locator(selector).first(); await (device.hasTouch ? b.tap() : b.click()); };
  const state = () => view.evaluate(() => globalThis.kit.state()), quoted = (id) => JSON.stringify(String(id));
  const button = (what, id) => press(`#app [data-do=${what}]${id === undefined ? '' : `[data-id=${quoted(id)}]`}`);
  /** What is asked on the screen, and what is right. */
  const asked = () => view.evaluate(() => {
    const k = globalThis.kit, { sitting, settings, progress, today, voice } = k.state(), step = sitting.steps[sitting.i], kind = k.app.kinds[step.kind], s = kind.show(step, { settings, progress, today, voice });
    return { does: kind.does, kind: step.kind, key: step.key, right: s.right, options: s.options?.map((o) => o.id), pairs: s.pairs?.map((p) => p.id), strokes: s.strokes };
  });
  const draw = async (line) => {
    const r = await view.locator('.pad svg').boundingBox(), on = ([x, y]) => [r.x + (x / 100) * r.width, r.y + (y / 100) * r.height];
    await page.mouse.move(...on(line[0])); await page.mouse.down();
    for (const p of line.slice(1)) await page.mouse.move(...on(p), { steps: 6 });
    await page.mouse.up();
  };
  const ANSWERS = {
    read: async () => {}, choose: (s, well) => button('pick', well ? s.right : s.options.find((o) => o !== s.right)),
    type: async (s, well) => { await press('#answer'); await page.keyboard.type(well ? s.right : 'zzz'); await page.keyboard.press('Enter'); },
    build: async (s, well) => { for (const id of well ? s.right : s.right.slice(0, 1)) await button('tile', id); await button('check'); },
    match: async (s) => { for (const id of s.pairs) { await button('pair', `left/${id}`); await button('pair', `right/${id}`); } },
    flip: async (_, well) => { await button('turn'); await button('knew', well ? 'yes' : 'no'); }, draw: async (s, well) => { if (well) for (const line of s.strokes) await draw(line); else await button('show'); },
  };
  /** Answers what is on the screen and goes on. Gives what was asked. */
  const step = async (well = true) => { const s = await asked(); await ANSWERS[s.does](s, well); const { sitting } = await state(); await button('on'); return { ...s, ok: sitting.now.ok }; };
  /** Goes through the sitting to its last page. `well(step, i)` says which ones to answer right. */
  const play = async (well = () => true) => {
    const all = [];
    for (;;) { const { sitting } = await state(); if (!sitting || sitting.result) return all; all.push(await step(well(await asked(), all.length))); if (all.length > 300) throw new Error('this sitting has no end'); }
  };
  return { page, press, button, state, asked, step, play, again: async () => { await page.reload(); await ready(); }, text: () => view.locator('#app').innerText(), stored: (key = app.saved.key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key), close: async () => { await context.close(); assert.deepEqual(wrong, [], 'the page reported an error'); } };
};
const settle = (f, what, ms = 8000) => { const until = Date.now() + ms, go = async () => { if (await f()) return; if (Date.now() > until) throw new Error(`waited in vain: ${what}`); await new Promise((r) => { setTimeout(r, 60); }); await go(); }; return go(); };
/** The first sitting of the app with such a step in it. */
const withStep = (app, does) => Object.entries(app.sittings).flatMap(([name, maker]) => maker.ids.map((id) => [name, id, maker])).find(([, id, maker]) => maker.make({ settings: {}, progress: tidy({}), today: '2026-12-23', voice: false }, id, 1).steps.some((s) => app.kinds[s.kind].does === does))?.slice(0, 2).join('/');
/** Everything that `old` has is still in `now`: every field, every card at least as far. Gives what is missing. */
const lost = (old, now, at = '') => Object.entries(old).flatMap(([k, v]) => {
  const here = `${at}/${k}`, has = now?.[k];
  if (v && typeof v === 'object') return lost(v, has, here);
  if (has === undefined) return [here];
  return typeof v === 'number' && has < v ? [`${here}: ${has} is less than ${v}`] : [];
});

// ---------- What a person does ----------
const FLOWS = {
  'a lesson from the start to the end is there after a reload': async (world) => {
    const { app } = world, me = await open(world), first = app.units[0].lessons[0];
    await me.press('.main[data-do=start]');
    const asked = await me.play();
    assert.ok(asked.length >= first.keys.length && asked.every((s) => s.does === 'read' || s.ok), 'every answer counted as right');
    const { sitting } = await me.state();
    assert.deepEqual([sitting.what, sitting.result.missed], [`lesson/${first.id}`, []]);
    await me.button('on');
    await me.again();
    const { progress, sitting: none } = await me.state(), again = tidy(app.saved.unpack(await me.stored()).progress);
    assert.deepEqual([none, progress.done[first.id], first.keys.every((k) => progress.srs[k].box > 1), progress.xp > 0], [null, 1, true, true]);
    assert.deepEqual(progress, again, 'the storage has what the page shows');
    await me.close();
  },
  'a missed question comes back at the end, and its word the next day': async (world) => {
    const me = await open(world), seen = { missed: null };
    await me.press('.main[data-do=start]');
    const asked = await me.play((s) => { if (seen.missed || !['choose', 'type'].includes(s.does)) return true; seen.missed = s; return false; });
    const same = asked.filter((s) => s.key === seen.missed.key && s.kind === seen.missed.kind);
    assert.deepEqual(same.map((s) => s.ok), [false, true], 'it is asked again, and then it is right');
    assert.equal(asked.at(-1), same[1], 'at the end of the lesson');
    const { progress, today, sitting } = await me.state(), card = progress.srs[seen.missed.key];
    assert.deepEqual([card.miss, card.box <= 2, card.due > today, sitting.result.missed], [1, true, true, [seen.missed.key]]);
    await me.close();
  },
  'a reload in the middle of a lesson comes back to the same question': async (world) => {
    const me = await open(world);
    await me.press('.main[data-do=start]'); await me.step(); await me.step();
    const { sitting, progress } = await me.state();
    await me.again();
    const now = await me.state(), known = ({ xp, days, done, srs, streak, today }) => ({ xp, days, done, srs, streak, today }); // an app may keep more in its save, and the time of it
    assert.deepEqual([now.sitting, known(now.progress)], [sitting, known(progress)]);
    await me.close();
  },
  '“Show answer” shows it and counts as a miss': async (world) => {
    const me = await open(world);
    await me.press('.main[data-do=start]');
    for (;;) { const s = await me.asked(); if (['choose', 'type', 'build'].includes(s.does)) break; await me.step(); }
    const { key } = await me.asked();
    await me.button('show');
    const { sitting, progress } = await me.state();
    assert.deepEqual([sitting.now.ok, sitting.now.shown, progress.srs[key].miss], [false, true, 1]);
    assert.match(await me.text(), /This is it/);
    await me.close();
  },
  'a letter is drawn with a finger': async (world) => {
    const what = withStep(world.app, 'draw');
    if (!what) return;
    const me = await open(world);
    await me.page.evaluate((id) => globalThis.kit.act({ do: 'start', id }), what);
    for (;;) { if ((await me.asked()).does === 'draw') break; await me.step(); }
    assert.equal((await me.step()).ok, true);
    await me.close();
  },
  'a unit that is still closed opens with its test, and leaving it half way keeps your place': async (world) => {
    const { app } = world, me = await open(world), unit = app.units.at(-1);
    await me.press('.tab[data-id^="unit/"]'); await me.button('go', 'units');
    for (;;) { if (await me.page.locator(`#app [data-id="unit/${unit.id}"]:visible`).count()) break; await me.button('page', 1); }
    await me.button('go', `unit/${unit.id}`); await me.button('start', `test/${unit.id}`);
    const { sitting } = await me.state();
    assert.deepEqual([sitting.steps.length, sitting.need], [10, 8]);
    await me.play((_, i) => i > 1);
    assert.match(await me.text(), /is open/);
    const { progress } = await me.state();
    assert.ok(unit.lessons.every((l) => l.id in progress.done), 'eight of ten is enough');
    assert.ok(!(app.units[0].lessons[0].id in progress.done), 'nothing else counts as done');
    await me.button('on'); await me.press('.tab[data-id=today]'); await me.press('.main[data-do=start]'); await me.step(); await me.button('back');
    assert.match(await me.text(), /Go on/);
    const { paused } = await me.state();
    await me.press('.main[data-do=start]');
    assert.deepEqual((await me.state()).sitting, paused);
    await me.close();
  },
  'a saved state of the old app opens without a loss': async (world) => {
    const { app, config } = world, old = config.oldSave, me = await open(world, { kept: old });
    const was = old[app.saved.key], read = tidy(app.saved.unpack(was).progress), fields = (x, at = '') => (x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => fields(v, `${at}/${k}`)) : [at]);
    assert.deepEqual(lost(read, (await me.state()).progress), []);
    await me.press('.main[data-do=start]'); await me.play(); await me.button('leave');
    const stored = await me.stored(), now = tidy(app.saved.unpack(stored).progress), there = new Set(fields(stored));
    assert.deepEqual(fields(was).filter((f) => !there.has(f)), [], 'a field is gone');
    assert.deepEqual(lost({ ...read, srs: {} }, now).filter((x) => !/^\/(streak|today)\//.test(x)), [], 'something is less than before');
    assert.deepEqual(Object.keys(read.srs).filter((k) => !(k in now.srs) || now.srs[k].seen < read.srs[k].seen), [], 'a card is gone');
    await me.close();
  },
  'two copies are joined through a file, the same in either order': async (world) => {
    const { app, config } = world, mine = config.oldSave[app.saved.key], [u, v] = app.units, card = (box, seen) => ({ box, due: '2027-02-01', miss: 0, seen });
    const other = app.saved.pack({ progress: tidy({ xp: 90, days: { '2026-12-20': 90 }, done: { [v.lessons[0].id]: 3 }, srs: { [u.lessons[0].keys[0]]: card(6, 90), [v.lessons[0].keys[0]]: card(2, 2) }, savedAt: 5 }), settings: {} }, { fromElsewhere: 'yes' });
    const joinThem = async (here, file) => {
      const me = await open(world, { kept: { [app.saved.key]: here } });
      await me.button('go', 'more'); await me.button('go', 'backup');
      const [chooser] = await Promise.all([me.page.waitForEvent('filechooser'), me.press('[data-do=open-file]')]);
      await chooser.setFiles({ name: 'copy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: app.id, kept: file, settings: null })) });
      await settle(async () => /are in\./.test(await me.text()), 'the file is read');
      const { savedAt, ...progress } = tidy(app.saved.unpack(await me.stored()).progress);
      await me.close();
      return progress;
    };
    const one = await joinThem(mine, other), two = await joinThem(other, mine), { savedAt, ...want } = join(app.saved.unpack(mine).progress, app.saved.unpack(other).progress);
    assert.deepEqual(one, two); assert.deepEqual(one, want);
    assert.equal(one.srs[u.lessons[0].keys[0]].seen, 90, 'the copy that got further');
  },
  'a backup is saved to a file and brings everything back': async (world) => {
    const { app, config } = world, me = await open(world, { kept: config.oldSave });
    await me.button('go', 'more'); await me.button('go', 'backup');
    const [file] = await Promise.all([me.page.waitForEvent('download'), me.press('[data-do=save-file]')]), text = readFileSync(await file.path(), 'utf8');
    assert.match(file.suggestedFilename(), new RegExp(`^${app.id}-\\d{4}-\\d\\d-\\d\\d\\.json$`));
    assert.deepEqual(lost(config.oldSave[app.saved.key], JSON.parse(text).kept), []);
    const before = (await me.state()).progress;
    await me.button('back'); await me.button('go', 'over'); await me.button('over'); await me.button('over');
    assert.deepEqual((await me.state()).progress.done, {});
    await me.again();
    assert.deepEqual((await me.state()).progress.done, {}, 'starting over lasts');
    assert.ok(Object.keys(before.done).length);
    await me.close();
  },
  'without any storage the app still works': async (world) => {
    const none = () => { for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, name, { get() { throw new DOMException('not allowed', 'SecurityError'); } }); };
    const me = await open(world, { before: none });
    await me.press('.main[data-do=start]'); await me.play();
    assert.match(await me.text(), /Lesson done/);
    await me.button('on');
    assert.ok(world.app.units[0].lessons[0].id in (await me.state()).progress.done, 'for this visit it is kept');
    await me.close();
  },
  'in a frame that may only run scripts it works too': async (world) => {
    const site = await serve(world.config, { headers: { 'access-control-allow-origin': '*' } }), me = await open({ ...world, site }, { closed: true });
    await me.press('.main[data-do=start]'); await me.play(); await me.button('on');
    assert.ok(world.app.units[0].lessons[0].id in (await me.state()).progress.done);
    await me.close(); await site.close();
  },
  'the look-up finds a word by its meaning, its writing and its reading, and one tap empties the field': async (world) => {
    const { app } = world, word = app.words.list.at(-1), me = await open(world);
    await me.press('.tab[data-id=words]');
    for (const by of ['meaning', 'script', 'reading']) {
      await me.press('#search'); await me.page.keyboard.insertText(word[by][0]);
      assert.equal((await me.state()).typed, word[by][0]);
      assert.ok((await me.page.locator('#app .result').count()) > 0, `something is found by the ${by}, ${word[by][0]}`);
      await me.button('clear');
      assert.deepEqual([(await me.state()).typed, await me.page.evaluate(() => [document.activeElement.id, document.activeElement.value])], ['', ['search', '']], 'empty, and ready for the next word');
    }
    await me.close();
  },
  'with the keyboard of an iPhone open, the app keeps to the part of the window that is seen': async (world) => {
    // There the window keeps its size. Only the part that is seen gets lower, and it may move down.
    const me = await open(world, { before: () => {
      const seen = {}, v = new EventTarget();
      for (const k of ['width', 'height', 'offsetTop', 'offsetLeft', 'scale']) Object.defineProperty(v, k, { get: () => seen[k] ?? { width: innerWidth, height: innerHeight, scale: 1 }[k] ?? 0 });
      Object.defineProperty(globalThis, 'visualViewport', { get: () => v });
      globalThis.keyboard = (now) => { Object.assign(seen, now); v.dispatchEvent(new Event('resize')); };
    } });
    const places = (now) => me.page.evaluate((x) => { globalThis.keyboard(x); return ['#app', '#search', '.result'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }); }, now);
    await me.press('.tab[data-id=words]'); await me.press('#search');
    const [all, ...inside] = await places({ height: 430, offsetTop: 90 });
    assert.deepEqual(all, [90, 520], 'from the top to the bottom of what is seen');
    for (const [top, bottom] of inside) assert.ok(top >= 90 && bottom <= 520, `${top} to ${bottom} is behind the keyboard`);
    assert.deepEqual((await places({ height: 844, offsetTop: 0 }))[0], [0, 844], 'and back when the keyboard is gone');
    await me.close();
  },
  'the keyboard alone is enough': async (world) => {
    const { app } = world, me = await open(world, { device: DESK }), key = (k) => me.page.keyboard.press(k);
    await key('Enter');
    assert.equal((await me.state()).sitting?.what, `lesson/${app.units[0].lessons[0].id}`, 'Enter starts');
    for (;;) {
      const s = await me.asked(), { sitting } = await me.state();
      if (s.does === 'choose') { const n = s.options.indexOf(s.right); await key(String(n + 1)); assert.equal((await me.state()).sitting.now.ok, true, `${n + 1} chooses`); await key('Enter'); assert.equal((await me.state()).sitting.i, sitting.i + 1, 'Enter goes on'); break; }
      assert.equal(s.does, 'read'); await key('ArrowRight');
    }
    await key('Escape');
    assert.equal((await me.state()).sitting, null, 'Escape goes back');
    await key('/'); await me.page.keyboard.type(app.words.list[0].meaning[0]);
    assert.equal((await me.state()).typed, app.words.list[0].meaning[0]);
    await key('Enter');
    assert.equal((await me.state()).place.sheet, 'word', 'Enter opens the first one found');
    await me.press('.tab[data-id^="unit/"]'); await me.page.locator('main').focus();
    const { place } = await me.state();
    for (let i = 0; i < 9 && (await me.state()).place.id === place.id; i += 1) await key('ArrowRight');
    assert.equal((await me.state()).place.id, app.units[1].id, 'arrows turn the pages');
    await key('ArrowLeft'); assert.equal((await me.state()).place.id, place.id);
    await me.close();
  },
  'the Back of the phone goes back inside the app': async (world) => {
    const me = await open(world), sheet = async () => (await me.state()).place.sheet, back = async (want) => { await me.page.goBack({ waitUntil: 'commit' }).catch(() => {}); await settle(async () => (await sheet()) === want && !(await me.state()).sitting, `Back leads to ${want}`); };
    await me.press('.tab[data-id^="unit/"]'); await me.button('go', 'units'); await me.press('.of-units');
    assert.equal(await sheet(), 'unit');
    await back('units'); await back('unit'); await back('today');
    await me.press('.main[data-do=start]');
    await back('today');
    await me.close();
  },
  'an old link opens its page, also after a reload': async (world) => {
    const { oldLinks } = world.config;
    for (const [link, name] of Object.entries(oldLinks)) {
      const me = await open(world, { at: link }), { place, sitting } = await me.state();
      assert.equal(sitting?.what ?? [place.sheet, place.id].filter(Boolean).join('/'), name, link);
      assert.equal(new URL(me.page.url()).hash, '', 'the address is clean again');
      await me.again();
      const again = await me.state();
      assert.deepEqual([again.place, again.sitting?.what], [place, sitting?.what], 'a reload stays there');
      await me.close();
    }
  },
  'inside claude.ai the account has the progress, and nothing asks for a worker or a link': async (world) => {
    const { app } = world, first = app.units[0].lessons[0], account = { doc: null };
    const host = () => { // what claude.ai gives a page, as far as this app uses it
      const doc = { get: async () => { const x = await globalThis.readDoc(); return { exists: x !== null, data: () => Object.freeze(x) }; }, set: (x) => globalThis.writeDoc(x) };
      globalThis.claude = { use: async (name) => ({ db: { doc: (at) => { if (at !== 'data/users/me/progress') throw new Error(at); return doc; } }, user: { id: async () => 'me' } })[name] ?? null };
      Object.defineProperty(navigator, 'serviceWorker', { value: { register: () => { throw new Error('a worker was asked for'); } } });
    };
    const device = async (kept) => {
      const context = { ...world, browser: { newContext: async (how) => { const c = await world.browser.newContext(how); await c.exposeFunction('readDoc', () => account.doc); await c.exposeFunction('writeDoc', (x) => { account.doc = x; }); return c; } } };
      return open(context, { before: host, kept, at: '?offline' });
    };
    const phone = await device({});
    await phone.press('.main[data-do=start]'); await phone.play(); await phone.button('on');
    await settle(() => account.doc && first.id in account.doc.done, 'the account has the lesson');
    const desk = await device({ [app.saved.key]: app.saved.pack({ progress: tidy({ xp: 5, done: { [app.units[1].lessons[0].id]: 1 }, srs: {} }), settings: {} }, {}) });
    await settle(async () => { const { done } = (await desk.state()).progress; return first.id in done && app.units[1].lessons[0].id in done; }, 'the second device has both');
    assert.equal(new URL(desk.page.url()).hash, '');
    await phone.close(); await desk.close();
  },
  'offline from the second visit on': async (world) => {
    const site = await serve(world.config), me = await open({ ...world, site }, { at: '?offline' });
    await settle(() => me.page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active)), 'the copy is on the device');
    await site.close();
    await me.again();
    await me.press('.main[data-do=start]'); await me.play();
    assert.match(await me.text(), /Lesson done/);
    assert.equal(await me.page.evaluate(() => document.fonts.status === 'loaded' && [...document.fonts].some((f) => f.status === 'loaded')), true, 'its letters are there too');
    const sizes = await me.page.evaluate((list) => Promise.all(list.map(async (x) => (await fetch(x)).status)), ['manifest.webmanifest', 'index.html', ...world.config.icons.map((i) => i.to)]);
    assert.ok(sizes.every((s) => s === 200));
    await me.close();
  },
  'a new version waits until the lesson is over, then comes in by itself': async (world) => {
    const { config } = world, now = { newer: false }, mark = '<meta name="app-version" content="new">', changed = (file, body) => (file === 'index.html' ? Buffer.from(String(body).replace('</head>', `${mark}</head>`)) : body);
    const newer = workerFor(readFileSync(path(import.meta.dirname, 'worker.js'), 'utf8'), config.base.replaceAll('/', ''), siteFiles(config).map(([f, body]) => [f, changed(f, body)])).source;
    const site = await serve(config, { change: (file, body) => (!now.newer ? body : file === 'sw.js' ? Buffer.from(newer) : changed(file, body)) });
    const me = await open({ ...world, site }, { at: '?offline' }), isNew = () => me.page.evaluate(() => Boolean(document.querySelector('meta[name=app-version]'))), reg = (what) => me.page.evaluate(async (k) => Boolean((await navigator.serviceWorker.getRegistration())?.[k]), what);
    await settle(() => reg('active'), 'the first version is on the device');
    await me.press('.main[data-do=start]'); await me.step();
    now.newer = true;
    await me.page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); });
    await settle(() => reg('waiting'), 'the new version is there and waits');
    await me.step(); await me.step();
    assert.deepEqual([await isNew(), await reg('waiting'), (await me.state()).sitting.i], [false, true, 3], 'nothing happens inside the lesson');
    await me.play();
    assert.equal(await isNew(), false, 'nor on its last page');
    await me.button('on');
    await settle(() => isNew().catch(() => false), 'the new version comes in');
    await me.page.waitForFunction(() => globalThis.kit);
    const { progress, sitting, place } = await me.state();
    assert.deepEqual([world.app.units[0].lessons[0].id in progress.done, sitting, place.sheet], [true, null, 'unit'], 'you are where you were');
    await me.close(); await site.close();
  },
};

const config = await loadConfig(), wanted = process.argv.slice(2), names = Object.keys(FLOWS).filter((n) => !wanted.length || wanted.some((w) => n.includes(w)));
const site = await serve(config), browser = await launch(), world = { browser, site, config, app: config.load() }, began = Date.now(), results = [], queue = [...names];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let name = queue.shift(); name; name = queue.shift()) {
    const from = Date.now(), fault = await FLOWS[name](world).then(() => null, (e) => e);
    results.push(fault); console.log(`${fault ? 'WRONG' : 'ok   '}  ${name} (${((Date.now() - from) / 1000).toFixed(1)} s)${fault ? `\n       ${String(fault.stack ?? fault).split('\n').slice(0, 14).join('\n       ')}` : ''}`);
  }
}));
await browser.close(); await Promise.all(sites.map((x) => x.close()));
const bad = results.filter(Boolean).length;
console.log(!names.length ? 'No flow has such a name.' : bad ? `${bad} of ${names.length} went wrong.` : `All ${names.length} fine, ${((Date.now() - began) / 1000).toFixed(0)} s.`);
process.exitCode = bad || !names.length ? 1 : 0;
