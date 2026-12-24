// Are the checks awake? This takes one guard at a time out of a copy of the app and runs the
// check that watches it. Each time, that check must fail, and for that reason.
//
//   node kit/tools/guards.mjs                 all of them
//   node kit/tools/guards.mjs worker reload   those with one of these words in them
//
// The guards of the kit are listed here. An app adds its own in test/guards.mjs, written the
// same way. A guard whose code has changed is reported as moved: bring its line up to date.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

// What goes wrong without it; who watches: a test file, 'walk' with a size, or 'flow'; a part
// of what it then says; then the code: where it is, what it says, and what stands there instead.
const GUARDS = [
  // Saved progress
  ['a field that nobody here knows is dropped', 'kit/test/progress', 'fields that nobody here knows', 'kit/progress.js', '...blank(), ...from, xp: amount(from.xp)', '...blank(), xp: amount(from.xp)'],
  ['a damaged save stops the app', 'kit/test/progress', 'a damaged save', 'kit/progress.js', 'const card = (c) => (isMap(c) ?', 'const card = (c) => (true ?'],
  ['joining depends on which copy comes first', 'kit/test/progress', 'the order does not matter', 'kit/progress.js', 'const greater = (a, b) => (textOf(a) >= textOf(b) ? a : b);', 'const greater = (a) => a;'],
  ['joining the same copy again adds points', 'kit/test/progress', 'twice is the same as once', 'kit/progress.js', 'eachKey(p.days, q.days, most)', 'eachKey(p.days, q.days, (x, y) => x + y)'],
  ['what only one copy has is lost', 'kit/test/progress', 'two copies: nothing is lost', 'kit/progress.js', 'k in a ? a[k] : b[k]]))', 'k in a ? a[k] : null]))'],
  ['of two cards the worse one is kept', 'kit/test/progress', 'the one that got further', 'kit/progress.js', 'a[k] > b[k] ? 1 : -1', 'a[k] > b[k] ? -1 : 1'],
  ['an old copy brings back what was deleted', 'kit/test/progress', 'starting over stays', 'kit/progress.js', 'if (from !== to) return from > to ? p : q;', ''],
  ['a streak goes on over a day that was left out', 'kit/test/progress', 'a streak lives until', 'kit/progress.js', 'daysBetween(p.streak.last, today) <= 1', 'daysBetween(p.streak.last, today) <= 2'],
  // When a card comes back
  ['a card that sits well never comes back', 'kit/test/progress', 'no card is ever forgotten', 'kit/spacing.js', 'c.due <= today)', 'c.due <= today && c.box < 5)'],
  ['five right answers in one lesson count as five days', 'kit/test/progress', 'goes up once a day', 'kit/spacing.js', 'if (was.box > 1 && putThere(was) === today) return { ...was, seen };', ''],
  ['a miss waits until tomorrow', 'kit/test/progress', 'a miss brings a card back', 'kit/spacing.js', 'box: 1, due: today, miss: was.miss + 1', 'box: 1, due: addDays(today, 1), miss: was.miss + 1'],
  ['the shakiest cards do not come first', 'kit/test/progress', 'the shakiest first', 'kit/spacing.js', 'a.box - b.box || b.miss - a.miss || ', ''],
  // Pages, look-up, strokes, chance
  ['a page is too full', 'kit/test/parts', 'no page is too full', 'kit/pages.js', 'taken + h > room ?', 'taken + h > room + 60 ?'],
  ['the last page is nearly empty', 'kit/test/parts', 'evenly full', 'kit/pages.js', 'return few.length < 2 ? few : even(0, room);', 'return few;'],
  ['a row is cut in two', 'kit/test/parts', 'a row stays whole', 'kit/pages.js', 'Math.abs(last.top - top) < 1', 'false'],
  ['a heading is left alone at the end of a page', 'kit/test/parts', 'a heading stays with', 'kit/pages.js', 'r.leads && all.length', 'false'],
  ['the writing is larger than its place', 'kit/test/parts', 'the largest size that fits', 'kit/pages.js', 'fits(mid) ? halve(mid, hi, left - 1) : halve(lo, mid, left - 1)', 'halve(mid, hi, left - 1)'],
  ['writing with room is a hair smaller than normal', 'kit/test/parts', 'the largest size that fits', 'kit/pages.js', 'return fits(1) ? halve(1, most, tries) : halve(least, 1, tries);', 'return halve(least, most, tries);'],
  ['a stroke from the wrong end counts', 'kit/test/parts', 'a line that follows the stroke', 'kit/pen.js', 'ok: fits && forward', 'ok: fits'],
  ['half a stroke counts', 'kit/test/parts', 'a line that follows the stroke', 'kit/pen.js', 'const COVER = 0.72;', 'const COVER = 0.3;'],
  ['a word is found only with its accents', 'kit/test/parts', 'the look-up finds a word', 'kit/search.js', "normalize('NFD').replace(/\\p{M}/gu, '')", "normalize('NFC')"],
  ['a word inside another comes before the word itself', 'kit/test/parts', 'whole words first', 'kit/search.js', 'a[0] - b[0] || a[1] - b[1]', 'a[1] - b[1]'],
  ['a British word gets in', 'kit/test/spelling', 'written as in America', 'kit/kit.css', 'the main color', 'the main colo\u0075r'], // written so that the check does not find it here
  ['a shuffle has favorites', 'kit/test/parts', 'equally often', 'kit/dice.js', '[roll(seed, i), x]', '[roll(seed), x]'],
  // Sittings, and going around
  ['a missed question does not come back', 'kit/test/state', 'a missed question comes back at the end', 'kit/sitting.js', 'steps: returns ?', 'steps: false ?'],
  ['a missed question comes back for ever', 'kit/test/state', 'comes back twice, not for ever', 'kit/sitting.js', 'times < BACK_AT_MOST', 'true'],
  ['a second tap changes the answer', 'kit/test/state', 'a second tap changes nothing', 'kit/sitting.js', "if (isSettled(s) || kind.does === 'read')", "if (kind.does === 'read')"],
  ['Next does not wait for an answer', 'kit/test/state', 'Next waits for an answer', 'kit/sitting.js', "if (s.result || (kind.does !== 'read' && !isSettled(s)))", 'if (s.result)'],
  ['“Show answer” costs nothing', 'kit/test/state', 'counts as a miss', 'kit/sitting.js', "if (what === 'show') return settle(s, progress, kind, false,", "if (what === 'show') return settle(s, progress, kind, true,"],
  ['a second try counts as right the first time', 'kit/test/state', 'a missed question comes back at the end', 'kit/sitting.js', "!step.back && m !== 'read'", "m !== 'read'"],
  ['a wrong pair costs nothing', 'kit/test/state', 'a wrong pair brings back', 'kit/sitting.js', 'answered(p, shown.pairs.find((y) => y.id === x).key, false, today)', 'p'],
  ['a card says it was known before it was turned', 'kit/test/state', 'a card has to be turned', 'kit/sitting.js', "kind.does === 'flip' && now.turned)", "kind.does === 'flip')"],
  ['a test that went wrong opens the unit', 'kit/test/state', 'or by its test', 'kit/sitting.js', 'marks: passed ? s.marks : []', 'marks: s.marks'],
  ['a unit stays closed after its test', 'kit/test/state', 'or by its test', 'kit/course.js', ' || app.units[i].lessons.some((l) => l.id in progress.done);', ';'],
  ['today begins with new words', 'kit/test/state', 'today: first what is due', 'kit/state.js', "today.due.length ? start(app, { ...state, dayPlan: today }, 'review', seed) : ", ''],
  ['a card is asked that the course no longer has', 'kit/test/state', 'today: first what is due', 'kit/course.js', 'due(progress.srs, today).filter(app.knows)', 'due(progress.srs, today)'],
  ['starting over does not ask', 'kit/test/state', 'starting over asks first', 'kit/state.js', 'over: (_, s, { at }) => (s.sure ?', 'over: (_, s, { at }) => (true ?'],
  ['a page that is not there is opened', 'kit/test/state', 'actions that mean nothing', 'kit/state.js', '(isPlace(app, placeOf(id)) ? go(s, placeOf(id)) : s)', 'go(s, placeOf(id))'],
  ['a lesson that was left in the middle is lost', 'kit/test/state', 'left in the middle', 'kit/state.js', '{ ...rest, paused: sitting, place: HOME, trail: [] }', '{ ...rest, place: HOME, trail: [] }'],
  ['a new version comes in the middle of a lesson', 'kit/test/state', 'a new version may come in', 'kit/state.js', '!state.sitting && !state.typed && !state.sure', '!state.typed && !state.sure'],
  ['a setting takes any value', 'kit/test/state', 'only to what they can be', 'kit/settings.js', 'return choice ? { ...settings, [setting.id]: choice[0] } : settings;', 'return setting ? { ...settings, [setting.id]: id.slice(at + 1) } : settings;'],
  ['a word is said before its answer', 'kit/test/state', 'what is said aloud', 'kit/state.js', '(now.settings.aloud && !shown.sayLater)', 'now.settings.aloud'],
  // The thin edges
  ['a copy that could not be read is written over', 'kit/test/edges', 'is never written over', 'kit/cloud.js', 'const snap = await doc.get();', 'const snap = await doc.get().catch(() => null);'],
  ['the other device’s progress is written over', 'kit/test/edges', 'two devices end up', 'kit/cloud.js', 'if (snap?.exists) take(JSON.parse(JSON.stringify(snap.data())));', ''],
  ['a backup of another app is taken', 'kit/test/edges', 'a file that is no backup', 'kit/backup.js', 'if (parsed.app && parsed.app !== app.id)', 'if (false)'],
  ['a full storage stops the app', 'kit/test/edges', 'no storage, a full one', 'kit/store.js', 'try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }', 'storage.setItem(key, JSON.stringify(value)); return true;'],
  ['a new version takes over while a lesson is open', 'kit/test/edges', 'waits while a lesson is open', 'kit/updates.js', 'if (calm) waiting?', 'waiting?'],
  ['the first visit loads twice', 'kit/test/edges', 'the very first visit', 'kit/updates.js', 'if (first) first = false; else reload();', 'reload();'],
  ['a phone with its keyboard open looks like one on its side', 'kit/test/edges', 'a phone held upright stays upright', 'kit/frame.js', ' && !(typing && height < full * 0.8 && width < 560)', ''],
  // What is on the screen
  ['what you type becomes part of the page', 'kit/test/view', 'what someone types', 'kit/html.js', "String(text).replace(/[&<>\"']/g, (c) => MARKS[c])", 'String(text)'],
  ['the page says which answer is right before you choose', 'kit/test/view', 'the answer is not given away', 'kit/view.js', "const how = now.ok === null ? '' : o.id === s.right", 'const how = o.id === s.right'],
  ['the kit speaks of paint in an app that weaves', 'kit/test/view', 'counted in the words of the app', 'kit/view.js', '${esc(app.becomes)}.', 'painted.'],
  ['two buttons for the same sound', 'kit/test/view', 'has one button for it', 'kit/view.js', " && !tapsOf(s.hero ?? '').some(([what]) => what === 'say')", ''],
  ['a word that is still too wide stays like that', 'kit/test/parts', 'smaller until its place holds it', 'kit/pages.js', 'seen >= 1 || !rounds', 'seen >= 1 || rounds < ROUNDS'],
  ['a button to hear it on a device without a voice', 'kit/test/parts', 'text for the screen', 'kit/parts.js', '(ctx.voice ?', '(true ?'],
  ['a button that says the answer', 'kit/test/view', 'hearing the word would give the answer away', 'kit/view.js', 'state.voice && (settled || !s.sayLater)', 'state.voice'],
  // The contract
  ['a question without its right answer is accepted', 'kit/test/contract', 'a question that can not be answered', 'kit/contract.js', 's.options.some((o) => o.id === s.right) ? []', 'true ? []'],
  ['“null” on a screen is accepted', 'kit/test/contract', 'what must not be on a screen', 'kit/contract.js', '/\\b(null|undefined|NaN)\\b|\\[object/', '/\\[object/'],
  ['a button that leads nowhere is accepted', 'kit/test/contract', 'leads nowhere', 'kit/contract.js', "pages.ids.includes(place.id ?? '') ? []", 'true ? []'],
  ['an app that drops unknown fields is accepted', 'kit/test/contract', 'a save that loses something', 'kit/contract.js', '...(same(odd.later, { a: 1 }) ? [] :', '...(true ? [] :'],
  ['a picture that never changes is accepted', 'kit/test/contract', 'a picture that does not move', 'kit/contract.js', "...(html === app.picture(ctx, more) ? ['the picture stays the same when words are learned'] : [])", ''],
  ['a name that a small phone has no room for is accepted', 'kit/test/contract', 'leads nowhere is found', 'kit/contract.js', '(app.tabs.length > 1 ? 6 : 9)', '99'],
  ['an app that is not frozen is accepted', 'kit/test/contract', 'an app that is not frozen', 'kit/contract.js', 'if (!Object.isFrozen(x)) return [`${at} is not frozen`];', ''],
  // The look
  ['a page that is called like a piece gets its looks', 'kit/test/look', 'the checks themselves', 'kit/tools/css.mjs', 'export const nameFaults = (css, names) => {', 'export const nameFaults = (css, names) => { return [];'],
  ['the fonts carry a sign that is never shown', 'kit/test/fonts', 'every character that the app can show, and no other', 'kit/tools/make-fonts.mjs', 'c > 31 &&', 'c > 32 &&'],
  ['a font without a space, so that each device has lines of another height', 'kit/test/fonts', 'every font has the space', 'fonts/fonts.css', 'unicode-range: U+20', 'unicode-range: U+21'],
  ['small print', 'kit/test/look', 'no text under 13 px', 'kit/kit.css', 'font-size: 0.875rem', 'font-size: 0.75rem'],
  // The site and the offline copy
  ['the offline copy is out of date', 'kit/test/site', 'sw.js is up to date', 'kit/kit.css', '--gap:', '--gap-:'],
  ['a half fetched version is kept', 'kit/test/site', 'when a file is missing', 'kit/tools/worker.js', 'if (!res.ok || res.redirected) throw new Error(`${file}: ${res.status}`);', ''],
  ['a mix of two versions is kept', 'kit/test/site', 'not the one of this version', 'kit/tools/worker.js', 'if (!(await markOf(await res.clone().arrayBuffer())).startsWith(mark)) throw new Error(`${file}: not the file of version ${VERSION}`);', ''],
  ['old versions pile up', 'kit/test/site', 'throws away its own earlier copies', 'kit/tools/worker.js', 'names.filter((n) => n.startsWith(PREFIX) && n !== NAME)', '[]'],
  ['the copies of the other apps are thrown away', 'kit/test/site', 'nothing of the other apps', 'kit/tools/worker.js', 'n.startsWith(PREFIX) && ', ''],
  ['the worker does not wait to be asked', 'kit/test/site', 'only when the page says so', 'kit/tools/worker.js', "self.addEventListener('install', (e) => {", "self.addEventListener('install', (e) => { self.skipWaiting();"],
  ['the server of the checks hangs up on a browser that says nothing', 'kit/test/site', 'keeps its connections open', 'kit/tools/serve.mjs', '{ keepAliveTimeout: 0 }, ', ''],
  ['a changed kit goes unnoticed', 'kit/test/site', 'the list of the kit sees', 'kit/tools/manifest.mjs', 'said.files[p] !== now.files[p]', 'false'],
  ['the copy for claude.ai asks for what it does not have', 'kit/test/site', 'the copy for claude.ai', 'kit/tools/make-artifact.mjs', ".replace(ONLY_OUTSIDE, '')", ''],
  // In a real browser: what the walker sees
  ['the writing does not shrink to its place', 'walk 320x568', 'needs', 'kit/start.js', 'const LEAST = 0.45,', 'const LEAST = 1.6,'],
  ['the app hides behind the keyboard of an iPhone', 'flow', 'keeps to the part of the window', 'kit/start.js', 'Math.round(v?.height ?? innerHeight)', 'Math.round(innerHeight)'],
  ['the app does not follow when an iPhone moves the page up', 'flow', 'keeps to the part of the window', 'kit/start.js', "transform: v?.offsetTop ? `translateY(${Math.round(v.offsetTop)}px)` : ''", "transform: ''"],
  ['the cross in the look-up does nothing', 'flow', 'one tap empties the field', 'kit/start.js', ' clear: emptied,', ''],
  ['the writing keeps its size when the tray under it grows', 'walk 320x568', 'runs out of', 'kit/start.js', 'if (id === fitted && boxes.every(holds)) return;', 'if (id === fitted) return;'],
  ['the last line of a sign lies on its border', 'walk 1280x720', 'too near the border', 'kit/start.js', " && (!e.matches('.sign, .tip') || clear(e))", ''],
  ['the mark lies on the words of its answer', 'walk 320x568', 'a mark lies on the words', 'kit/kit.css', 'top: calc(var(--mark) / -2); right: calc(var(--mark) / -2);', 'top: -4px; right: -4px;'],
  ['half of the mark is under the next answer', 'walk 390x844', 'the mark on', 'kit/kit.css', 'position: absolute; z-index: 1; top: calc(var(--mark) / -2)', 'position: absolute; top: calc(var(--mark) / -2)'],
  ['a long word is not held in its button', 'walk 320x568', 'touches the edge', 'kit/start.js', "'.top h1, .what, ", "'.top h1, "],
  ['a button gets narrower than its words', 'walk 667x375 wider', 'needs', 'kit/kit.css', '.quiet { flex: none; min-height: 48px; min-width: 48px;', '.quiet { max-width: 90px; min-height: 48px; min-width: 48px;'],
  ['the tabs stay while you type', 'walk 320x568', 'typing', 'kit/kit.css', '.keys :is(.top, .tabs, .hint)', '.keys .hint'],
  ['the app lies under the notch', 'walk 393x852', 'under the edge', 'kit/kit.css', 'padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);', ''],
  ['the pages are cut for a larger window', 'walk 320x568', 'runs out of', 'kit/start.js', 'return pagesOf(boxes, gap, room);', 'return pagesOf(boxes, gap, room + 90);'],
  ['a button is small to tap', 'walk 390x844', 'is small to tap', 'kit/kit.css', '.round {', '.round { max-width: 30px;'],
  ['the answer moves what was just read', 'walk 390x844', 'moves with the answer', 'kit/kit.css', 'min-height: 80px; }', 'min-height: 0; }'],
  ['a button lies under another', 'walk 390x844', 'is under', 'kit/kit.css', '.answers {', '.answers { margin-top: -90px;'],
  ['a text touches the edge of its button', 'walk 667x375', 'touches the edge', 'kit/kit.css', '.side .cell { padding-inline: 4px; font-size: 1rem; }', '.side .cell { padding-inline: 0; }'],
  ['text that is hard to read', 'walk 390x844', 'is hard to read', 'kit/kit.css', '.page-mark {', '.page-mark { opacity: 1; color: #d0d0d0 !important;'],
  // In a real browser: what a person does
  ['a reload loses your place', 'flow', 'a reload in the middle of a lesson', 'kit/start.js', 'if (spot(state) !== spot(was)) stash(); else later = setTimeout(stash, 400);', ''],
  ['Back leaves the app', 'flow', 'the Back of the phone', 'kit/start.js', 'if (deep() && !guarded) guarded =', 'if (false) guarded ='],
  ['Escape does nothing', 'flow', 'the keyboard alone', 'kit/start.js', "else if (deep()) act({ do: 'back' });", ''],
  ['a worker is asked for inside claude.ai', 'flow', 'inside claude.ai', 'kit/start.js', 'if (!claude) updates.start();', 'updates.start();'],
  ['a closed frame stops the app', 'flow', 'in a frame that may only run scripts', 'kit/updates.js', 'try { return globalThis.navigator?.serviceWorker ?? null; } catch { return null; }', 'return globalThis.navigator?.serviceWorker ?? null;'],
  ['a page without storage stops', 'flow', 'without any storage', 'kit/store.js', '(() => { try { return globalThis.localStorage; } catch { return null; } })()', 'globalThis.localStorage'],
  ['the new version comes in while you answer', 'flow', 'waits until the lesson is over', 'kit/start.js', "updates.calm(isCalm(state));\n    const text", 'updates.calm(true);\n    const text'],
  ['nothing is kept for the next visit', 'flow', 'is there after a reload', 'kit/start.js', 'store.write(key, now.kept);', ''],
];
const AT_ONCE = 3, BROWSERS = 2;

const ROOT = process.cwd(), SKIPPED = ['node_modules', '.git', 'scripts/source', 'scripts/__pycache__'];
const run = (cwd, args) => new Promise((done) => {
  const p = spawn(process.execPath, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, SAY: '500', SHOTS: '' } }), out = [];
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
  p.on('close', (code) => done({ passed: code === 0, said: Buffer.concat(out).toString() }));
});
/** Runs the check that watches, and gives what it complains about. */
const complaints = async (cwd, watcher, named) => {
  const [who, ...how] = watcher.split(' ');
  if (who === 'walk') { const { said } = await run(cwd, ['kit/tools/walk.mjs', ...how, 'light']); return said.split('\n').filter((l) => /^ {2}\S/.test(l)).map((l) => l.trim()); }
  if (who === 'flow') { const { said } = await run(cwd, ['kit/tools/flows.mjs', named]); return said.split('\n').filter((l) => l.startsWith('WRONG')).map((l) => l.slice(5).trim()); }
  const { said } = await run(cwd, ['--test', '--test-reporter=tap', `${who}.test.mjs`]);
  return [...said.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map((m) => m[1]);
};
const inBrowser = ([, watcher]) => /^(walk|flow)/.test(watcher);
const check = async (cwd, [what, watcher, named, file, code, instead]) => {
  const text = await readFile(join(ROOT, file), 'utf8').catch(() => ''), at = text.indexOf(code);
  if (at < 0) return [false, `moved       ${what} (${file})`];
  await writeFile(join(cwd, file), text.slice(0, at) + instead + text.slice(at + code.length));
  const found = await complaints(cwd, watcher, named);
  await writeFile(join(cwd, file), text);
  const by = found.find((f) => f.includes(named));
  return by ? [true, `caught      ${what}: "${by.slice(0, 110)}"`] : [false, `NOT CAUGHT  ${what} (${watcher}, "${named}")${found.length ? `, though it says "${found[0].slice(0, 110)}"` : ''}`];
};

const own = join(ROOT, 'test/guards.mjs'), all = [...GUARDS, ...(existsSync(own) ? (await import(own)).default : [])], words = process.argv.slice(2);
const list = all.filter((g) => !words.length || words.some((w) => g[0].includes(w) || g[1].includes(w) || g[3].includes(w))), dir = await mkdtemp(join(tmpdir(), 'kit-guards-')), began = Date.now();
const copy = async (name) => {
  const to = join(dir, name);
  await cp(ROOT, to, { recursive: true, filter: (from) => !SKIPPED.includes(relative(ROOT, from)) });
  await symlink(join(ROOT, 'node_modules'), join(to, 'node_modules'));
  return to;
};
try {
  const copies = await Promise.all(Array.from({ length: AT_ONCE }, (_, i) => copy(`copy${i}`))), said = [];
  const whole = await run(copies[0], ['--test', '--test-reporter=tap', ...new Set(list.filter((g) => !inBrowser(g)).map(([, w]) => `${w}.test.mjs`))]);
  if (list.some((g) => !inBrowser(g)) && !whole.passed) throw new Error(`the tests fail as they are: ${[...whole.said.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map((m) => m[1]).join('; ')}`);
  const through = (guards, places) => { const left = guards.values(); return Promise.all(places.map(async (cwd) => { for (const guard of left) { const [ok, line] = await check(cwd, guard); said.push(ok); console.log(line); } })); };
  await through(list.filter((g) => !inBrowser(g)), copies);
  await through(list.filter(inBrowser), copies.slice(0, BROWSERS));
  const bad = said.filter((ok) => !ok).length;
  console.log(`${said.length - bad} of ${list.length} guards are watched, ${Math.round((Date.now() - began) / 1000)} s.`);
  process.exitCode = bad || !list.length ? 1 : 0;
} finally { await rm(dir, { recursive: true, force: true }); }
