// What an app gives to the kit, and the check that it is all there.
//
// The kit knows nothing about any language. An app is ONE FROZEN OBJECT. The kit draws it,
// fits every screen to the window, keeps the learner's progress and brings back what was
// missed. `checkApp(app)` gives a list of plain sentences, one for each thing that is
// wrong; an empty list means the app is accepted. Pure: no page, no clock, no network.
//
//   App
//     id        'ivrit'                    for file names and caches
//     name      'Ivrit'                    shown to people
//     purpose   'Hebrew in small steps.'   one short line
//     writing   { lang: 'he', dir: 'rtl', voice: ['he', 'iw'], rate: 0.85, aloud: false }
//                 voice: how a voice's language may start. rate: its normal speed. aloud: whether new words are said by themselves at first
//     ground    { day: '#ffffff', night: '#0b1f5e' }                the color behind the page, for the phone's own bars
//     praise    ['Yofi!', ...]             said after a right answer
//     saved     { key, settingsKey, unpack, pack }    where progress is kept (see progress.js for its shape)
//                 unpack(kept) → { progress, settings }   pack({ progress, settings }, kept) → what is kept
//                 settingsKey is null when the settings are kept inside `key`
//     settings  [Setting]                  the app's own; light and dark, and the speed of speech, are the kit's
//     tabs      [{ id, name, icon, sheet }]    its own sections, between Course and Words: one with a name of up to 9 letters, or two of up to 6
//     more      [{ sheet, id?, name, icon }]   pages opened from the More menu
//     units     [{ id, name, line, script, lessons: [{ id, name, keys }] }]    keys: the cards a lesson teaches
//     words     { list: [{ id, key, script: [..], reading: [..], meaning: [..] }], fold: { script, reading },
//                 row(ctx, id) → { script, reading, meaning } }   the look-up; HTML for one line of results
//     knows     (key) → true | false       whether the course still has the card
//     label     (ctx, key) → HTML          a card in one word, for the list of what comes back
//     kinds     { name: Kind }             every kind of step
//     sittings  { lesson, test, practice, review, cards, ... }      each a Maker
//     sheets    { word, ... }              each a Pages
//     picture   (ctx, standings) → HTML    the picture of progress; every unit in it can be tapped.
//                 It fills its place, whose size it can ask for with cqw and cqh, and leaves 44 px for each unit.
//                 On Backup and Start over it is there once more, smaller, and can not be tapped.
//     becomes   'painted'                  what a word becomes in that picture when it is learned; it ends the line "3 new words painted."
//     art       (ctx, standing, was) → HTML    one unit of that picture; was: its share before this sitting
//     cheer     (ctx, what) → HTML         the picture at the end of a sitting that belongs to no unit; what: 'review', 'letters/g1'
//     links     (path) → { do, id } | null     what an old link like 'lesson/u1-1' opens
//
//   ctx         { settings, progress, today: '2026-12-23', voice: true | false }
//   Place       { sheet: 'unit', id: 'u4' }, written 'unit/u4' in a button
//   Setting     { id, name, note?, start, choices: [[value, name], ...] }
//   Maker       { ids: [...], make(ctx, id, seed) → Sitting }     review gets a list of card keys as its id
//   Sitting     { name, steps: [Step], marks: [ids that are done at the end], base: points for finishing,
//                 again: true when a missed step comes back at the end, need?: right answers a test asks for, up: Place }
//   Step        { kind, key, ... }     plain data. key: the card it asks about, or null when nothing is asked
//   Kind        { does, show(step, ctx) → Shown, check?(step, given, ctx) → { ok, note? } }
//     does        read    a page to read
//                 choose  one of two to five
//                 type    write the answer             needs check(step, text)
//                 build   put tiles in order           needs check(step, [tile ids])
//                 match   find the pairs
//                 flip    a card: look, turn, say if you knew it
//                 draw    follow the strokes with a finger
//   Shown       { ask, hero, note?, say?, sayLater?, aloud? }     ask: one short line. hero: HTML, the big writing.
//                 note: HTML, a small line under it. say: text for the device's voice. aloud: say it at once.
//                 sayLater: true when hearing it would give the answer away; then it is said only after the answer.
//                 What is inside class="later" in the hero stays unpainted until the answer is given.
//                 A question that is only heard has the button in its hero: hear(text) of kit/parts.js.
//                 The kit sets --fit on the page: 1 is normal, and it is as large as the room allows. Use it for sizes.
//     choose      + options: [{ id, html, say? }], right: id, big?: true for options that are single signs
//     type        + right: text, hint: text
//     build       + tiles: [{ id, html, under, hint, say? }], right: [ids]     under: a small line, how it is read ('' for none); hint: what it means
//     match       + pairs: [{ id, key, left, right, say? }]
//     draw        + strokes: [[[x, y], ...], ...] in a box of 100 by 100, base?: the height of the line, shapes?: SVG paths
//     gloss?      { [id]: HTML }     what a tapped part of the hero means (a button with do "gloss")
//   Pages       { ids: [...], show(ctx, id) → Sheet }     ids: [''] when there is only one
//   Sheet       { title, say?, parts: [HTML], main?, also?, prev?, next?, up? }
//                 parts: the kit puts as many on a page as fit. class="cell" on a part lets several share a row.
//                 class="grow" on the first part gives it the room that is left, and --fit, the size of its writing.
//                 class="heading" (an h2) or class="lead" on a part keeps it on the page of the part after it.
//                 say: text for the device's voice, behind a button in the top line
//                 main, also: buttons { do, id, name, icon? }. prev, next, up: Places
//   Standing    { id, name, open, done, learned, total, share }     share: 0 to 1. open: false while the units before it are not done
//
// For its HTML an app has kit/parts.js (the sign, writing in running text, rows, cells, meters,
// sentences whose words can be tapped) and kit/html.js. Its colors, its fonts and the height of
// a line of its script are tokens: the list is at the top of kit/kit.css, with what each is for.
import { tapsOf, wordsOf } from './html.js';
import { ICONS } from './icons.js';
import { blank } from './progress.js';
import { indexOf, search } from './search.js';
import { shareOf, standings } from './course.js';
import { DOES, OWN_SHEETS, OWN_TABS } from './names.js';

export { DOES, OWN_SHEETS, OWN_TABS };

// ---------- Small checks. Each gives sentences ----------
const EMOJI = /(?![©®™])\p{Extended_Pictographic}/u, SLIPS = /\b(null|undefined|NaN)\b|\[object/;
const VOID = new Set(['br', 'img', 'input', 'hr', 'meta', 'link', 'source', 'wbr']);
/** The first tag that is not closed, or null. */
export const openTag = (html) => {
  const left = [...html.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)].reduce((open, [, close, name, , self]) => {
    if (typeof open === 'string' || self || VOID.has(name)) return open;
    if (!close) return [...open, name];
    return open.at(-1) === name ? open.slice(0, -1) : `</${name}>`;
  }, []);
  return typeof left === 'string' ? left : left.length ? `<${left.at(-1)}>` : null;
};
/** What is wrong with a piece of HTML that people will see. */
export const htmlFaults = (html, at) => {
  if (typeof html !== 'string') return [`${at} is ${html === null ? 'null' : typeof html}, not text`];
  const text = wordsOf(html.replace(/<[^>]*>/g, (tag) => ` ${[...tag.matchAll(/(?:aria-label|title|alt|placeholder)="([^"]*)"/g)].map(([, said]) => said).join(' ')} `)), slip = text.match(SLIPS), emoji = text.match(EMOJI), open = openTag(html);
  return [slip && `${at} shows "${slip[0]}": ${text.slice(0, 60)}`, emoji && `${at} shows an emoji, ${emoji[0]}`, open && `${at} has a tag that does not match: ${open}`].filter(Boolean);
};
const textFault = (x, at) => (typeof x === 'string' && x.trim() ? htmlFaults(x, at) : [`${at} is missing`]);
const twice = (list) => list.filter((x, i) => list.indexOf(x) !== i);
const uniqueFault = (list, at) => { const d = twice(list); return d.length ? [`${at}: "${d[0]}" is there twice`] : []; };
const frozenFault = (x, at) => {
  if (!x || typeof x !== 'object' || x instanceof RegExp) return [];
  if (!Object.isFrozen(x)) return [`${at} is not frozen`];
  return Object.entries(x).reduce((found, [k, v]) => (found.length ? found : frozenFault(v, `${at}.${k}`)), []);
};
const isFunction = (f, at) => (typeof f === 'function' ? [] : [`${at} has to be a function`]);
const isList = (x, at) => (Array.isArray(x) && x.length ? [] : [`${at} has to be a list with something in it`]);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const tried = (f, at) => { try { return f(); } catch (e) { return [`${at} stops with "${e.message}"`]; } };

// ---------- One step ----------
const graded = (does) => does !== 'read';
/** A tap in a step can only say something, or show what a part of it means. */
const heroTaps = (s, at) => tapsOf(s.hero ?? '').flatMap(([what, id]) => (what === 'say' ? [] : what !== 'gloss' ? [`${at}: a button in the hero does "${what}"; there it can only do "say" or "gloss"`] : s.gloss?.[id] ? htmlFaults(s.gloss[id], `${at}: gloss ${id}`) : [`${at}: there is no gloss for ${id}`]));
/** What is wrong with a step as it is shown. */
export const stepFaults = (app, step, ctx, at) => {
  const kind = app.kinds[step.kind], here = `${at}, ${step.kind}`;
  if (!kind) return [`${at} has a step of the kind "${step.kind}", and the app has no such kind`];
  if (!same(step, JSON.parse(JSON.stringify(step)))) return [`${here}: a step has to be plain data`];
  if (kind.does !== 'read' && kind.does !== 'match' && !step.key) return [`${here}: the step asks something and has no key, so a miss could not come back`];
  const s = kind.show(step, ctx);
  const common = [
    ...textFault(s.ask, `${here}: ask`), ...(kind.does === 'match' || kind.does === 'build' ? [] : textFault(s.hero, `${here}: hero`)),
    ...heroTaps(s, here), ...(s.note ? htmlFaults(s.note, `${here}: note`) : []), ...(s.say === undefined || (typeof s.say === 'string' && s.say) ? [] : [`${here}: say has to be text`]), ...(s.aloud && s.sayLater ? [`${here}: it can not be said at once and only after the answer`] : []),
    ...(graded(kind.does) && !['match', 'draw'].includes(kind.does) && !/class="[^"]*\blater\b/.test(s.hero ?? '') ? [`${here}: the answer is never painted in (nothing in the hero has class "later")`] : []),
  ];
  const own = {
    read: () => [],
    choose: () => [
      ...(s.options.length < 2 || s.options.length > 5 ? [`${here}: ${s.options.length} options`] : []),
      ...uniqueFault(s.options.map((o) => o.id), `${here}: options`), ...uniqueFault(s.options.map((o) => wordsOf(o.html)), `${here}: options`),
      ...(s.options.some((o) => o.id === s.right) ? [] : [`${here}: the right answer, ${s.right}, is not among the options`]),
      ...s.options.flatMap((o) => textFault(o.html, `${here}: option ${o.id}`)),
    ],
    type: () => [...textFault(s.right, `${here}: right`), ...textFault(s.hint, `${here}: hint`), ...(kind.check(step, s.right, ctx).ok ? [] : [`${here}: its own answer, ${s.right}, does not count as right`]), ...(kind.check(step, '', ctx).ok ? [`${here}: an empty answer counts as right`] : [])],
    build: () => [
      ...textFault(s.hero, `${here}: hero`), ...uniqueFault(s.tiles.map((t) => t.id), `${here}: tiles`), ...s.tiles.flatMap((t) => [...textFault(t.html, `${here}: tile ${t.id}`), ...textFault(t.hint, `${here}: the hint of tile ${t.id}`), ...htmlFaults(t.under, `${here}: under tile ${t.id}`)]),
      ...(s.right.every((id) => s.tiles.some((t) => t.id === id)) ? [] : [`${here}: the answer needs a tile that is not there`]),
      ...uniqueFault(s.right, `${here}: the answer`), ...(kind.check(step, s.right, ctx).ok ? [] : [`${here}: its own answer does not count as right`]), ...(kind.check(step, [], ctx).ok ? [`${here}: an empty answer counts as right`] : []),
    ],
    match: () => [
      ...(s.pairs.length < 2 || s.pairs.length > 5 ? [`${here}: ${s.pairs.length} pairs`] : []), ...uniqueFault(s.pairs.map((p) => p.id), `${here}: pairs`),
      ...uniqueFault(s.pairs.map((p) => wordsOf(p.left)), `${here}: the left side`), ...uniqueFault(s.pairs.map((p) => wordsOf(p.right)), `${here}: the right side`),
      ...s.pairs.flatMap((p) => [...textFault(p.left, `${here}: pair ${p.id}`), ...textFault(p.right, `${here}: pair ${p.id}`), ...(p.key ? [] : [`${here}: pair ${p.id} has no key`])]),
    ],
    flip: () => [],
    draw: () => (Array.isArray(s.strokes) && s.strokes.length && s.strokes.every((line) => line.length > 1 && line.every(([x, y]) => x >= 0 && x <= 100 && y >= 0 && y <= 100)) ? [] : [`${here}: strokes have to be lines of two or more points in a box of 100 by 100`]),
  }[kind.does];
  return [...common, ...own()];
};

/** What is wrong with a sitting: its steps, and that the same seed gives the same one. */
const sittingFaults = (app, maker, id, ctx, at) => tried(() => {
  const made = maker.make(ctx, id, 1);
  return [
    ...(same(made, maker.make(ctx, id, 1)) ? [] : [`${at}: the same seed gives two different sittings`]),
    ...textFault(made.name, `${at}: name`), ...(made.steps.length ? [] : [`${at} has no steps`]), ...(Number.isInteger(made.base) && made.base >= 0 ? [] : [`${at}: base has to be a number of points`]),
    ...placeFault(app, made.up, `${at}: up`), ...(Array.isArray(made.marks) ? [] : [`${at}: marks has to be a list`]),
    ...(made.need === undefined || (made.need > 0 && made.need <= made.steps.length) ? [] : [`${at} asks for ${made.need} right answers and has ${made.steps.length} steps`]),
    ...made.steps.flatMap((step, i) => tried(() => stepFaults(app, step, ctx, at), `${at}, step ${i + 1} (${step.kind})`)),
  ];
}, at);

// ---------- Places, buttons and sheets ----------
const placeFault = (app, place, at) => {
  if (!place?.sheet) return [`${at} leads nowhere`];
  if (OWN_SHEETS.includes(place.sheet)) return place.sheet === 'unit' && !app.units.some((u) => u.id === place.id) ? [`${at} leads to a unit that is not there, ${place.id}`] : [];
  const pages = app.sheets[place.sheet];
  return !pages ? [`${at} leads to a sheet that is not there, ${place.sheet}`] : pages.ids.includes(place.id ?? '') ? [] : [`${at} leads to ${place.sheet}/${place.id}, which is not there`];
};
const DOES_HERE = ['go', 'start', 'say', 'set', 'tab'];
const tapFault = (app, [what, id], at) => {
  if (!DOES_HERE.includes(what)) return [`${at} has a button that does "${what}", which the kit does not know`];
  const [name, ...rest] = (id ?? '').split('/'), of = rest.join('/');
  if (what === 'go') return placeFault(app, { sheet: name, id: of }, `${at}: a button`);
  if (what === 'start') return app.sittings[name]?.ids.includes(of) ? [] : [`${at}: a button starts ${id}, which is not there`];
  return [];
};
const sheetFaults = (app, name, id, ctx) => {
  const at = `sheet ${name}${id ? `/${id}` : ''}`;
  return tried(() => {
    const s = app.sheets[name].show(ctx, id), buttons = [s.main, ...(s.also ?? [])].filter(Boolean);
    return [
      ...textFault(s.title, `${at}: title`), ...isList(s.parts, `${at}: parts`), ...(s.say === undefined || (typeof s.say === 'string' && s.say) ? [] : [`${at}: say has to be text`]), ...((s.parts ?? []).slice(1).some((p) => /^<[^>]*class="[^"]*\bgrow\b/.test(p)) ? [`${at}: only the first part can have the class "grow"`] : []), ...(s.parts ?? []).flatMap((p) => [...textFault(p, at), ...tapsOf(p).flatMap((t) => tapFault(app, t, at))]),
      ...buttons.flatMap((b) => [...textFault(b.name, `${at}: a button`), ...tapFault(app, [b.do, b.id], at)]),
      ...['prev', 'next', 'up'].filter((k) => s[k]).flatMap((k) => placeFault(app, s[k], `${at}: ${k}`)),
    ];
  }, at);
};

// ---------- The whole app ----------
const TEXTS = ['id', 'name', 'purpose', 'becomes'];
const shapeFaults = (app) => [
  ...TEXTS.flatMap((k) => textFault(app[k], k)),
  ...['lang', 'dir'].flatMap((k) => textFault(app.writing?.[k], `writing.${k}`)), ...isList(app.writing?.voice, 'writing.voice'),
  ...['day', 'night'].flatMap((k) => (/^#[0-9a-f]{6}$/.test(app.ground?.[k]) ? [] : [`ground.${k} has to be a color like #0b1f5e`])),
  ...isList(app.praise, 'praise'), ...textFault(app.saved?.key, 'saved.key'), ...isFunction(app.saved?.unpack, 'saved.unpack'), ...isFunction(app.saved?.pack, 'saved.pack'),
  ...['units', 'tabs', 'more'].flatMap((k) => isList(app[k], k)), ...isList(app.words?.list, 'words.list'), ...['script', 'reading'].flatMap((k) => isFunction(app.words?.fold?.[k], `words.fold.${k}`)), ...isFunction(app.words?.row, 'words.row'),
  ...['picture', 'art', 'cheer', 'knows', 'label', 'links'].flatMap((k) => isFunction(app[k], k)), ...(app.writing?.rate > 0 && app.writing.rate <= 2 ? [] : ['writing.rate has to be a speed between 0 and 2']), ...(typeof app.writing?.aloud === 'boolean' ? [] : ['writing.aloud has to be true or false']), ...(Array.isArray(app.settings) ? [] : ['settings has to be a list']),
  ...['lesson', 'test', 'practice', 'review', 'cards'].flatMap((k) => isFunction(app.sittings?.[k]?.make, `sittings.${k}.make`)), ...isFunction(app.sheets?.word?.show, 'sheets.word.show'),
  ...Object.entries(app.kinds ?? { }).flatMap(([name, k]) => [...(DOES.includes(k.does) ? [] : [`kinds.${name}.does is "${k.does}"; it has to be one of ${DOES.join(', ')}`]), ...isFunction(k.show, `kinds.${name}.show`), ...(['type', 'build'].includes(k.does) ? isFunction(k.check, `kinds.${name}.check`) : [])]),
];
const linkFaults = (app) => [
  ...uniqueFault([...OWN_TABS, ...app.tabs.map((t) => t.id)], 'tabs'), ...(app.tabs.length > 2 ? ['an app has one or two tabs of its own; more do not fit on a phone'] : []),
  ...app.tabs.flatMap((t) => [...textFault(t.name, `tab ${t.id}`), ...(t.name?.length > (app.tabs.length > 1 ? 6 : 9) ? [`tab ${t.id}: "${t.name}" is too long for a small phone; ${app.tabs.length > 1 ? 'with two tabs, 6 letters' : '9 letters'} at most`] : []), ...(ICONS[t.icon] ? [] : [`tab ${t.id} asks for an icon that the kit does not have, ${t.icon}`]), ...placeFault(app, { sheet: t.sheet }, `tab ${t.id}`)]),
  ...app.more.flatMap((m) => [...textFault(m.name, `more: ${m.sheet}`), ...(ICONS[m.icon] ? [] : [`more: ${m.sheet} asks for an icon that the kit does not have, ${m.icon}`]), ...placeFault(app, m, `more: ${m.sheet}`)]),
  ...Object.keys(app.sheets).filter((k) => OWN_SHEETS.includes(k)).map((k) => `the kit draws the sheet "${k}" by itself`),
];
const settingFaults = (app) => app.settings.flatMap((s) => [...textFault(s.name, `setting ${s.id}`), ...(s.choices?.length > 1 && s.choices.some(([v]) => v === s.start) ? [] : [`setting ${s.id} starts as ${s.start}, which is not one of its choices`]), ...(['theme', 'speed'].includes(s.id) ? [`the kit has its own setting "${s.id}"`] : [])]);
const courseFaults = (app) => {
  const lessons = app.units.flatMap((u) => u.lessons), ids = (name) => app.sittings[name].ids;
  return [
    ...uniqueFault(app.units.map((u) => u.id), 'units'), ...uniqueFault(lessons.map((l) => l.id), 'lessons'),
    ...app.units.flatMap((u) => [...textFault(u.name, `unit ${u.id}: name`), ...textFault(u.line, `unit ${u.id}: line`), ...textFault(u.script, `unit ${u.id}: script`), ...isList(u.lessons, `unit ${u.id}: lessons`)]),
    ...lessons.flatMap((l) => [...textFault(l.name, `lesson ${l.id}: name`), ...isList(l.keys, `lesson ${l.id}: keys`)]),
    ...(same(ids('lesson'), lessons.map((l) => l.id)) ? [] : ['sittings.lesson.ids has to list every lesson, in order']),
    ...['test', 'practice'].flatMap((k) => (same(ids(k), app.units.map((u) => u.id)) ? [] : [`sittings.${k}.ids has to list every unit, in order`])),
  ];
};
/** Every word is found by its script, its reading and its first meaning. */
const wordFaults = (app) => {
  const { list, fold } = app.words, index = indexOf(list, fold), pages = app.sheets.word, stride = Math.max(1, Math.floor(list.length / 120));
  return [
    ...uniqueFault(list.map((w) => w.id), 'words'), ...(list.every((w) => pages.ids.includes(w.id)) ? [] : ['every word in the look-up needs a card: sheets.word.ids misses one']),
    ...list.filter((_, i) => i % stride === 0).flatMap((w) => ['script', 'reading', 'meaning'].flatMap((by) => (!w[by].length || w[by].some((t) => typeof t !== 'string') ? [`word ${w.id} has no ${by}`]
      : search(index, w[by][0], fold).some((x) => x.id === w.id) ? [] : [`the look-up does not find ${w.id} by its ${by}, ${w[by][0]}`]))),
  ];
};
const savedFaults = (app) => {
  const { unpack, pack } = app.saved, start = Object.fromEntries(app.settings.map((s) => [s.id, s.start]));
  const kept = pack({ progress: { ...blank(), xp: 42, done: { [app.units[0].lessons[0].id]: 1 }, srs: { [app.units[0].lessons[0].keys[0]]: { box: 3, due: '2026-12-23', miss: 1, seen: 4 } } }, settings: start }, {});
  const again = unpack(kept), odd = pack(unpack({ ...kept, later: { a: 1 } }), { ...kept, later: { a: 1 } });
  return [
    ...(again.progress.xp === 42 && same(Object.keys(again.progress.done ?? {}), [app.units[0].lessons[0].id]) && Object.values(again.progress.srs ?? {})[0]?.box === 3 ? [] : ['saved: what is packed does not come back the same']),
    ...(same(odd.later, { a: 1 }) ? [] : ['saved: a field that the app does not know is lost']), ...(tried(() => { unpack({}); return []; }, 'saved.unpack of an empty save')),
  ];
};
const pictureFaults = (app, ctx) => {
  const now = standings(app, ctx.progress), more = now.map((s) => ({ ...s, learned: s.total, share: 1 })), html = app.picture(ctx, now), ids = tapsOf(html).map(([, id]) => id);
  return [
    ...htmlFaults(html, 'picture'), ...app.units.filter((u) => !ids.includes(`unit/${u.id}`)).map((u) => `the picture has no way to unit ${u.id}`), ...tapsOf(html).flatMap((t) => tapFault(app, t, 'picture')),
    ...(html === app.picture(ctx, more) ? ['the picture stays the same when words are learned'] : []), ...now.flatMap((s) => htmlFaults(app.art(ctx, s, 0), `art of ${s.id}`)),
    ...(app.art(ctx, now[0], 0) === app.art(ctx, more[0], 0) ? ['the art of a unit stays the same when its words are learned'] : []), ...textFault(app.cheer(ctx, 'review'), 'cheer'),
    ...app.units.flatMap((u) => u.lessons.flatMap((l) => l.keys)).filter((_, i) => i % 9 === 0).flatMap((k) => [...(app.knows(k) ? [] : [`the app teaches ${k} and does not know it`]), ...textFault(app.label(ctx, k), `label of ${k}`)]), ...(app.knows('no:such-card') ? ['knows says yes to a card that is not there'] : []),
  ];
};

/** The two ways to look at an app that is checked: with a voice and nothing learned, and the other way round. */
export const samples = (app) => {
  const settings = Object.fromEntries(app.settings.map((s) => [s.id, s.start])), other = Object.fromEntries(app.settings.map((s) => [s.id, s.choices.find(([v]) => v !== s.start)[0]])), today = '2026-12-23';
  const keys = app.units.flatMap((u) => u.lessons.flatMap((l) => l.keys)), srs = Object.fromEntries(keys.filter((_, i) => i % 3 === 0).map((k, i) => [k, { box: (i % 7) + 1, due: today, miss: i % 2, seen: 3 }]));
  return [{ settings, today, voice: true, progress: blank() }, { settings: other, today, voice: false, progress: { ...blank(), xp: 120, srs, done: { [app.units[0].lessons[0].id]: 1 } } }];
};

/** What is wrong with an app, in plain sentences. Nothing wrong: an empty list. */
export const checkApp = (app) => {
  const early = [...shapeFaults(app), ...frozenFault(app, 'app')];
  if (early.length) return early;
  const [fresh, used] = samples(app), keys = Object.keys(used.progress.srs).slice(0, 14);
  const sittings = Object.entries(app.sittings).flatMap(([name, maker]) => (name === 'review' ? [[maker, keys, 'review']] : maker.ids.map((id) => [maker, id, `${name}/${id}`])));
  return [
    ...linkFaults(app), ...settingFaults(app), ...tried(() => courseFaults(app), 'units'), ...tried(() => wordFaults(app), 'words'), ...tried(() => savedFaults(app), 'saved'), ...tried(() => pictureFaults(app, used), 'picture'),
    ...[fresh, used].flatMap((ctx) => [
      ...sittings.flatMap(([maker, id, at]) => sittingFaults(app, maker, id, ctx, at)),
      ...Object.entries(app.sheets).flatMap(([name, pages]) => pages.ids.flatMap((id) => sheetFaults(app, name, id, ctx))),
      ...app.words.list.slice(0, 40).flatMap((w) => tried(() => { const r = app.words.row(ctx, w.id); return ['script', 'reading', 'meaning'].flatMap((k) => textFault(r[k], `row ${w.id}: ${k}`)); }, `row ${w.id}`)),
    ]),
    ...(shareOf(used.progress, app.units[0].lessons[0]) > 0 ? [] : ['a learned word does not count']),
  ].filter((x, i, all) => all.indexOf(x) === i);
};
