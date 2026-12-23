// Every screen that is worth a look, as states of the app. Pure: the app goes in, and a
// list of { name, state } comes out. The walker shows them one after the other. Of every
// kind of step it takes the real ones with the longest texts, before and after an answer.
import { standings } from '../course.js';
import { wordsOf } from '../html.js';
import { begin, next, shownOf } from '../state.js';
import { view } from '../view.js';

const TODAY = '2026-12-23';
const textOf = (html) => wordsOf(String(html ?? '').replace(/<[^>]*>/g, ' '));
const most = (list, of, n) => list.toSorted((a, b) => of(b) - of(a)).slice(0, n);
const unique = (list, by) => [...new Map(list.map((x) => [by(x), x])).values()];
const act = (app, state, ...actions) => actions.reduce((s, a) => next(app, s, { today: TODAY, seed: 7, at: 1, ...a }), state);

/** Three learners: one who opens the app for the first time, one in the middle, one who has done it all. */
export const learners = (app) => {
  const lessons = app.units.flatMap((u) => u.lessons), half = app.units.slice(0, Math.ceil(app.units.length / 4)).flatMap((u) => u.lessons), days = { '2026-12-19': 30, '2026-12-20': 30, '2026-12-21': 42, '2026-12-22': 31, [TODAY]: 18 };
  const kept = (list, box, extra = {}) => app.saved.pack({ progress: { xp: 12480, days, done: Object.fromEntries(list.map((l) => [l.id, 2])), srs: Object.fromEntries([...new Set(list.flatMap((l) => l.keys))].map((k, i) => [k, { box: box(i), due: i % 4 ? '2027-01-04' : TODAY, miss: i % 5 ? 0 : 3, seen: 6 }])), ...extra }, settings: {} }, {});
  const with_ = (save, voice) => begin(app, { kept: save, settings: null, today: TODAY, voice });
  return { new: begin(app, { today: TODAY, voice: true }), used: with_(kept(half, (i) => (i % 6) + 1), true), done: with_(kept(lessons, () => 6), false) };
};
/** The same learner with the app's own settings the other way round. */
export const otherWay = (app, state) => ({ ...state, settings: { ...state.settings, ...Object.fromEntries(app.settings.map((s) => [s.id, s.choices.find(([v]) => v !== s.start)[0]])) } });

// ---------- Steps ----------
/** Every different step in the app, with the sitting it comes from. */
export const allSteps = (app, state) => unique(Object.entries(app.sittings).flatMap(([name, maker]) => maker.ids.flatMap((id) => {
  const what = `${name}/${id}`, ctx = { settings: state.settings, progress: state.progress, today: state.today, voice: true };
  return maker.make(ctx, id, 1).steps.map((step) => ({ what, step }));
})), ({ step }) => `${step.kind} ${step.key ?? JSON.stringify(step)}`);
const lengthsOf = (s) => ({ ask: textOf(s.ask).length, hero: textOf(s.hero).length, word: Math.max(0, ...textOf(s.hero).split(/\s+/).map((w) => w.length)), options: Math.max(0, ...(s.options ?? []).map((o) => textOf(o.html).length)), sides: Math.max(0, ...(s.pairs ?? []).map((p) => textOf(p.right).length)), tiles: (s.tiles ?? []).map((t) => textOf(t.hint)).join('').length, many: (s.tiles ?? s.options ?? s.pairs ?? s.strokes ?? []).length, note: textOf(s.note).length, gloss: Math.max(0, ...Object.values(s.gloss ?? {}).map((g) => textOf(g).length)) });
/** Of each kind, the steps with the longest text in each part. */
export const longest = (app, state, steps, each) => Object.keys(app.kinds).flatMap((kind) => {
  const mine = steps.filter(({ step }) => step.kind === kind).map((x) => ({ ...x, long: lengthsOf(app.kinds[kind].show(x.step, { settings: state.settings, progress: state.progress, today: state.today, voice: true })) }));
  if (!mine.length) return [];
  const parts = Object.keys(mine[0].long).filter((k) => mine.some((x) => x.long[k]));
  return unique(parts.flatMap((k) => most(mine, (x) => x.long[k] * 1000 + x.long.hero + x.long.options, each)), (x) => JSON.stringify(x.step));
});
const wrongIn = (s) => most(s.options.filter((o) => o.id !== s.right), (o) => textOf(o.html).length, 1)[0].id;
/** What to do on a step to see everything it can look like. */
const waysOf = (does, s) => ({
  read: { '': [] },
  choose: { '': [], right: [{ do: 'pick', id: s.right }], wrong: s.options ? [{ do: 'pick', id: wrongIn(s) }] : [], ...(s.gloss ? { gloss: [{ do: 'gloss', id: most(Object.keys(s.gloss), (k) => textOf(s.gloss[k]).length, 1)[0] }] } : {}) },
  type: { '': [], right: [{ do: 'text', text: s.right }, { do: 'check' }], wrong: [{ do: 'text', text: 'something else' }, { do: 'check' }], shown: [{ do: 'show' }] },
  build: { '': [], hints: [{ do: 'hints' }], all: (s.tiles ?? []).map((t) => ({ do: 'tile', id: t.id })), right: [...(s.tiles ? s.right : []).map((id) => ({ do: 'tile', id })), { do: 'check' }], shown: [{ do: 'hints' }, { do: 'show' }] },
  match: { '': [], held: s.pairs ? [{ do: 'pair', id: `left/${s.pairs[0].id}` }] : [], slip: s.pairs ? [{ do: 'pair', id: `left/${s.pairs[0].id}` }, { do: 'pair', id: `right/${s.pairs[1].id}` }] : [], right: (s.pairs ?? []).flatMap((p) => [{ do: 'pair', id: `left/${p.id}` }, { do: 'pair', id: `right/${p.id}` }]) },
  flip: { '': [], turned: [{ do: 'turn' }], no: [{ do: 'turn' }, { do: 'knew', id: 'no' }] },
  draw: { '': [], slip: [{ do: 'stroke', line: [[1, 1], [2, 2]] }], right: (s.strokes ?? []).map((line) => ({ do: 'stroke', line })), shown: [{ do: 'show' }] },
}[does]);
/** One step in a sitting of a usual length, some steps behind it, and all its looks. */
export const looksOf = (app, state, { what, step }, only = null) => {
  const steps = [...Array.from({ length: 9 }, () => step), step, ...Array.from({ length: 8 }, () => step)], marked = steps.slice(0, 9).map((_, i) => ['right', 'right', 'missed', 'read', 'shown'][i % 5]);
  const at = { ...state, sitting: { what, name: 'A lesson', up: { sheet: 'today' }, marks: [], base: 10, need: null, again: true, steps, i: 9, marked, now: act(app, state, { do: 'start', id: app.units[0].lessons[0].id && `lesson/${app.units[0].lessons[0].id}` }).sitting.now, was: standings(app, state.progress), result: null } };
  return Object.entries(waysOf(app.kinds[step.kind].does, shownOf(app, at))).filter(([way]) => !only || only.includes(way)).map(([way, actions]) => ({ name: `${step.kind} ${step.key ?? ''}${way ? `, ${way}` : ''}`, state: act(app, at, ...actions) }));
};
/** Goes through a whole sitting. `miss(i)` says which steps to get wrong. */
export const through = (app, state, what, miss = () => false) => {
  const begun = act(app, state, { do: 'start', id: what }), most_ = 400;
  const on = (s, n) => {
    if (!s.sitting || s.sitting.result || n > most_) return s;
    const shown = shownOf(app, s), { does } = app.kinds[s.sitting.steps[s.sitting.i].kind], bad = miss(s.sitting.i), ways = waysOf(does, shown);
    return on(act(app, s, ...(does === 'read' ? [] : bad ? ways.wrong ?? ways.no ?? [{ do: 'show' }] : does === 'flip' ? [{ do: 'turn' }, { do: 'knew', id: 'yes' }] : ways.right), { do: 'on' }), n + 1);
  };
  return on(begun, 0);
};

// ---------- Pages ----------
const at = (state, sheet, id = '', more = {}) => ({ ...state, place: { sheet, id, part: 0 }, trail: [{ sheet: 'today', id: '', part: 0 }], ...more });
const weigh = (sheet) => sheet.parts.reduce((n, p) => n + textOf(p).length, 0) + sheet.parts.length * 20;
/** The app's own sheets: all, or the first, the last and the fullest of each. */
const sheetsOf = (app, state, each) => Object.entries(app.sheets).flatMap(([name, pages]) => {
  const ctx = { settings: state.settings, progress: state.progress, today: state.today, voice: state.voice }, title = (id) => textOf(pages.show(ctx, id).title).length;
  const ids = pages.ids.length <= each ? pages.ids : [...new Set([pages.ids[0], pages.ids.at(-1), ...most(pages.ids, (id) => weigh(pages.show(ctx, id)), Math.ceil(each / 2)), ...most(pages.ids, title, Math.ceil(each / 4)), ...pages.ids.filter((_, i) => i % Math.ceil(pages.ids.length / (each / 4)) === 0)])];
  return ids.map((id) => ({ name: `${name}/${id}`, state: at(state, name, id) }));
});
const ownSheets = (app, who, state) => {
  const word = app.words.list[0], look = (text) => at(state, 'words', '', { typed: text });
  return [
    { name: 'today', state: at(state, 'today', '', { trail: [] }) }, { name: 'units', state: at(state, 'units') }, { name: 'more', state: at(state, 'more') }, { name: 'settings', state: at(state, 'settings') },
    ...app.units.map((u) => ({ name: `unit/${u.id}`, state: at(state, 'unit', u.id) })),
    { name: 'words', state: look('') }, { name: 'words, many', state: look('a') }, { name: 'words, one', state: look(word.meaning[0]) }, { name: 'words, by script', state: look(word.script[0]) }, { name: 'words, none', state: look('zzzzqqqq') },
    { name: 'backup', state: at(state, 'backup') }, { name: 'backup, told', state: at(state, 'backup', '', { said: 'Added. You have 1,240 points, 178 finished lessons and 682 cards.' }) },
    { name: 'over', state: at(state, 'over') }, { name: 'over, sure', state: at(state, 'over', '', { sure: true }) }, { name: 'over, done', state: at(state, 'over', '', { said: 'Done. You start from the first lesson.' }) },
  ].map((x) => ({ ...x, name: `${who}: ${x.name}` }));
};
const ends = (app, { new: fresh, used }) => {
  const long = most(app.units, (u) => u.name.length + u.line.length, 1)[0], first = app.units[0].lessons[0].id, other = Object.entries(app.sittings).filter(([name]) => !['lesson', 'test', 'practice', 'review', 'draw'].includes(name)), end = (name, state) => ({ name: `end: ${name}`, state });
  return [
    end('first lesson', through(app, fresh, `lesson/${first}`)), end('lesson with misses', through(app, used, `lesson/${first}`, (i) => i % 2 === 1)), end('test passed', through(app, used, `test/${long.id}`)), end('test not passed', through(app, used, `test/${long.id}`, () => true)),
    end('practice', through(app, used, `practice/${long.id}`)), end('today, then a lesson', through(app, used, 'today', (i) => i % 3 === 1)), ...other.map(([name, maker]) => end(name, through(app, used, `${name}/${maker.ids[0]}`, (i) => i % 4 === 1))),
    { name: 'today, go on', state: act(app, used, { do: 'start', id: `lesson/${most(app.units.flatMap((u) => u.lessons), (l) => l.name.length, 1)[0].id}` }, { do: 'on' }, { do: 'show' }, { do: 'on' }, { do: 'back' }) },
  ];
};

/** All screens for a walk. `each`: how many of each kind of step; `pages`: of each kind of page. */
export const screensOf = (app, { each = 1, pages = 8 } = {}) => {
  const who = learners(app), other = otherWay(app, who.used), steps = longest(app, who.used, allSteps(app, who.used), each);
  return [
    ...Object.entries(who).flatMap(([name, state]) => ownSheets(app, name, state)), ...ends(app, who),
    ...sheetsOf(app, who.used, pages), ...sheetsOf(app, other, Math.ceil(pages / 2)).map((x) => ({ ...x, name: `${x.name}, other settings` })), ...sheetsOf(app, who.new, 1),
    ...steps.flatMap((x) => looksOf(app, who.used, x)), ...longest(app, other, steps, 1).flatMap((x) => looksOf(app, other, x, ['', 'right', 'turned']).map((y) => ({ ...y, name: `${y.name}, other settings` }))),
  ];
};
/** Every page and every question there is, each in the looks that need the most room. */
export const everyScreen = (app) => {
  const { used } = learners(app);
  return [...sheetsOf(app, used, Infinity), ...allSteps(app, used).flatMap((x) => looksOf(app, used, x, ['', 'wrong', 'shown', 'turned', 'slip']))];
};
/** All that stands on those screens, as one text: what the fonts have to be able to show. */
export const shownText = (app) => screensOf(app).map(({ state }) => view(app, state, { shape: 'tall', keys: false, pages: null, cloud: 'off' })).join('').replaceAll('&nbsp;', '\u00a0');
