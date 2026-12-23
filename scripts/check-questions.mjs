// Makes every lesson, test, practice, stack of cards and set of characters many times, with a
// review and ten rounds of tones each time, and checks every question as it is shown: the
// right answer is among the options, no two options look the same, nothing is missing or
// undefined, and an answer is written in at the end. The right answer must not give itself
// away either: it may not be the longest one too often, nor the shortest, and it stands in
// every place equally often.
//
//   node scripts/check-questions.mjs            20 runs
//   RUNS=5 node scripts/check-questions.mjs     fewer
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { stepFaults } from '../kit/contract.js';
import { wordsOf } from '../kit/html.js';
import { DATA, makeApp } from '../js/hao-xue.js';

const load = (name) => JSON.parse(readFileSync(join(import.meta.dirname, '..', 'data', `${name}.json`), 'utf8'));
const files = Object.fromEntries(DATA.map((name) => [name, load(name)])), app = makeApp(files), { words, sentences } = files.course, { chars } = files.chars;
const RUNS = Number(process.env.RUNS || 20), LIMIT = 0.4;
const ctxOf = (run) => ({ settings: { pinyin: ['auto', 'always', 'never'][run % 3], trad: run % 2 === 1 }, progress: { srs: {}, done: {} }, today: '2026-12-23', voice: run % 2 === 0 });
const turn = (list, run, n) => Array.from({ length: n }, (_, i) => list[(run * n + i) % list.length]);
const keysOf = (run) => [...turn(words, run, 16).map((w) => `w:${w.id}`), ...turn(chars, run, 4).map((c) => `c:${c.ch}`), ...turn(sentences, run, 6).map((s) => `s:${s.id}`), 't:3', 't:3-3', 't:2-5'];
/** What each kind of sitting is made for. A single character is the same every time, so once is enough. */
const askedOf = (name, maker, run) => ({ review: () => [keysOf(run)], tones: () => maker.ids.flatMap((id) => Array(10).fill(id)), draw: () => maker.ids.filter((id) => run === 0 || id.length > 1) }[name] ?? (() => maker.ids))();

const steps = Array.from({ length: RUNS }, (_, run) => {
  const ctx = ctxOf(run), made = Object.entries(app.sittings).flatMap(([name, maker]) => askedOf(name, maker, run).flatMap((id, i) => maker.make(ctx, id, run * 10 + i + 1).steps.map((step) => [step, `${name}/${name === 'review' ? run : id}`])));
  return made.map(([step, at]) => ({ step, at, ctx }));
}).flat();
const faults = [...new Set(steps.flatMap(({ step, at, ctx }) => [...stepFaults(app, step, ctx, at), ...(step.kind === 'match' && step.ids.length < 3 ? [`${at}: only ${step.ids.length} pairs`] : [])]))];

const count = (list) => list.reduce((n, x) => n.set(x, (n.get(x) ?? 0) + 1), new Map());
const chosen = steps.filter(({ step }) => app.kinds[step.kind].does === 'choose').map(({ step, ctx }) => {
  const s = app.kinds[step.kind].show(step, ctx), size = (o) => wordsOf(o.html).length, right = s.options.find((o) => o.id === s.right), others = s.options.filter((o) => o !== right).map(size);
  return { kind: step.kind, n: s.options.length, place: s.options.indexOf(right), longest: size(right) > Math.max(...others), shortest: size(right) < Math.min(...others) };
});
const share = (list, is) => list.filter(is).length / list.length, percent = (x) => `${Math.round(100 * x)}%`;
const byKind = [...count(chosen.map((q) => q.kind)).keys()].map((kind) => [kind, chosen.filter((q) => q.kind === kind)]);
// The four tones and the words that differ only in their tone always stand in the same order
const four = chosen.filter((q) => q.n === 4 && !['tone', 'heard'].includes(q.kind)), places = [0, 1, 2, 3].map((p) => share(four, (q) => q.place === p));

console.log('kinds of steps:', [...count(steps.map(({ step }) => step.kind))].map(([k, n]) => `${k} ${n}`).join(', '));
for (const what of ['longest', 'shortest']) console.log(`right answer is the single ${what} option:`, byKind.map(([kind, list]) => `${kind} ${percent(share(list, (q) => q[what]))}`).join(', '));
console.log('place of the right answer among four:', places.map((p) => `${(100 * p).toFixed(1)}%`).join(', '));
const wrong = [
  ...faults, ...(places.some((p) => Math.abs(p - 0.25) > 0.02) ? ['the right answer does not stand in every place equally often'] : []),
  ...['longest', 'shortest'].flatMap((what) => byKind.filter(([, list]) => share(list, (q) => q[what]) > LIMIT).map(([kind, list]) => `${kind}: the right answer is the single ${what} one in ${percent(share(list, (q) => q[what]))} of the questions, and the limit is ${percent(LIMIT)}`)),
];
if (wrong.length) { console.error(`${wrong.length} problem(s):\n${wrong.slice(0, 30).join('\n')}`); process.exit(1); }
console.log(`OK: ${RUNS} runs of every lesson, test, practice, stack of cards and set of characters, with a review and ten rounds of tones (${steps.length} steps)`);
