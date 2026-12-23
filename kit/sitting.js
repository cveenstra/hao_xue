// One sitting: a lesson, a test, a review, a stack of cards. It is plain data, and each
// answer gives a new one. A missed step comes back at the end. Pure.
//
//   { what: 'lesson/u1-1', name, up, marks, base, need, again,     from the app's maker
//     steps, i,                 the steps, and the one on the screen
//     marked: ['right', ...],   how each step before this one went: read, right, missed or shown
//     now,                      the answer in the making (NOW below)
//     was, result }             what was learned before it began; how it ended
import { answered, finished } from './progress.js';
import { follows } from './pen.js';

/** The answer in the making. `ok` is null until the step is settled. */
export const NOW = Object.freeze({ ok: null, shown: false, note: null, picked: null, text: '', tiles: [], hints: false, held: null, paired: [], slips: 0, slip: null, strokes: 0, turned: false, gloss: null });
const BACK_AT_MOST = 2; // times that a missed step comes back in the same sitting
const FOR_RIGHT = 15;   // points for right answers in one sitting, at most

export const begin = (made, what, was) => ({ need: null, ...made, what, was, i: 0, marked: [], now: NOW, result: null });
export const stepOf = (s) => s.steps[s.i];
export const isSettled = (s) => s.now.ok !== null;
const count = (s, how) => s.marked.filter((m) => m === how).length;

/** Settles the step on the screen. A miss is remembered for its card, and the step comes back at the end. */
const settle = (s, progress, kind, ok, { shown = false, note = null, today }) => {
  const step = stepOf(s), times = step.back ?? 0, returns = !ok && s.again && !['match', 'draw'].includes(kind.does) && times < BACK_AT_MOST;
  return {
    sitting: { ...s, now: { ...s.now, ok, shown, note }, marked: [...s.marked, ok ? 'right' : shown ? 'shown' : 'missed'], steps: returns ? [...s.steps, { ...step, back: times + 1 }] : s.steps },
    progress: step.key ? answered(progress, step.key, ok, today) : progress,
  };
};
const only = (s, progress, now) => ({ sitting: { ...s, now: { ...s.now, ...now } }, progress });

/** Two halves that were tapped one after the other. */
const paired = (s, progress, kind, shown, id, today) => {
  const [side, pair] = [id.slice(0, id.indexOf('/')), id.slice(id.indexOf('/') + 1)], { held, paired: done, slips } = s.now;
  if (done.includes(pair)) return only(s, progress, {});
  if (!held || held.side === side) return only(s, progress, { held: { side, id: pair }, slip: null });
  if (held.id !== pair) return only(s, [held.id, pair].reduce((p, x) => answered(p, shown.pairs.find((y) => y.id === x).key, false, today), progress), { held: null, slips: slips + 1, slip: [`${held.side}/${held.id}`, id] });
  const all = [...done, pair], after = only(s, progress, { held: null, paired: all, slip: null });
  return all.length < shown.pairs.length ? after : settle(after.sitting, progress, kind, slips === 0, { today });
};
const drawn = (s, progress, kind, shown, line, today) => {
  const { ok, backwards } = follows(line, shown.strokes[s.now.strokes]);
  if (!ok) return only(s, progress, { slips: s.now.slips + 1, slip: backwards ? 'backwards' : 'off' });
  const n = s.now.strokes + 1, after = only(s, progress, { strokes: n, slip: null });
  return n < shown.strokes.length ? after : settle(after.sitting, progress, kind, s.now.slips <= shown.strokes.length, { today });
};
const moved = (tiles, id) => (tiles.includes(id) ? tiles.filter((t) => t !== id) : [...tiles, id]);

/**
 * What an answer does. `kind` and `shown` belong to the step on the screen. Gives the sitting
 * and the progress after it. Once a step is settled, only a gloss still changes something.
 */
export const answer = (s, progress, kind, shown, { do: what, id, text, line, today, ctx }) => {
  const step = stepOf(s), { now } = s, given = { today };
  if (what === 'gloss') return only(s, progress, { gloss: now.gloss === id ? null : id });
  if (isSettled(s) || kind.does === 'read') return { sitting: s, progress };
  if (what === 'show') return settle(s, progress, kind, false, { ...given, shown: true });
  if (what === 'pick' && kind.does === 'choose' && shown.options.some((o) => o.id === id)) return settle({ ...s, now: { ...now, picked: id } }, progress, kind, id === shown.right, given);
  if (what === 'text' && kind.does === 'type') return only(s, progress, { text });
  if (what === 'tile' && kind.does === 'build') return only(s, progress, { tiles: moved(now.tiles, id) });
  if (what === 'hints' && kind.does === 'build') return only(s, progress, { hints: !now.hints });
  if (what === 'check' && (kind.does === 'type' ? now.text.trim() : kind.does === 'build' && now.tiles.length)) { const { ok, note = null } = kind.check(step, kind.does === 'type' ? now.text : now.tiles, ctx); return settle(s, progress, kind, ok, { ...given, note }); }
  if (what === 'pair' && kind.does === 'match') return paired(s, progress, kind, shown, id, today);
  if (what === 'stroke' && kind.does === 'draw') return drawn(s, progress, kind, shown, line, today);
  if (what === 'turn' && kind.does === 'flip') return only(s, progress, { turned: true });
  if (what === 'knew' && kind.does === 'flip' && now.turned) return settle(s, progress, kind, id === 'yes', given);
  return { sitting: s, progress };
};

const pointsFor = (s, right) => (s.base ? s.base + Math.min(right, FOR_RIGHT) : Math.max(1, Math.round(right / 2)));
/** On to the next step, or to the end. A question has to be answered first. */
export const onward = (s, progress, kind, today) => {
  if (s.result || (kind.does !== 'read' && !isSettled(s))) return { sitting: s, progress };
  const marked = kind.does === 'read' ? [...s.marked, 'read'] : s.marked, after = { ...s, marked, i: s.i + 1, now: NOW };
  if (after.i < s.steps.length) return { sitting: after, progress };
  const right = count(after, 'right'), first = s.steps.map((step, i) => [step, marked[i]]).filter(([step, m]) => !step.back && m !== 'read');
  const passed = s.need === null || right >= s.need, points = pointsFor(s, right);
  const missed = [...new Set(s.steps.filter((step, i) => step.key && ['missed', 'shown'].includes(marked[i])).map((step) => step.key))];
  return { sitting: { ...s, marked, result: { points, passed, asked: first.length, right: first.filter(([, m]) => m === 'right').length, missed } }, progress: finished(progress, { xp: points, marks: passed ? s.marks : [] }, today) };
};
