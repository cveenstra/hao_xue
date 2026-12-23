// What a learner has done, as plain data. This is the shape that the Hebrew and the Khmer
// app have always kept, with one field added (days):
//
//   { xp, done: { id: times }, srs: { key: { box, due, miss, seen } },
//     days: { '2026-12-23': points }, streak: { count, last }, today: { date, xp }, savedAt }
//
// `days` has every day with something finished. `streak` and `today` say the same in the
// old way, so an older copy of an app can still read a newer save. A field that is not
// known here is kept as it is. `since` is there after starting over: a time in milliseconds.
// Pure: today's date is always given.
import { addDays, daysBetween, graded, isDay, WAITS } from './spacing.js';

export const blank = () => ({ xp: 0, streak: { count: 0, last: null }, today: { date: null, xp: 0 }, days: {}, done: {}, srs: {}, savedAt: 0 });
const isMap = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
const amount = (x) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? x : 0);
const mapOf = (x, f) => Object.fromEntries(Object.entries(isMap(x) ? x : {}).flatMap(([k, v]) => { const y = f(v, k); return y === undefined ? [] : [[k, y]]; }));

/** Days in a row that end on `last`. */
const run = (days, last) => { const back = (n) => (n < 9999 && addDays(last, -n) in days ? back(n + 1) : n); return last ? back(0) : 0; };
const spelled = (p) => {
  const last = Object.keys(p.days).toSorted().at(-1) ?? null;
  return { ...p, streak: { ...p.streak, count: run(p.days, last), last }, today: { ...p.today, date: last, xp: last ? p.days[last] : 0 } };
};
const card = (c) => (isMap(c) ? { ...c, box: Math.min(Math.max(Math.round(amount(c.box)), 1), WAITS.length), due: isDay(c.due) ? c.due : '2000-01-01', miss: amount(c.miss), seen: amount(c.seen) } : undefined);

/** Reads any save: an old one, a damaged one, one from a newer version. */
export const tidy = (x) => {
  const from = isMap(x) ? x : {}, streak = isMap(from.streak) ? from.streak : {}, today = isMap(from.today) ? from.today : {};
  const row = isDay(streak.last) ? Array.from({ length: Math.min(Math.max(Math.round(amount(streak.count)), 1), 3660) }, (_, i) => [addDays(streak.last, -i), 0]) : [];
  const kept = mapOf(from.days, (v, day) => (isDay(day) ? amount(v) : undefined)), day = isDay(today.date) && (amount(today.xp) || today.date in kept) ? { [today.date]: Math.max(amount(today.xp), kept[today.date] ?? 0) } : {};
  return spelled({
    ...blank(), ...from, xp: amount(from.xp), streak, today, days: { ...Object.fromEntries(row), ...kept, ...day },
    done: mapOf(from.done, (v) => (v === true ? 1 : amount(v) || undefined)), srs: mapOf(from.srs, card), savedAt: amount(from.savedAt),
  });
};

// ---------- Joining two copies ----------
/** The same data always gives the same text, whatever order its fields came in. */
export const textOf = (x) => (Array.isArray(x) ? `[${x.map(textOf).join()}]` : isMap(x) ? `{${Object.keys(x).toSorted().map((k) => `${JSON.stringify(k)}:${textOf(x[k])}`).join()}}` : JSON.stringify(x) ?? 'null');
const RANK = [(x) => x === null || x === undefined, (x) => typeof x === 'boolean', (x) => typeof x === 'number', (x) => typeof x === 'string', Array.isArray, isMap];
const rank = (x) => RANK.findIndex((is) => is(x));
const most = (a, b) => Math.max(a, b);
const greater = (a, b) => (textOf(a) >= textOf(b) ? a : b);
const keysOf = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])];
const eachKey = (a, b, f) => Object.fromEntries(keysOf(a, b).map((k) => [k, k in a && k in b ? f(a[k], b[k], k) : k in a ? a[k] : b[k]]));
/** Joins two values nobody here knows: the larger number, the later text, every entry of a list or a map. */
export const joined = (a, b) => {
  if (rank(a) !== rank(b)) return rank(a) > rank(b) ? a : b;
  if (typeof a === 'number') return Math.max(a, b);
  if (isMap(a)) return eachKey(a, b, joined);
  if (Array.isArray(a)) return textOf(a) === textOf(b) ? a : [...new Map([...a, ...b].map((x) => [textOf(x), x])).entries()].toSorted(([s], [t]) => (s < t ? -1 : 1)).map(([, x]) => x);
  return greater(a, b);
};
/** Of two copies of a card, the one that was asked more; then the one that waits longer. */
const FIELDS = ['seen', 'due', 'box', 'miss'];
const further = (a, b) => FIELDS.map((k) => (a[k] === b[k] ? 0 : a[k] > b[k] ? 1 : -1)).find(Boolean) ?? 0;
const oneCard = (a, b) => { const best = further(a, b) >= 0 ? a : b; return { ...joined(a, b), ...Object.fromEntries(FIELDS.map((k) => [k, best[k]])) }; };

/**
 * Two copies of a learner's progress in one. The order does not matter, twice is the same as
 * once, and nothing is lost. Only starting over takes something away: a copy from before it
 * does not come back.
 */
export const join = (a, b) => {
  const [p, q] = [tidy(a), tidy(b)], [from, to] = [amount(p.since), amount(q.since)];
  if (from !== to) return from > to ? p : q;
  return spelled({ ...joined(p, q), xp: Math.max(p.xp, q.xp), days: eachKey(p.days, q.days, most), done: eachKey(p.done, q.done, most), srs: eachKey(p.srs, q.srs, oneCard), savedAt: Math.max(p.savedAt, q.savedAt) });
};

// ---------- What happens to it ----------
/** After starting over: nothing learned, and a mark that older copies do not count. */
export const startedOver = (at) => ({ ...blank(), since: at });
/** After one answer about one card. */
export const answered = (p, key, ok, today) => ({ ...p, srs: { ...p.srs, [key]: graded(p.srs[key], ok, today) } });
/** After a sitting: its points, and what it finished. */
export const finished = (p, { xp, marks = [] }, today) => spelled({
  ...p, xp: p.xp + xp, days: { ...p.days, [today]: (p.days[today] ?? 0) + xp }, done: marks.reduce((done, id) => ({ ...done, [id]: (done[id] ?? 0) + 1 }), p.done),
});
/** Days in a row, up to today or yesterday. */
export const streakOn = (p, today) => (p.streak.last && daysBetween(p.streak.last, today) <= 1 ? p.streak.count : 0);
export const pointsOn = (p, today) => p.days[today] ?? 0;
