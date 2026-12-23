// Going around, sittings from start to finish, and what stays afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextLesson, standings } from '../course.js';
import { blank } from '../progress.js';
import { stepOf } from '../sitting.js';
import { begin, isCalm, kindOf, next, openPart, plan, saved, shownOf, toSay } from '../state.js';
import { changed, TOY } from './toy.mjs';

const DAY = '2026-12-23';
const fresh = (more = {}) => begin(TOY, { kept: {}, today: DAY, ...more });
const act = (state, ...actions) => actions.reduce((s, a) => next(TOY, s, typeof a === 'string' ? { do: a, seed: 5 } : { seed: 5, ...a }), state);
/** Answers the step on the screen, right or wrong, whatever kind it is. */
const reply = (state, well = true) => {
  const kind = kindOf(TOY, state), s = kind.does === 'read' ? null : shownOf(TOY, state);
  return {
    read: () => state,
    choose: () => act(state, { do: 'pick', id: well ? s.right : s.options.find((o) => o.id !== s.right).id }),
    type: () => act(state, { do: 'text', text: well ? s.right : 'zzz' }, 'check'),
    build: () => act(state, ...(well ? s.right : [s.right[0]]).map((id) => ({ do: 'tile', id })), 'check'),
    match: () => act(state, ...(well ? [] : [{ do: 'pair', id: `left/${s.pairs[0].id}` }, { do: 'pair', id: `right/${s.pairs[1].id}` }]), ...s.pairs.flatMap((p) => [{ do: 'pair', id: `left/${p.id}` }, { do: 'pair', id: `right/${p.id}` }])),
    flip: () => act(state, 'turn', { do: 'knew', id: well ? 'yes' : 'no' }),
    draw: () => act(state, ...s.strokes.map((line) => ({ do: 'stroke', line }))),
  }[kind.does]();
};
/** Plays to the end. `well(step, i)` says which answers are right. */
const play = (state, well = () => true) => (state.sitting && !state.sitting.result ? play(act(reply(state, well(stepOf(state.sitting), state.sitting.i)), 'on'), well) : state);

test('a lesson from the start to the end is saved', () => {
  const s = play(act(fresh(), { do: 'start', id: 'today' }));
  assert.equal(s.sitting.what, 'lesson/a1');
  assert.deepEqual(s.progress.done, { a1: 1 });
  assert.deepEqual([s.sitting.result.asked, s.sitting.result.right, s.sitting.result.missed], [7, 7, []]);
  assert.deepEqual(Object.keys(s.progress.srs), ['item:one', 'item:two', 'item:three']);
  assert.ok(Object.values(s.progress.srs).every((c) => c.box === 2 && c.due === '2026-12-24'), 'each word comes back tomorrow');
  assert.equal(s.progress.xp, 17);
  assert.equal(s.progress.streak.count, 1);
  const out = act(s, 'on');
  assert.equal(out.sitting, null);
  assert.deepEqual([out.place.sheet, out.place.id], ['unit', 'a']);
});
test('a missed question comes back at the end, and the word is due the same day until it is right', () => {
  const start = act(fresh(), { do: 'start', id: 'lesson/a1' }), long = start.sitting.steps.length;
  const missed = act(reply(act(start, 'on'), false), 'on');
  assert.equal(missed.sitting.steps.length, long + 1);
  assert.deepEqual(missed.progress.srs['item:one'], { box: 1, due: DAY, miss: 1, seen: 1 });
  const s = play(missed);
  assert.equal(s.sitting.steps.at(-1).back, 1);
  assert.deepEqual(s.sitting.result.missed, ['item:one']);
  assert.equal(s.sitting.result.right, 6);
  assert.equal(s.progress.srs['item:one'].box, 2);
});
test('a question that is missed again and again comes back twice, not for ever', () => {
  const s = play(act(fresh(), { do: 'start', id: 'lesson/a1' }), (step) => step.key !== 'item:two');
  assert.equal(s.sitting.steps.filter((x) => x.key === 'item:two' && x.back).length, 4, 'two questions, twice each');
  assert.equal(s.progress.srs['item:two'].box, 1);
  assert.deepEqual(plan(TOY, act(s, 'leave')).due, ['item:two'], 'and it is first in the next sitting');
});
test('“Show answer” counts as a miss, and does not look like a mistake', () => {
  const s = act(fresh(), { do: 'start', id: 'lesson/a1' }, 'on', 'show');
  assert.deepEqual([s.sitting.now.ok, s.sitting.now.shown, s.sitting.now.picked], [false, true, null]);
  assert.equal(s.sitting.marked.at(-1), 'shown');
  assert.equal(s.progress.srs['item:one'].miss, 1);
});
test('Next waits for an answer, and a second tap changes nothing', () => {
  const s = act(fresh(), { do: 'start', id: 'lesson/a1' }, 'on');
  assert.deepEqual(act(s, 'on'), s);
  const wrong = reply(s, false), again = act(wrong, { do: 'pick', id: shownOf(TOY, s).right });
  assert.deepEqual(again.sitting, wrong.sitting);
  assert.deepEqual(again.progress, wrong.progress);
});
test('a wrong pair brings back both words, and the pairs can still be finished', () => {
  const at = play(act(fresh(), { do: 'start', id: 'lesson/a1' }), () => true).sitting.steps.findIndex((x) => x.kind === 'match');
  const to = (s) => (s.sitting.i === at ? s : to(act(reply(s), 'on')));
  const s = reply(to(act(fresh(), { do: 'start', id: 'lesson/a1' })), false);
  assert.deepEqual([s.sitting.now.ok, s.sitting.now.slips], [false, 1]);
  assert.deepEqual([s.progress.srs['item:one'].box, s.progress.srs['item:two'].box, s.progress.srs['item:three'].box], [1, 1, 2]);
});
test('every kind of step can be answered', () => {
  const s = play(act(fresh(), { do: 'start', id: 'practice/a' }));
  assert.ok(s.sitting.result.passed);
  assert.equal(s.sitting.result.right, s.sitting.result.asked);
  const cards = play(act(fresh(), { do: 'start', id: 'cards/unit:a' }), (step) => step.key !== 'item:six');
  assert.deepEqual(cards.sitting.result.missed, ['item:six']);
});
test('a card has to be turned before you say if you knew it', () => {
  const s = act(fresh(), { do: 'start', id: 'cards/unit:a' });
  assert.equal(act(s, { do: 'knew', id: 'yes' }).sitting.now.ok, null);
  assert.equal(act(s, 'turn', { do: 'knew', id: 'yes' }).sitting.now.ok, true);
});

test('a unit opens when the one before is done, or by its test: five of six here', () => {
  const s = fresh();
  assert.deepEqual(standings(TOY, s.progress).map((u) => u.open), [true, false]);
  const failed = play(act(s, { do: 'start', id: 'test/b' }), (_, i) => i > 1);
  assert.deepEqual([failed.sitting.result.passed, failed.sitting.result.right, failed.progress.done], [false, 4, {}]);
  assert.equal(failed.sitting.steps.length, 6, 'in a test nothing comes back');
  const passed = play(act(failed, 'leave', { do: 'start', id: 'test/b' }), (_, i) => i > 0);
  assert.deepEqual([passed.sitting.result.passed, passed.progress.done], [true, { b1: 1, b2: 1 }]);
  assert.deepEqual(standings(TOY, passed.progress).map((u) => [u.open, u.done, u.learned]), [[true, false, 0], [true, true, 5]]);
  assert.equal(nextLesson(TOY, passed.progress).id, 'a1', 'the next new lesson is still the first one not done');
});
test('today: first what is due, then the next new lesson', () => {
  const due = Object.fromEntries(['one', 'two'].map((w) => [`item:${w}`, { box: 2, due: DAY, miss: 0, seen: 2 }]));
  const s = fresh({ kept: { ...blank(), done: { a1: 1 }, srs: { ...due, 'item:gone': { box: 1, due: DAY, miss: 3, seen: 3 } } } });
  assert.deepEqual([plan(TOY, s).due, plan(TOY, s).then], [['item:one', 'item:two'], 'lesson/a2']);
  const review = act(s, { do: 'start', id: 'today' });
  assert.deepEqual([review.sitting.what, review.sitting.steps.length], ['review', 2]);
  const lesson = act(play(review), 'on');
  assert.equal(lesson.sitting.what, 'lesson/a2');
  assert.equal(act(play(lesson), 'on').sitting, null);
});
test('when everything is done, today is a practice of the unit that needs it most', () => {
  const s = fresh({ kept: { ...blank(), done: { a1: 1, a2: 1, b1: 1, b2: 1 }, srs: { 'item:red': { box: 1, due: '2027-01-05', miss: 1, seen: 1 } } } });
  assert.equal(plan(TOY, s).then, 'practice/b');
});

test('Back goes where you came from, and Escape in a lesson keeps what was answered', () => {
  const s = act(fresh(), { do: 'tab', id: 'words' }, { do: 'go', id: 'word/red' }, { do: 'go', id: 'word/blue' });
  assert.deepEqual([act(s, 'back').place.id, act(s, 'back', 'back').place.sheet, act(s, 'back', 'back', 'back').place.sheet], ['red', 'words', 'today']);
  const left = act(reply(act(fresh(), { do: 'start', id: 'lesson/a1' }, 'on')), 'back');
  assert.equal(left.sitting, null);
  assert.equal(left.progress.srs['item:one'].seen, 1);
  assert.deepEqual(left.progress.done, {});
  const looked = act(fresh(), { do: 'go', id: 'word/red' }, { do: 'start', id: 'lesson/a1' }, 'back');
  assert.deepEqual([looked.sitting, looked.paused, looked.place.id, looked.trail.length], [null, null, 'red', 1], 'nothing was done yet: you are where you were');
});
test('from the page of a tab, Back leads to today', () => {
  const s = act(fresh(), { do: 'tab', id: 'unit/a' });
  assert.equal(act(s, 'back').place.sheet, 'today');
  assert.equal(act(fresh(), { do: 'tab', id: 'unit/b' }, 'back').place.sheet, 'units', 'another unit has the list above it');
});
test('pages turn one by one, and after the last comes the neighbor', () => {
  const s = act(fresh(), { do: 'go', id: 'unit/a' }), pages = [[0, 1], [2, 3], [4]], beside = { next: { sheet: 'unit', id: 'b' } };
  const second = act(s, { do: 'page', by: 1, pages, beside });
  assert.equal(second.place.part, 2);
  assert.equal(act(second, { do: 'page', by: 1, pages, beside }).place.part, 4);
  assert.deepEqual(act(second, { do: 'page', by: 1, pages, beside }, { do: 'page', by: 1, pages, beside }).place, { sheet: 'unit', id: 'b', part: 0 });
  assert.equal(act(s, { do: 'page', by: -1, pages, beside }).place.part, 0, 'before the first there is nothing');
  assert.equal(act(s, { do: 'page', by: -1, pages, beside: { prev: { sheet: 'unit', id: 'b' } } }).place.part, 'last');
});
test('starting over asks first', () => {
  const s = play(act(fresh(), { do: 'start', id: 'lesson/a1' }));
  const asked = act(s, 'leave', { do: 'go', id: 'over' }, 'over');
  assert.ok(asked.sure);
  assert.equal(asked.progress.xp, 17);
  assert.equal(act(asked, 'keep', 'keep').progress.xp, 17);
  assert.equal(act(asked, 'back', { do: 'go', id: 'over' }).sure, false, 'going away takes the question back');
  assert.deepEqual(act(asked, { do: 'over', at: 99 }).progress, { ...blank(), since: 99 });
});
test('settings change one at a time, and only to what they can be', () => {
  const s = act(fresh(), { do: 'set', id: 'theme/dark' }, { do: 'set', id: 'big/true' }, { do: 'set', id: 'theme/pink' }, { do: 'set', id: 'nothing/1' });
  assert.deepEqual([s.settings.theme, s.settings.big, s.settings.speed], ['dark', true, 'normal']);
  assert.equal(fresh({ settings: { theme: 'pink', kept: 1 } }).settings.theme, 'auto');
  assert.equal(fresh({ settings: { theme: 'pink', kept: 1 } }).settings.kept, 1);
});
test('a reload in the middle of a lesson comes back to the same question', () => {
  const s = act(reply(act(fresh(), { do: 'start', id: 'lesson/a1' }, 'on')), 'on'), kept = JSON.parse(JSON.stringify(saved(TOY, s, {})));
  const again = begin(TOY, { kept: kept.kept, settings: kept.settings, today: DAY, open: JSON.parse(JSON.stringify(openPart(s))) });
  assert.deepEqual(again, s);
});
test('a copy that arrives in the middle of a lesson is joined, and the lesson goes on', () => {
  const s = act(fresh(), { do: 'start', id: 'lesson/a1' }, 'on'), joined = act(s, { do: 'join', kept: { ...blank(), xp: 300, done: { b1: 2 } } });
  assert.deepEqual([joined.progress.xp, joined.progress.done, joined.sitting], [300, { b1: 2 }, s.sitting]);
});
test('actions that mean nothing here change nothing', () => {
  const s = fresh();
  for (const a of ['on', 'check', 'show', 'leave', 'dance', { do: 'pick', id: 'x' }, { do: 'start', id: 'lesson/none' }, { do: 'start', id: 'nothing/x' }, { do: 'go', id: 'nothing' }, { do: 'go', id: 'word/none' }, { do: 'tab', id: 'unit/none' }]) assert.deepEqual(act(s, a), s, JSON.stringify(a));
});
test('the day can change while the app is open', () => { assert.equal(act(fresh(), { do: 'back', today: '2026-12-24' }).today, '2026-12-24'); });
test('a lesson that was left in the middle can be gone on with, from the same question', () => {
  const s = act(reply(act(fresh(), { do: 'start', id: 'lesson/a1' }, 'on')), 'on'), left = act(s, 'back');
  assert.deepEqual([left.sitting, left.paused, left.place.sheet], [null, s.sitting, 'today']);
  assert.deepEqual(act(left, { do: 'start', id: 'lesson/a1' }).sitting, s.sitting);
  assert.equal(act(left, { do: 'start', id: 'lesson/a1' }).paused, null);
  assert.equal(act(left, { do: 'start', id: 'lesson/a2' }).sitting.i, 0, 'another one starts anew');
  assert.equal(act(fresh(), { do: 'start', id: 'lesson/a1' }, 'back').paused, null, 'nothing was done, so there is nothing to go on with');
  assert.equal(act(play(s), 'leave').paused, null, 'a finished one is finished');
});
test('what is said aloud: a word to hear at once, or after the answer, and only with a voice', () => {
  const speaks = changed({ kinds: { means: { ...TOY.kinds.means, show: (s) => ({ ...TOY.kinds.means.show(s), say: 'uno', aloud: true }) }, says: { ...TOY.kinds.says, show: (s) => ({ ...TOY.kinds.says.show(s), say: 'due', sayLater: true }) } } });
  const from = (settings, voice = true) => { const s = begin(speaks, { kept: {}, today: DAY, voice, settings }), go = (at, ...a) => a.reduce((x, y) => next(speaks, x, { seed: 5, ...y }), at); return { s, go }; };
  const { s, go } = from({ aloud: false }), word = go(s, { do: 'start', id: 'lesson/a1' }), ask = go(word, { do: 'on' });
  assert.equal(toSay(speaks, s, word), null);
  assert.equal(toSay(speaks, word, ask), 'uno');
  assert.equal(toSay(speaks, ask, go(ask, { do: 'show' })), null, 'not a second time');
  assert.equal(toSay(speaks, word, { ...ask, voice: false }), null);
  const loud = from({ aloud: true }), first = loud.go(loud.s, { do: 'start', id: 'lesson/a1' });
  assert.equal(toSay(speaks, loud.s, first), 'UNO', 'new words are said by themselves when that is wished');
  const later = loud.go(loud.s, { do: 'start', id: 'practice/a' });
  assert.equal(toSay(speaks, loud.s, later), null);
  assert.equal(toSay(speaks, later, loud.go(later, { do: 'show' })), 'due');
});
test('a new version may come in between lessons, not inside one, and not while someone types', () => {
  const s = fresh(), inside = act(s, { do: 'start', id: 'lesson/a1' });
  assert.deepEqual([isCalm(s), isCalm(inside), isCalm(act(inside, 'on', 'back')), isCalm({ ...s, typed: 'r' }), isCalm({ ...s, sure: true })], [true, false, true, false, false]);
});
test('the time of a save is written when something was learned, not when a setting changed', () => {
  const s = act(fresh(), { do: 'set', id: 'theme/dark' });
  assert.equal(saved(TOY, s, { savedAt: 5 }, 0).kept.savedAt, 0);
  assert.equal(saved(TOY, s, {}, 77).kept.savedAt, 77);
  assert.equal(saved(TOY, s, {}, 0).settings.theme, 'dark');
});
