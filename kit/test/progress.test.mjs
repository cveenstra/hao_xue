// Saved progress: old saves and damaged ones, two copies joined, streaks, and when a card comes back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { roll, seedOf } from '../dice.js';
import { answered, blank, finished, join, joined, pointsOn, startedOver, streakOn, tidy } from '../progress.js';
import { addDays, daysBetween, due, graded, isDay, WAITS } from '../spacing.js';

const DAY = '2026-12-23';
/** What an older version of the apps saved. */
const OLD = { xp: 340, streak: { count: 3, last: '2026-12-22' }, today: { date: '2026-12-22', xp: 25 }, done: { 'u1-1': 2, 'L:g1': 1 }, srs: { 'item:water': { box: 4, due: '2026-12-28', miss: 1, seen: 9 }, 'let:bet': { box: 5, due: '2026-12-01', miss: 0, seen: 6 } }, savedAt: 1766500000000, merged: true };

test('an old save is read without a loss', () => {
  const p = tidy(OLD);
  for (const k of ['xp', 'streak', 'today', 'done', 'srs', 'savedAt', 'merged']) assert.deepEqual(p[k], OLD[k], k);
  assert.deepEqual(p.days, { '2026-12-22': 25, '2026-12-21': 0, '2026-12-20': 0 });
  assert.deepEqual(tidy(p), p, 'reading it again changes nothing');
});
test('fields that nobody here knows are kept, in every place', () => {
  const odd = { ...OLD, plan: { a: [1, 2] }, streak: { ...OLD.streak, best: 9 }, srs: { x: { box: 2, due: DAY, miss: 0, seen: 1, ease: 2.5 } } };
  const p = finished(answered(tidy(odd), 'x', true, DAY), { xp: 5, marks: ['u1-2'] }, DAY);
  assert.deepEqual([p.plan, p.streak.best, p.srs.x.ease], [{ a: [1, 2] }, 9, 2.5]);
});
test('a damaged save does not stop the app', () => {
  for (const bad of [null, undefined, 7, 'x', [], { done: 'x', srs: [1], streak: 3, days: { yesterday: 4 }, xp: 'many' }]) assert.deepEqual(tidy(bad), blank(), JSON.stringify(bad));
  assert.deepEqual(tidy({ srs: { a: { box: 99, due: 'soon', miss: -1 }, b: null } }).srs, { a: { box: 7, due: '2000-01-01', miss: 0, seen: 0 } });
});

// ---------- Joining ----------
const pick = (seed, list) => list[Math.floor(roll(seed) * list.length)], many = (seed, n) => Math.floor(roll(seedOf(seed, 'n')) * (n + 1));
/** A made-up save. Few different values, so that ties come up. */
const save = (seed) => {
  const of = (...n) => seedOf(seed, ...n), days = Array.from({ length: many(of('days'), 6) }, (_, i) => [addDays('2026-12-18', many(of('day', i), 6)), 5 * many(of('xp', i), 3)]);
  const card = (i) => ({ box: 1 + many(of('box', i), 6), due: addDays(DAY, many(of('due', i), 2)), miss: many(of('miss', i), 1), seen: many(of('seen', i), 2), ...(roll(of('odd', i)) < 0.3 ? { ease: many(of('ease', i), 3) } : {}) });
  return {
    xp: many(of('all'), 3) * 100, days: Object.fromEntries(days), done: Object.fromEntries(['a', 'b', 'c'].filter((x) => roll(of(x)) < 0.6).map((x) => [x, 1 + many(of(x, 'times'), 2)])),
    srs: Object.fromEntries(['p', 'q', 'r'].filter((x) => roll(of(x)) < 0.7).map((x) => [x, card(x)])), savedAt: many(of('at'), 4),
    ...(roll(of('over')) < 0.3 ? { since: 1 + many(of('since'), 2) } : {}), ...(roll(of('streak')) < 0.4 ? { streak: { count: 1 + many(of('count'), 4), last: '2026-12-20' } } : {}), ...(roll(of('more')) < 0.5 ? { more: pick(of('kind'), [1, 2, 'x', 'y', true, null, [1, 2], [2, 1], { k: 1 }, { k: 2, l: [3] }]) } : {}),
  };
};
const SAVES = Array.from({ length: 60 }, (_, i) => save(seedOf('save', i)));

test('two copies: the order does not matter', () => { for (const a of SAVES) for (const b of SAVES) assert.deepEqual(join(a, b), join(b, a)); });
test('two copies: twice is the same as once', () => { for (const a of SAVES) { assert.deepEqual(join(a, a), tidy(a)); for (const b of SAVES) { const j = join(a, b); assert.deepEqual(join(j, b), j); assert.deepEqual(join(a, j), j); } } });
test('three copies: in any grouping', () => { SAVES.forEach((a, i) => { const b = SAVES[(i * 7 + 3) % 60], c = SAVES[(i * 11 + 5) % 60]; assert.deepEqual(join(join(a, b), c), join(a, join(b, c))); }); });
test('two copies: nothing is lost', () => {
  for (const a of SAVES) for (const b of SAVES.slice(0, 20)) {
    const j = join(a, b), from = Math.max(a.since ?? 0, b.since ?? 0);
    for (const one of [tidy(a), tidy(b)].filter((x) => (x.since ?? 0) === from)) {
      assert.ok(j.xp >= one.xp && j.savedAt >= one.savedAt);
      for (const [id, n] of Object.entries(one.done)) assert.ok(j.done[id] >= n);
      for (const [d, xp] of Object.entries(one.days)) assert.ok(j.days[d] >= xp);
      for (const [k, c] of Object.entries(one.srs)) { assert.ok(j.srs[k].seen >= c.seen); if ('ease' in c) assert.ok(j.srs[k].ease >= c.ease); }
      if ('more' in one) assert.ok('more' in j);
    }
  }
});
test('starting over stays: an old copy does not bring back what was deleted', () => {
  const old = tidy(OLD), over = startedOver(500), later = answered(over, 'x', true, DAY);
  assert.deepEqual(join(old, later), tidy(later));
  assert.deepEqual(join(later, old), tidy(later));
  assert.deepEqual(join(later, answered(over, 'y', true, DAY)).srs, { x: later.srs.x, y: later.srs.x });
});
test('two copies: of each card, the one that got further', () => {
  const card = (seen, box, day) => ({ srs: { x: { box, due: day, miss: 0, seen } } });
  assert.deepEqual(join(card(5, 1, DAY), card(3, 4, '2027-01-01')).srs.x, { box: 1, due: DAY, miss: 0, seen: 5 }, 'asked more often');
  assert.equal(join(card(3, 2, DAY), card(3, 4, '2027-01-01')).srs.x.box, 4, 'asked as often: the one that waits longer');
});
test('two copies: days in a row are counted over both', () => {
  const phone = finished(finished(tidy({}), { xp: 10 }, '2026-12-20'), { xp: 10 }, '2026-12-22'), desk = finished(finished(tidy({}), { xp: 10 }, '2026-12-21'), { xp: 10 }, DAY);
  assert.deepEqual([streakOn(phone, DAY), streakOn(desk, DAY), streakOn(join(phone, desk), DAY)], [1, 1, 4]);
  assert.equal(join(OLD, finished(tidy({}), { xp: 10 }, DAY)).streak.count, 4, 'an old streak goes on');
});
test('values nobody knows are joined the same way in either order', () => {
  const odd = [1, 5, 'a', 'b', true, false, null, [1, 2], [2, 3], { a: 1 }, { a: 2, b: [1] }, [{ a: 1 }]];
  for (const a of odd) for (const b of odd) { assert.deepEqual(joined(a, b), joined(b, a)); assert.deepEqual(joined(a, a), a); assert.deepEqual(joined(joined(a, b), b), joined(a, b)); }
});

// ---------- Days ----------
test('a sitting adds its points to the day, and the old fields say the same', () => {
  const p = finished(finished(tidy(OLD), { xp: 12, marks: ['u1-1', 'u1-2'] }, DAY), { xp: 3 }, DAY);
  assert.deepEqual([p.xp, pointsOn(p, DAY), p.done['u1-1'], p.done['u1-2']], [355, 15, 3, 1]);
  assert.deepEqual([p.streak, p.today], [{ count: 4, last: DAY }, { date: DAY, xp: 15 }]);
});
test('a streak lives until the day after, and starts again after a gap', () => {
  const p = tidy(OLD);
  assert.deepEqual([streakOn(p, '2026-12-22'), streakOn(p, DAY), streakOn(p, '2026-12-24'), streakOn(blank(), DAY)], [3, 3, 0, 0]);
  assert.equal(finished(p, { xp: 1 }, '2026-12-30').streak.count, 1);
});
test('days are counted by the calendar, over months, years and summer time', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(daysBetween('2026-03-28', '2026-03-30'), 2);
  assert.deepEqual(['2026-02-30', '2026-1-1', '', null].map(isDay), [false, false, false, false]);
});

// ---------- When a card comes back ----------
test('a card that is always right waits longer and longer', () => {
  const days = Array.from({ length: 9 }).reduce(({ card, day, waits }) => { const c = graded(card, true, day); return { card: c, day: c.due, waits: [...waits, daysBetween(day, c.due)] }; }, { card: undefined, day: DAY, waits: [] });
  assert.deepEqual(days.waits, [1, 3, 7, 16, 35, 80, 80, 80, 80]);
});
test('a card goes up once a day, however often it is asked', () => {
  const once = graded(undefined, true, DAY), more = graded(graded(once, true, DAY), true, DAY);
  assert.deepEqual([more.box, more.due, more.seen], [once.box, once.due, 3]);
  const later = { box: 4, due: DAY, miss: 0, seen: 5 }, up = graded(later, true, DAY);
  assert.deepEqual([up.box, graded(up, true, DAY).box], [5, 5]);
});
test('a miss brings a card back the same day', () => { assert.deepEqual(graded({ box: 6, due: DAY, miss: 0, seen: 8 }, false, DAY), { box: 1, due: DAY, miss: 1, seen: 9 }); });
test('no card is ever forgotten: each one that waited long enough is due', () => {
  for (let box = 1; box <= WAITS.length; box += 1) assert.deepEqual(due({ x: { box, due: DAY, miss: 0, seen: 9 } }, DAY), ['x'], `box ${box}`);
  assert.deepEqual(due({ x: { box: 1, due: '2026-12-24', miss: 0, seen: 1 } }, DAY), []);
});
test('due cards: the shakiest first, then the most missed, then the oldest', () => {
  const c = (box, day, miss) => ({ box, due: day, miss, seen: 1 });
  assert.deepEqual(due({ a: c(3, DAY, 0), b: c(1, DAY, 1), d: c(1, DAY, 4), e: c(3, '2026-12-01', 0) }, DAY), ['d', 'b', 'e', 'a']);
});
