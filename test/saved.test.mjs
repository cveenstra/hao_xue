// People have learned with the first version of this app. Its own code (test/old, as it was
// online until December 2026) writes a save here, this app opens it and is used, and the old
// code reads the result again.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { stepOf } from '../kit/sitting.js';
import { addDays } from '../kit/spacing.js';
import { begin, kindOf, next, saved, shownOf } from '../kit/state.js';
import { packFor, unpack } from '../js/saved.js';
import { APP, db } from './app.mjs';

const KEY = 'haoxue.v1', at = (day) => new Date(`${day}T10:00:00`).getTime(), DAY = '2026-12-21';
const shelf = new Map();
globalThis.localStorage = { getItem: (k) => shelf.get(k) ?? null, setItem: (k, v) => { shelf.set(k, String(v)); } };
/** The old app reads its save when its file is loaded, so every start is a new copy of that file. */
const oldApp = async (day, kept = null) => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: at(day) }); if (kept) shelf.set(KEY, JSON.stringify(kept)); else shelf.delete(KEY); return import(`./old/store.js?start=${oldApp.starts = (oldApp.starts ?? 0) + 1}`); };
const onDisk = () => JSON.parse(shelf.get(KEY));

/** A learner who has done two lessons with the old app, with misses, written characters and tones. */
const realSave = async () => {
  const old = await oldApp(DAY), state = old.getState(), words = ['u1l1', 'u1l2'].flatMap((id) => db.lesson[id].words);
  words.forEach((id, i) => { old.recordItem(id, i % 4 === 2 ? 'wrong' : 'right'); old.recordItem(id, i % 5 === 3 ? 'peek' : 'right'); });
  [['你', 0.95], ['好', 0.4], ['好', 0.9]].forEach(([ch, accuracy]) => old.recordChar(ch, accuracy));
  Object.assign(state.tones, { right: 7, wrong: 3 }); Object.assign(state.settings, { trad: true, speed: 0.6 });
  old.addXp(35); old.completeLesson('u1l1', 92); old.completeLesson('u1l2', 80); old.save();
  return onDisk();
};

// ---------- The new app, played without a screen ----------
const act = (state, ...actions) => actions.reduce((s, a) => next(APP, s, { seed: 5, ...a }), state);
const reply = (state, well) => {
  const s = kindOf(APP, state).does === 'read' ? null : shownOf(APP, state);
  return {
    read: () => state, choose: () => act(state, { do: 'pick', id: well ? s.right : s.options.find((o) => o.id !== s.right).id }), type: () => act(state, { do: 'text', text: well ? s.right : 'zzz' }, { do: 'check' }),
    build: () => act(state, ...(well ? s.right : [s.right[0]]).map((id) => ({ do: 'tile', id })), { do: 'check' }), match: () => act(state, ...s.pairs.flatMap((p) => ['left', 'right'].map((side) => ({ do: 'pair', id: `${side}/${p.id}` })))),
    flip: () => act(state, { do: 'turn' }, { do: 'knew', id: well ? 'yes' : 'no' }), draw: () => act(state, ...s.strokes.map((line) => ({ do: 'stroke', line }))),
  }[kindOf(APP, state).does]();
};
const play = (state, well) => (state.sitting && !state.sitting.result ? play(act(reply(state, well(stepOf(state.sitting), state.sitting.i)), { do: 'on' }), well) : state);
const open = (kept, today) => begin(APP, { kept, settings: null, today });
const keep = (state, kept, day) => saved(APP, state, kept, at(day)).kept;

test('a save of the old app: everything in it is there', async () => {
  const kept = await realSave(), { progress, settings } = open(kept, DAY);
  assert.equal(progress.xp, 35);
  assert.deepEqual(progress.streak, { count: 1, last: DAY });
  assert.deepEqual(progress.done, { u1l1: 1, u1l2: 1 });
  assert.deepEqual([settings.trad, settings.speed, settings.pinyin, settings.aloud], [true, 'slow', 'auto', true]);
  for (const [id, c] of Object.entries(kept.items)) { const now = progress.srs[`w:${id}`]; assert.deepEqual([now.box, now.due, now.miss, now.seen], [c.b + 1, c.due, c.w, c.r + c.w], id); }
  assert.deepEqual([progress.srs['c:你'].box, progress.srs['c:好'].box, progress.srs['c:好'].miss], [2, 2, 1]);
});
test('opened and closed again, it is the same save', async () => {
  const kept = await realSave(), again = JSON.parse(JSON.stringify(keep(open(kept, DAY), kept, DAY)));
  const { done, days, cards, settings: { theme, ...settings }, ...same } = again;
  assert.deepEqual({ ...same, settings, savedAt: 0 }, { ...kept, savedAt: 0 }, 'the fields of the old app');
  assert.deepEqual([done, days, cards, theme], [{ u1l1: 1, u1l2: 1 }, { [DAY]: 35 }, {}, 'auto'], 'and what is new');
});
test('used here for a lesson, a review, a character and the tones, the old app can still read it', async () => {
  const kept = await realSave(), day = addDays(DAY, 1), start = open(kept, day);
  const after = ['today', 'lesson/u1l3', 'draw/好', 'tones/drill'].reduce((state, id, n) => { const s = play(act(state, { do: 'start', id }), (step, i) => (i + n) % 6 !== 5); assert.ok(s.sitting?.result, id); return act(s, { do: 'leave' }); }, start);
  const now = JSON.parse(JSON.stringify(keep(after, kept, day)));
  assert.ok(after.progress.xp > 35 && 'u1l3' in after.progress.done);
  assert.ok(Object.keys(now.cards).some((k) => k.startsWith('t:')) && Object.keys(now.cards).some((k) => k.startsWith('s:')), 'cards the old app did not have are in a field of their own');

  const old = await oldApp(day, now), state = old.getState();
  assert.equal(state.xp, after.progress.xp);
  assert.deepEqual([old.liveStreak(), old.todayXp()], [2, after.progress.days[day]]);
  assert.ok(state.lessons.u1l3.done && state.lessons.u1l1.best === 92, 'lessons');
  for (const [key, c] of Object.entries(after.progress.srs).filter(([k]) => /^[wc]:/.test(k))) {
    const was = state[key[0] === 'w' ? 'items' : 'chars'][key.slice(2)];
    assert.deepEqual([was.b, was.due, was.w, was.r], [c.box - 1, c.due, c.miss, c.seen - c.miss], key);
    assert.ok(old.strength(was) >= 0 && old.strength(was) <= 1, key);
  }
  assert.ok(state.chars['好'].traced === 2 && state.chars['好'].acc > 0, 'what the old app alone knew about a character');
  for (const id of Object.keys(kept.items)) assert.ok(state.items[id].r + state.items[id].w >= kept.items[id].r + kept.items[id].w, id);

  // … and goes on with it. What this app has added is still there when it comes back.
  old.recordItem('w1', 'right'); old.recordChar('你', 0.9); old.addXp(10); old.completeLesson('u1l3', 100); old.save();
  const back = open(onDisk(), day).progress;
  assert.equal(back.xp, after.progress.xp + 10);
  assert.deepEqual(Object.keys(back.srs).toSorted(), Object.keys(after.progress.srs).toSorted());
  assert.equal(back.srs['w:w1'].seen, after.progress.srs['w:w1'].seen + 1);
  assert.deepEqual(Object.keys(back.done).toSorted(), Object.keys(after.progress.done).toSorted());
});
test('the old app can join its own copy with one of this app', async () => {
  const kept = await realSave(), day = addDays(DAY, 1), here = JSON.parse(JSON.stringify(keep(act(play(act(open(kept, day), { do: 'start', id: 'lesson/u1l3' }), () => true), { do: 'leave' }), kept, day)));
  const { merge } = await oldApp(day), both = merge(kept, here), other = merge(here, kept);
  for (const x of [both, other]) { assert.equal(x.xp, here.xp); assert.ok(x.lessons.u1l3.done); for (const id of Object.keys(here.items)) assert.ok(x.items[id], id); }
});

// ---------- One by one ----------
const pack = packFor((id) => Boolean(db.lesson[id]));
test('boxes are counted from 0 in the save and from 1 here', () => {
  const kept = { items: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((b) => [`w${b + 1}`, { b, due: DAY, r: b, w: 1, at: 5 }])) }, { progress, settings } = unpack(kept);
  assert.deepEqual(Object.values(progress.srs).map((c) => c.box), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(pack({ progress, settings }, kept).items, kept.items);
});
test('nothing that is not known here is lost, wherever it stands', () => {
  const kept = { v: 1, xp: 5, later: [1, { a: 2 }], items: { w1: { b: 1, due: DAY, r: 1, w: 0, at: 5, mood: 'good' } }, chars: { 好: { b: 0, due: DAY, r: 0, w: 1, acc: 0.5, traced: 4 } }, lessons: { old: { done: true, best: 3, at: 4, stars: 5 }, half: { done: false, best: 1 } }, tones: { right: 1, wrong: 2, fast: 3 }, settings: { trad: true, pinyin: 'never', audio: false, speed: 1, size: 'large' } };
  const state = open(kept, DAY), now = JSON.parse(JSON.stringify(keep(state, kept, DAY)));
  assert.deepEqual([now.later, now.items, now.chars, now.tones, now.settings], [kept.later, kept.items, kept.chars, kept.tones, { ...kept.settings, theme: 'auto' }]);
  assert.deepEqual([now.lessons.old, now.lessons.half], [kept.lessons.old, kept.lessons.half], 'also of a lesson that the course no longer has');
  assert.ok(!('half' in state.progress.done), 'and a lesson that was not finished is not');
});
test('an empty or a damaged save gives an app that works', () => {
  const damaged = { v: 1, items: { w1: null, w2: 5, w3: { b: 'x' } }, daily: 3, streak: [], tones: 1, cards: [], done: 2, settings: 'dark' };
  for (const [kept, first] of [[{}, 'lesson/u1l1'], [{ items: null, chars: 7, lessons: 'x', settings: null }, 'lesson/u1l1'], [damaged, 'review']]) {
    const s = open(kept, DAY), { sitting } = act(s, { do: 'start', id: 'today' });
    assert.ok(sitting.what === first && sitting.steps.length > 0, sitting.what);
    for (const c of Object.values(keep(s, kept, DAY).items)) assert.ok([c.b, c.r, c.w].every(Number.isFinite), JSON.stringify(c));
  }
});
test('what a unit has practiced is kept, and is not a lesson', () => {
  const { progress, settings } = unpack({ lessons: { u1l1: { done: true, best: 9, at: 1 } } }), now = pack({ progress: { ...progress, done: { ...progress.done, 'P:u1': 2 } }, settings }, {});
  assert.deepEqual([now.done, Object.keys(now.lessons)], [{ u1l1: 1, 'P:u1': 2 }, ['u1l1']]);
  assert.deepEqual(unpack(now).progress.done, { u1l1: 1, 'P:u1': 2 });
});
