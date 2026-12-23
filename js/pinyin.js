// Pinyin: syllables with their tone marks, how a word is really said, and what counts as
// right when it is typed. The course keeps it with numbers: 'ni3 hao3', 'nu:3 er2'. Pure.
const MARKED = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };
const UNMARKED = Object.fromEntries(Object.entries(MARKED).flatMap(([letter, four]) => [...four].map((c, i) => [c, { letter, tone: i + 1 }])));

/** Where the mark stands: on a or e, on the o of ou, else on the last vowel. */
const markAt = (low) => [low.indexOf('a'), low.indexOf('e'), low.indexOf('ou')].find((i) => i >= 0) ?? Math.max(...[...low].map((c, i) => ('iouü'.includes(c) ? i : -1)));
/** 'ni3' gives { text: 'nǐ', tone: 3 }. A light syllable has no mark: 'ma5' gives { text: 'ma', tone: 5 }. */
export const syl = (s) => {
  const m = /^([a-zA-ZüÜ:]+?)([1-5])$/.exec(s);
  if (!m) return { text: s, tone: 0 };
  const body = m[1].replace(/u:|v/g, 'ü').replace(/U:/g, 'Ü'), tone = Number(m[2]);
  if (tone === 5) return { text: body, tone };
  const at = markAt(body.toLowerCase()), mark = MARKED[body[at].toLowerCase()][tone - 1];
  return { text: body.slice(0, at) + (body[at] === body[at].toLowerCase() ? mark : mark.toUpperCase()) + body.slice(at + 1), tone };
};
export const sylls = (py) => py.trim().split(/\s+/).map(syl);
export const tonesOf = (py) => sylls(py).map((s) => s.tone);
/** Syllable by syllable: 'nǐ hǎo'. */
export const marks = (py) => sylls(py).map((s) => s.text).join(' ');
/** What stands between two syllables of one word: an apostrophe before a, o and e, as in nǚ’ér. */
export const between = (text) => (/^[aoeāáǎàōóǒòēéěè]/i.test(text) ? '’' : '');
/** Each syllable with what stands before it. */
export const joints = (py) => sylls(py).map((s, i) => ({ ...s, before: i ? between(s.text) : '' }));

const toneOf = (part) => Number(part.match(/[1-5]$/)?.[0] ?? 5);
const inTone = (part, tone) => part.replace(/[1-5]$/, tone);
/**
 * How a word is said, as numbered pinyin, or null when it is said as it is written. Only what
 * happens inside a word: 3+3 becomes 2+3; 不 is bú before a 4th tone; 一 is yí before a 4th
 * tone and yì before the others. 一 at the end of a word, as in 第一, stays yī.
 */
export const spoken = (py, zh) => {
  const parts = py.trim().split(/\s+/), chars = [...zh];
  const said = parts.map((part, i) => {
    const tone = toneOf(part), next = i < parts.length - 1 ? toneOf(parts[i + 1]) : null;
    if (chars[i] === '不' && tone === 4 && next === 4) return 'bu2';
    if (chars[i] === '一' && tone === 1 && next === 4) return 'yi2';
    if (chars[i] === '一' && tone === 1 && next && next < 4) return 'yi4';
    return tone === 3 && next === 3 ? inTone(part, 2) : part;
  });
  return said.join(' ') === parts.join(' ') ? null : said.join(' ');
};

/** What was typed, as letters with their tones: 'ni3 hǎo' gives n0 i3 h0 a3 o0. ü is written v here. */
const lettersOf = (text) => [...text.normalize('NFC').toLowerCase().replace(/u:|ü/g, 'v')].reduce((all, c) => {
  if (UNMARKED[c]) return [...all, { letter: UNMARKED[c].letter.replace('ü', 'v'), tone: UNMARKED[c].tone }];
  if (/[1-5]/.test(c)) return all.length ? [...all.slice(0, -1), { ...all.at(-1), tone: Number(c) }] : all;
  return /[a-z]/.test(c) ? [...all, { letter: c, tone: 0 }] : all;
}, []);
/**
 * Checks what was typed. Marks or numbers, spaces or none, and ü, v or u: are all fine; a
 * light syllable has no tone, or 5. Gives 'ok', 'tones' (the right letters, with other tones
 * or without them) or 'no'.
 */
export const checkTyped = (input, py) => {
  const typed = lettersOf(input), parts = py.toLowerCase().replace(/u:|ü/g, 'v').trim().split(/\s+/).map((p) => ({ body: p.replace(/[1-5]$/, ''), tone: toneOf(p) }));
  if (typed.map((l) => l.letter).join('') !== parts.map((p) => p.body).join('')) return 'no';
  const from = parts.map((_, i) => parts.slice(0, i).reduce((n, p) => n + p.body.length, 0));
  const heard = parts.map((p, i) => typed.slice(from[i], from[i] + p.body.length).findLast((l) => l.tone)?.tone ?? 5);
  return heard.every((tone, i) => tone === parts[i].tone) ? 'ok' : 'tones';
};

export const TONE_NAMES = Object.freeze(['', 'high and level', 'rising', 'dipping', 'falling', 'light']);
/** How high the voice is, from 1 to 5, as Chao wrote it: 55, 35, 214, 51. */
export const CONTOURS = Object.freeze({ 1: [5, 5], 2: [3, 5], 3: [2, 1, 4], 4: [5, 1], 5: [3, 3] });
