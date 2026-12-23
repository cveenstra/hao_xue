// Validates data/*.json. Run: node scripts/check-data.mjs [another data folder]   (exit 1 on any error)
// Checks: required fields; Han characters only in Chinese fields; pinyin syllables valid with tone
// numbers, one per character; HSK levels; no duplicate ids; lessons, units and sentences reference
// things that exist; grammar examples and sentences rebuild exactly from their word tokens, and use only words taught by
// then; no two words or sentences share their English (the learner could not tell which is asked); every
// character used by a word has stroke data; traditional forms have the same length as simplified;
// multiple-choice answer-length bias stays under the limit.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const dir = process.argv[2] ? pathToFileURL(`${resolve(process.argv[2])}/`) : new URL('../data/', import.meta.url);
const load = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const course = load('course.json'), chars = load('chars.json').chars, pinyin = load('pinyin.json');
const strokes = { ...load('strokes-1.json'), ...load('strokes-2.json') };
const errors = [];
const err = (m) => errors.push(m);

const HAN = /^[㐀-䶿一-鿿]+$/u;
const valid = new Set(pinyin.chart.flat().filter(Boolean).map((s) => s.replace('ü', 'v')));
valid.add('r'); // erhua suffix
const SYL = /^([a-zA-Z:]+)([1-5])$/;

const ids = new Set();
const seenId = (id, what) => { if (ids.has(id)) err(`duplicate id ${id} (${what})`); ids.add(id); };

for (const w of course.words) {
  seenId(w.id, 'word');
  for (const f of ['zh', 'py', 'en', 'trad']) if (!w[f] || typeof w[f] !== 'string') err(`word ${w.id} missing ${f}`);
  if (!HAN.test(w.zh)) err(`word ${w.id} zh has non-Han characters: ${w.zh}`);
  if (w.trad && !HAN.test(w.trad)) err(`word ${w.id} trad has non-Han characters: ${w.trad}`);
  if (w.trad && [...w.trad].length !== [...w.zh].length) err(`word ${w.id} trad length differs from zh`);
  const sy = w.py.split(' ');
  if (sy.length !== [...w.zh].length) err(`word ${w.id} ${w.zh}: ${sy.length} syllables for ${[...w.zh].length} characters`);
  for (const s of sy) {
    const m = SYL.exec(s);
    if (!m) { err(`word ${w.id} ${w.zh}: bad syllable "${s}"`); continue; }
    const base = m[1].toLowerCase().replace('u:', 'v');
    if (!valid.has(base)) err(`word ${w.id} ${w.zh}: "${base}" is not a Mandarin syllable`);
  }
  if (![1, 2, null].includes(w.hsk ?? null)) err(`word ${w.id} bad hsk ${w.hsk}`);
  if (!['cedict', 'phrase'].includes(w.src)) err(`word ${w.id} unknown source ${w.src}`);
  for (const ch of w.zh) if (!strokes[ch]) err(`word ${w.id}: no stroke data for ${ch}`);
}
// Joined words: everyday words made of course words (日本, 这里). Explained when tapped, not taught on their own.
for (const x of course.extras) {
  seenId(x.id, 'joined word');
  for (const f of ['zh', 'py', 'en', 'trad']) if (!x[f] || typeof x[f] !== 'string') err(`joined word ${x.id} missing ${f}`);
  if ([...x.trad].length !== [...x.zh].length) err(`joined word ${x.zh} trad length differs from zh`);
  if (x.py.split(' ').length !== [...x.zh].length) err(`joined word ${x.zh}: one syllable per character`);
  for (const s of x.py.split(' ')) if (!valid.has((SYL.exec(s)?.[1] ?? '?').toLowerCase().replace('u:', 'v'))) err(`joined word ${x.zh}: bad syllable "${s}"`);
}
// English: whole brackets, short enough for a tile, and different for every word and every sentence
const twice = (list, what) => {
  const by = new Map();
  for (const [zh, en] of list) by.set(en.toLowerCase(), [...(by.get(en.toLowerCase()) ?? []), zh]);
  for (const [en, zhs] of by) if (zhs.length > 1) err(`${what} ${zhs.join(' and ')} have the same English: ${en}`);
};
for (const w of [...course.words, ...course.extras]) {
  if (w.en.split('(').length !== w.en.split(')').length) err(`word ${w.zh}: broken brackets in "${w.en}"`);
  if (w.en.length > 36) err(`word ${w.zh}: "${w.en}" is too long for a tile`);
}
twice(course.words.map((w) => [w.zh, w.en]), 'words');
twice(course.sentences.map((s) => [s.zh, s.en]), 'sentences');
const W = Object.fromEntries([...course.words, ...course.extras].map((w) => [w.id, w]));
const lessonNo = new Map(course.lessons.flatMap((l, i) => l.words.map((id) => [id, i])));
const taughtBy = (tokens) => Math.max(...tokens.map((t) => lessonNo.get(t) ?? -1));
for (const s of course.sentences) {
  seenId(s.id, 'sentence');
  if (!s.zh || !s.en || !Array.isArray(s.tokens)) err(`sentence ${s.id} missing fields`);
  const rebuilt = s.tokens.map((t) => (W[t] ? W[t].zh : t)).join('');
  if (rebuilt !== s.zh) err(`sentence ${s.id} tokens rebuild "${rebuilt}" not "${s.zh}"`);
  if (!/^(tatoeba:\d+|composed)$/.test(s.source)) err(`sentence ${s.id} has no source`);
  if (/[?!,.:]/.test(s.zh) || !/[。？！]”?$/.test(s.zh)) err(`sentence ${s.id}: Chinese punctuation is full width and ends the sentence: ${s.zh}`);
}
const S = new Set(course.sentences.map((s) => s.id));
const lessonIds = new Set();
const wordUse = new Map();
const placed = new Set();
for (const l of course.lessons) {
  seenId(l.id, 'lesson'); lessonIds.add(l.id);
  if (!l.words.length) err(`lesson ${l.id} has no words`);
  for (const id of l.words) { if (!W[id]) err(`lesson ${l.id} references missing word ${id}`); wordUse.set(id, (wordUse.get(id) || 0) + 1); }
  for (const id of l.sentences) {
    if (!S.has(id)) { err(`lesson ${l.id} references missing sentence ${id}`); continue; }
    placed.add(id);
    const s = course.sentences.find((x) => x.id === id);
    if (taughtBy(s.tokens) > lessonNo.get(l.words[0])) err(`lesson ${l.id}: ${s.zh} uses a word that comes later`);
  }
  for (const g of l.grammar) {
    const rebuilt = g.tokens.map((t) => (W[t] ? W[t].zh : t)).join('');
    if (rebuilt !== g.zh) err(`grammar ${g.key} in ${l.id} rebuilds "${rebuilt}" not "${g.zh}"`);
  }
}
for (const w of course.words) if (wordUse.get(w.id) !== 1) err(`word ${w.id} ${w.zh} is taught in ${wordUse.get(w.id) || 0} lessons`);
for (const u of course.units) for (const lid of u.lessons) if (!lessonIds.has(lid)) err(`unit ${u.id} references missing lesson ${lid}`);
for (const s of course.sentences) if (!placed.has(s.id)) err(`sentence ${s.id} is in no lesson`);
const usedTokens = new Set([...course.sentences, ...course.lessons.flatMap((l) => l.grammar)].flatMap((x) => x.tokens));
for (const x of course.extras) if (!usedTokens.has(x.id)) err(`joined word ${x.zh} is used nowhere`);
const charSet = new Set(chars.map((c) => c.ch));
for (const w of course.words) for (const ch of w.zh) if (!charSet.has(ch)) err(`character ${ch} (in ${w.zh}) missing from chars.json`);
for (const c of chars) {
  if (!HAN.test(c.ch) || [...c.ch].length !== 1) err(`chars.json bad entry ${c.ch}`);
  for (const id of c.words) if (!W[id]) err(`char ${c.ch} references missing word ${id}`);
  if (!c.py.length) err(`char ${c.ch} has no reading`);
  for (const [what, en] of [[c.ch, c.en], [`radical of ${c.ch}`, c.radical_en], ...c.comps.map((p) => [`${p.c} in ${c.ch}`, p.en])]) {
    if (!en || en.length > 26 || /kwukyel|number one|about 500/.test(en)) err(`short meaning of ${what}: "${en}"`);
  }
}
for (const row of pinyin.minimal) for (const x of row.items) if (x && !HAN.test(x.zh)) err(`minimal pair bad ${x.zh}`);

// multiple-choice length bias: run the app's own distractor picker (js/util.js) on English options
const { options } = await import(new URL('../js/util.js', import.meta.url));
let longest = 0, trials = 0;
const lessonOf = {};
course.lessons.forEach((l, i) => l.words.forEach((id) => { lessonOf[id] = i; }));
for (let k = 0; k < 20; k++) for (const w of course.words) {
  const pool = course.words.filter((x) => lessonOf[x.id] <= Math.max(lessonOf[w.id], 2) && x !== w);
  const opts = options(w, pool, (x) => x.en);
  const max = Math.max(...opts.map((o) => o.en.length));
  if (w.en.length === max && opts.filter((o) => o.en.length === max).length === 1) longest++;
  trials++;
}
const bias = longest / trials;
if (bias > 0.4) err(`answer is the unique longest option in ${(bias * 100).toFixed(0)}% of simulated questions (limit 40%)`);

if (errors.length) { console.error(errors.slice(0, 40).join('\n')); console.error(`\n${errors.length} problem(s)`); process.exit(1); }
console.log(`ok: ${course.units.length} units, ${course.lessons.length} lessons, ${course.words.length} words, ${course.sentences.length} sentences, ${chars.length} characters; answer is the unique longest option in ${(bias * 100).toFixed(0)}% of simulated questions`);
