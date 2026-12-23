// Makes the questions. A lesson, a test, a review or a round of tones becomes a list of
// steps, as plain data: { kind, key, ...ids }. How a step looks is in kinds.js.
//
// New words are always met on a card first. Every question has a key, the card it is about,
// so that a miss (or a look at the answer) can come back later:
//
//   w:w12   a word           c:好    writing a character
//   s:s40   a sentence       t:3     a tone            t:2-4   two tones in a row
//
// Pure: chance comes from a seed (kit/dice.js), and the same seed gives the same steps.
import { apart, one, seedOf, shuffled, some } from '../kit/dice.js';
import { orders } from './orders.js';
import { spoken, tonesOf } from './pinyin.js';

const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
export const patternOf = (py) => tonesOf(py).join('-');
/** The four tones, and every two of them in a row. The second one can also be light, 5. */
export const TONES = Object.freeze(['1', '2', '3', '4']);
export const PAIRS = Object.freeze(TONES.flatMap((a) => [...TONES, '5'].map((b) => `${a}-${b}`)));

/** The course data with ways to find things in it. */
export const indexData = (files) => {
  const { units, lessons, words, sentences, extras } = files.course, { chars } = files.chars;
  const placed = (field) => Object.fromEntries(lessons.flatMap((l, i) => l[field].map((id) => [id, i])));
  // Names keep out of the tone questions: their capital letter would tell them from the others
  const drilled = words.filter((w) => w.py === w.py.toLowerCase() && !/\br5/.test(w.py));
  return {
    units, lessons, words, sentences, extras, chars, sounds: files.pinyin, strokes: { ...files['strokes-1'], ...files['strokes-2'] },
    word: byId([...words, ...extras]), sentence: byId(sentences), lesson: byId(lessons), unit: byId(units), char: Object.fromEntries(chars.map((c) => [c.ch, c])),
    at: placed('words'), sentenceAt: placed('sentences'), withTones: Object.groupBy(drilled, (w) => patternOf(w.py)),
  };
};
/** The characters of a word that the course can teach to write. */
export const writable = (db, w) => [...w.zh].filter((c) => db.char[c]);
/** The new characters of a unit, in the order they are met. */
export const charsOf = (db, unit) => db.chars.filter((c) => db.units[db.lessons[c.first].unit].id === unit.id);
/** Any syllable of the course can be said in other tones, but not the r of 哪儿. */
const canChange = (part) => /[aeiou]/i.test(part);

// ---------- The other answers ----------
/** What a word can mean, one by one: "to want to; to think" gives ["want to", "think"]. What stands in brackets only explains. */
const sensesOf = (en) => en.toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[;,/]/).map((x) => x.trim().replace(/^(to|a|an|the)\s+/, '').replace(/\s+/g, ' ')).filter(Boolean);
/** Can one be taken for the other: written alike, said alike, or with a meaning in common? Then they are never two answers to one question. */
export const alike = (a, b) => a.zh === b.zh || a.py.toLowerCase() === b.py.toLowerCase() || sensesOf(a.en).some((x) => sensesOf(b.en).includes(x));
/** A meaning in short, for a tile or a small button: what stands before the first mark. */
export const brief = (en) => en.replace(/\s*\([^)]*\)\s*/g, ' ').split(';')[0].trim() || en;

const letters = (text) => [...text].length;
/** Up to `n` from a list, about as long as the right one: so the longest answer tells nothing. */
const near = (seed, list, right, label, n, clash) => {
  const off = (x) => Math.abs(letters(label(x)) - letters(label(right))), sorted = shuffled(seedOf(seed, 'others'), list).toSorted((a, b) => off(a) - off(b));
  return apart([...shuffled(seedOf(seed, 'near'), sorted.slice(0, n + 3)), ...sorted.slice(n + 3)], n, clash);
};
/** Three words that can not be right too: those that the learner has met, up to lesson number `upto`, when there are enough of them. */
const otherWords = (db, w, seed, upto, label) => {
  const fair = db.words.filter((x) => !alike(x, w)), met = fair.filter((x) => db.at[x.id] <= upto);
  return near(seed, met.length > 5 ? met : fair, w, label, 3, alike);
};
const idsOf = (list) => list.map((x) => x.id);
const mixed = (seed, list) => shuffled(seedOf(seed, 'mixed'), list);
/** Two things change, each in one way, and the four mixes of them are the answers: so none looks like the middle of the others. */
const fourOf = ([a, b], [x, y]) => [[a, b], [x, b], [a, y], [x, y]];

// ---------- One question ----------
const ofWord = (kind, label) => (db, w, seed, upto = Infinity) => ({ kind, key: `w:${w.id}`, id: w.id, options: mixed(seed, idsOf([w, ...otherWords(db, w, seed, upto, label)])) });
export const Q = Object.freeze({
  // words
  word: (w) => ({ kind: 'word', key: null, id: w.id }),
  zh2en: ofWord('zh2en', (x) => x.en), en2zh: ofWord('en2zh', (x) => x.zh), listen: ofWord('listen', (x) => x.zh),
  /** The same sounds in other tones, and never in the tones that the word really has in speech. */
  pinyin: (db, w, seed) => {
    const parts = w.py.split(' '), said = (spoken(w.py, w.zh) ?? w.py).split(' '), free = some(seedOf(seed, 'free'), parts.map((_, i) => i).filter((i) => canChange(parts[i])), 2);
    const others = (i) => TONES.map((t) => parts[i].replace(/[1-5]$/, t)).filter((p) => p !== parts[i] && p !== said[i]), put = (changes) => parts.map((p, i) => changes[i] ?? p).join(' ');
    const [i, j] = free, options = free.length === 1 ? [w.py, ...some(seedOf(seed, 'tones'), others(i), 3).map((p) => put({ [i]: p }))]
      : fourOf([parts[i], parts[j]], [one(seedOf(seed, 'one'), others(i)), one(seedOf(seed, 'two'), others(j))]).map(([a, b]) => put({ [i]: a, [j]: b }));
    return { kind: 'pinyin', key: `w:${w.id}`, id: w.id, options: mixed(seed, options) };
  },
  type: (w) => ({ kind: 'type', key: `w:${w.id}`, id: w.id }),
  /** A list with one question, or with none when too few of the words can stand side by side. */
  match: (words, seed) => { const ids = idsOf(apart(shuffled(seedOf(seed, 'pairs'), words), 4, (a, b) => alike(a, b) || brief(a.en) === brief(b.en))); return ids.length > 2 ? [{ kind: 'match', key: null, ids }] : []; },
  card: (w) => ({ kind: 'card', key: `w:${w.id}`, id: w.id }),
  // sentences
  sent: (db, s, seed, upto = Infinity) => {
    const said = (x) => x.en.toLowerCase().replace(/[^a-z ]/g, ''), fair = db.sentences.filter((x) => said(x) !== said(s)), met = fair.filter((x) => db.sentenceAt[x.id] <= upto);
    return { kind: 'sent', key: `s:${s.id}`, id: s.id, options: mixed(seed, idsOf([s, ...near(seed, met.length > 5 ? met : fair, s, (x) => x.en, 3, (a, b) => said(a) === said(b))])) };
  },
  /** The words of the sentence, and one or two that do not belong in it. */
  build: (db, s, seed, upto = Infinity) => {
    const words = s.tokens.filter((t) => db.word[t]), fair = db.words.filter((x) => !words.some((t) => alike(db.word[t], x))), met = fair.filter((x) => db.at[x.id] <= upto);
    return { kind: 'build', key: `s:${s.id}`, id: s.id, tiles: mixed(seed, [...words, ...idsOf(apart(shuffled(seedOf(seed, 'spare'), met.length > 5 ? met : fair), words.length > 6 ? 1 : 2, alike))]) };
  },
  tip: (lesson, n) => ({ kind: 'tip', key: null, id: lesson.id, n }),
  // characters
  write: (ch) => ({ kind: 'write', key: `c:${ch}`, id: ch }),
  // tones
  tone: (db, tone, seed, met) => ({ kind: 'tone', key: `t:${tone}`, id: one(seedOf(seed, 'word'), met(db.withTones[tone])).id }),
  pair: (db, pair, seed, met, heard = false) => {
    const same = db.withTones[pair].filter((w) => !heard || !spoken(w.py, w.zh)), w = one(seedOf(seed, 'word'), met(same.length ? same : db.withTones[pair])), [a, b] = pair.split('-'), said = patternOf(spoken(w.py, w.zh) ?? w.py).split('-');
    const x = one(seedOf(seed, 'first'), TONES.filter((t) => t !== a && t !== said[0])), y = one(seedOf(seed, 'second'), [...TONES, '5'].filter((t) => t !== b && t !== said[1]));
    return { kind: heard && same.length ? 'pairHeard' : 'pair', key: `t:${pair}`, id: w.id, options: mixed(seed, fourOf([a, b], [x, y]).map((p) => p.join('-'))) };
  },
  /** One of four words that differ only in their tone. */
  heard: (db, tone, seed) => ({ kind: 'heard', key: `t:${tone}`, base: one(seedOf(seed, 'set'), db.sounds.minimal.filter((m) => m.items.some((x) => x && patternOf(x.py) === tone))).base, tone }),
});
const wordsIn = (db, lessons) => lessons.flatMap((l) => l.words).map((id) => db.word[id]);
const sentencesIn = (db, lessons) => lessons.flatMap((l) => l.sentences).map((id) => db.sentence[id]);
const lessonsOf = (db, unit) => unit.lessons.map((id) => db.lesson[id]);

// ---------- Lessons ----------
/**
 * Each new word gets a card and is asked at once, then once more in another way, mixed with two
 * words from before. After that pairs, writing the pinyin, a character to write, what there is
 * to know about the grammar, and sentences.
 */
export const buildLesson = (db, lesson, { speech = false, seed = 1, srs = {} } = {}) => {
  const i = db.lessons.indexOf(lesson), of = (...name) => seedOf(seed, lesson.id, ...name), fresh = wordsIn(db, [lesson]);
  const before = some(of('before'), wordsIn(db, db.lessons.slice(Math.max(0, i - 3), i)), 2), ways = fresh.map((w, n) => (n % 2 ? Q.pinyin : Q.en2zh)(db, w, of('way', w.id), i));
  const signs = [...new Set(fresh.flatMap((w) => writable(db, w)))], unwritten = signs.filter((c) => !srs[`c:${c}`]);
  const own = some(of('sentences'), sentencesIn(db, [lesson]), 3), older = some(of('older'), sentencesIn(db, db.lessons.slice(0, i)), 2 - own.length);
  return [
    ...fresh.flatMap((w) => [Q.word(w), Q.zh2en(db, w, of('first', w.id), i)]),
    ...shuffled(of('middle'), [...ways, ...(speech ? [Q.listen(db, one(of('heard'), fresh), of('heard'), i)] : []), ...before.map((w) => Q.zh2en(db, w, of('before', w.id), i))]),
    ...Q.match([...fresh, ...before], of('match')), Q.type(one(of('type'), fresh)),
    ...(signs.length ? [Q.write(one(of('write'), unwritten.length ? unwritten : signs))] : []),
    ...lesson.grammar.map((_, n) => Q.tip(lesson, n)), ...[...own, ...older].map((s, n) => (n % 2 ? Q.sent : Q.build)(db, s, of('sentence', s.id), i)),
  ];
};

/** Everything of one unit, mixed, without cards. */
export const buildUnitPractice = (db, unit, { speech = false, seed = 1, srs = {} } = {}) => {
  const of = (...name) => seedOf(seed, unit.id, 'practice', ...name), lessons = lessonsOf(db, unit), words = wordsIn(db, lessons), upto = db.lessons.indexOf(lessons.at(-1));
  const asked = some(of('asked'), words, 9).map((w, i) => [Q.zh2en, Q.en2zh, Q.pinyin][i % 3](db, w, of('asked', w.id), upto));
  return [
    ...asked.slice(0, 3), ...Q.match(words, of('match')), ...asked.slice(3),
    ...(speech ? some(of('heard'), words, 2).map((w) => Q.listen(db, w, of('heard', w.id), upto)) : []), ...some(of('type'), words, 2).map(Q.type),
    ...weakest(srs, charsOf(db, unit).map((c) => c.ch), 1, of('write')).map(Q.write), ...some(of('sentences'), sentencesIn(db, lessons), 2).map((s, n) => (n % 2 ? Q.sent : Q.build)(db, s, of('sentence', s.id), upto)),
  ];
};

/** The short test that opens a unit: ten questions, spread over its lessons. */
export const TEST = Object.freeze({ length: 10, need: 8 });
export const buildUnitTest = (db, unit, { seed = 1 } = {}) => {
  const of = (...name) => seedOf(seed, unit.id, 'test', ...name), lessons = lessonsOf(db, unit), upto = db.lessons.indexOf(lessons.at(-1)), sentences = some(of('sentences'), sentencesIn(db, lessons), 2);
  const rows = lessons.map((l) => shuffled(of('row', l.id), wordsIn(db, [l]))), deep = Math.max(...rows.map((r) => r.length));
  const spread = Array.from({ length: deep }, (_, i) => shuffled(of('turn', i), rows.map((r) => r[i]).filter(Boolean))).flat();
  const asked = spread.slice(0, TEST.length - sentences.length).map((w, i) => [Q.zh2en, Q.en2zh, Q.pinyin, Q.en2zh][i % 4](db, w, of('asked', w.id), upto));
  return [...shuffled(of('all'), asked), ...sentences.map((s, n) => (n % 2 ? Q.sent : Q.build)(db, s, of('sentence', s.id), upto))];
};

// ---------- Characters ----------
/** The ones that sit worst come first; those never written before all others. */
export const weakest = (srs, chars, n, seed = 0) => (seed ? shuffled(seed, chars) : chars).toSorted((a, b) => (srs[`c:${a}`]?.box ?? 0) - (srs[`c:${b}`]?.box ?? 0)).slice(0, n);
/** The characters of the words that a learner has met. */
export const metChars = (db, { srs, done }) => db.chars.filter((c) => srs[`c:${c.ch}`] || c.words.some((id) => srs[`w:${id}`]) || db.lessons[c.first].id in done).map((c) => c.ch);
export const AT_ONCE = 6;
/** What to write: 'weakest', 'unit:u4', or one character. */
export const buildWriting = (db, what, progress) => {
  if (what === 'weakest') { const met = metChars(db, progress); return weakest(progress.srs, met.length ? met : charsOf(db, db.units[0]).map((c) => c.ch), AT_ONCE).map(Q.write); }
  return what.startsWith('unit:') ? weakest(progress.srs, charsOf(db, db.unit[what.slice(5)]).map((c) => c.ch), AT_ONCE).map(Q.write) : [Q.write(what)];
};

// ---------- Tones ----------
/** Prefers the words that the learner has met. */
const metIn = (srs) => (words) => { const met = words.filter((w) => srs[`w:${w.id}`]); return met.length ? met : words; };
/** Ten questions: single tones and two in a row, by eye and, with a voice on the device, by ear. The shaky ones come first. */
export const buildTones = (db, { speech = false, seed = 1, srs = {} } = {}) => {
  const of = (...name) => seedOf(seed, 'tones', ...name), met = metIn(srs), shaky = (list, name) => shuffled(of(name), list).toSorted((a, b) => (srs[`t:${a}`]?.box ?? 1) - (srs[`t:${b}`]?.box ?? 1));
  const singles = [...shaky(TONES, 'singles'), ...shaky(TONES, 'again')], pairs = shaky(PAIRS, 'pairs');
  return Array.from({ length: 10 }, (_, i) => {
    const s = of(i), n = Math.floor(i / 2), byEar = speech && n % 2 === 1;
    if (i % 2) return Q.pair(db, pairs[n], s, met, byEar);
    return byEar ? Q.heard(db, singles[n], s) : Q.tone(db, singles[n], s, met);
  });
};
/** How the tone questions went so far: { right, all }. The first version of the app only kept two sums. */
export const toneScore = ({ srs, tones }) => {
  const cards = Object.entries(srs).filter(([key]) => key.startsWith('t:')).map(([, c]) => c), old = { right: tones?.right ?? 0, wrong: tones?.wrong ?? 0 };
  return cards.reduce((sum, c) => ({ right: sum.right + c.seen - c.miss, all: sum.all + c.seen }), { right: old.right, all: old.right + old.wrong });
};

// ---------- Cards and review ----------
export const buildCards = (db, unit, { seed = 1 } = {}) => shuffled(seedOf(seed, unit.id, 'cards'), wordsIn(db, lessonsOf(db, unit))).map(Q.card);
/** Does the course still have this card? */
export const knows = (db, key) => { const id = key.slice(2); return Boolean({ 'w:': id in db.at, 'c:': db.char[id], 's:': db.sentence[id], 't:': TONES.includes(id) || PAIRS.includes(id) }[key.slice(0, 2)]); };
/** One question for each card. A word is asked from one side, then from another. */
export const buildReview = (db, keys, { speech = false, seed = 1, srs = {} } = {}) => {
  const known = keys.filter((key) => knows(db, key)), met = metIn(srs);
  const asked = known.map((key, i) => {
    const id = key.slice(2), s = seedOf(seed, key);
    if (key[0] === 'c') return Q.write(id);
    if (key[0] === 's') return (i % 2 ? Q.sent : Q.build)(db, db.sentence[id], s, Math.max(db.sentenceAt[id], 6));
    if (key[0] === 't') return id.length > 1 ? Q.pair(db, id, s, met, speech && i % 2 === 1) : speech && i % 2 ? Q.heard(db, id, s) : Q.tone(db, id, s, met);
    return i % 4 === 3 ? Q.type(db.word[id]) : [Q.zh2en, Q.en2zh, speech ? Q.listen : Q.pinyin][i % 4](db, db.word[id], s, db.at[id]);
  });
  const words = known.filter((k) => k[0] === 'w').map((k) => db.word[k.slice(2)]), pairs = words.length >= 4 ? Q.match(words, seedOf(seed, 'match')) : [];
  return [...asked.slice(0, 4), ...pairs, ...asked.slice(4)];
};

// ---------- What counts as right ----------
/** Is this sentence built well? `given` are the words in the order of the tiles. Two words that are written alike count as one. */
export const isBuilt = (db, sentence, given) => orders(sentence.tokens.map((t) => db.word[t]?.zh ?? t)).includes(given.map((id) => db.word[id].zh).join(''));
