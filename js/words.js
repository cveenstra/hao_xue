// How Mandarin is written on a screen: characters in the squares of a practice book with
// their pinyin in the strip above, sentences on squared paper, and pinyin in the colors of
// its tones. Pure: gives HTML. The looks are in css/hao-xue.css.
import { act, esc, prose } from '../kit/html.js';
import { inRow, writingIn } from '../kit/parts.js';
import { CONTOURS, joints, spoken, sylls } from './pinyin.js';

const HERE = 'lang="zh-Hans" dir="ltr"';
/** Characters inside a line of text or a button. No word is torn. */
export const { inline: zh } = writingIn({ lang: 'zh-Hans', dir: 'ltr' }, { apart: true });
/** Pinyin as one word, each syllable in the color of its tone: nǚ’ér. */
const toned = (numbered) => joints(numbered).map((s) => `${s.before}<span class="t${s.tone || 5}">${s.text}</span>`).join('');
export const py = (numbered) => `<span class="tr" lang="zh-Latn">${toned(numbered)}</span>`;
const plain = (part) => sylls(part.replace(/[1-5]$/, '5'))[0].text;

const SOUND = /[a-zü]*[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ][a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]*/gi;
/** Text of the course with characters or pinyin in it: those get the letters of the app. */
export const mixed = (text) => prose(text.replace(/(^|[\s(])'([^']+)'(?=[\s.,;:?)]|$)/g, '$1“$2”')).replace(SOUND, (w) => `<span class="tr">${w}</span>`).replace(/\p{Script=Han}+(?:[，。？！]\p{Script=Han}*)*/gu, (w) => zh(w));
/** What a word or a character means. A few meanings name another word: “husband (in 丈夫)”, one is “’s”, and one quotes a word. */
export const meaning = (en) => prose(en.replace(/(^|\s)'(?=s\b)/g, '$1’').replace(/(^|\s)'([^']+)'/g, '$1“$2”')).replace(/\p{Script=Han}+/gu, (w) => zh(w));
/** The words of a sentence, for a line of text: it may break between two of them. */
export const line = (db, tokens) => zh(inRow(tokens.map((t) => db.word[t]?.zh ?? t)));

const MARKS = Object.freeze({ '。': '.', '？': '?', '！': '!', '，': ',', '、': ',', '：': ':' });
const opens = (mark) => /^[“（《]$/.test(mark);
/** A sentence in pinyin: a space between its words, and its marks as in print. */
export const reading = (db, tokens) => `<span class="tr" lang="zh-Latn">${tokens.map((t, i) => `${i && db.word[t] && !opens(tokens[i - 1]) ? ' ' : ''}${db.word[t] ? toned(db.word[t].py) : MARKS[t] ?? esc(t)}`).join('')}</span>`;

// ---------- What a learner still needs to see ----------
/** Pinyin fades: by itself it is there until a word was right twice. */
export const shows = (ctx, w) => { const card = ctx.progress.srs[`w:${w.id}`]; return ctx.settings.pinyin === 'always' || (ctx.settings.pinyin !== 'never' && (card ? card.seen - card.miss : 0) < 2); };
/** How a word is said, when that is not how it is written. */
export const said = (w) => { const other = spoken(w.py, w.zh); return other ? `Said ${py(other)}` : ''; };

// ---------- Squares ----------
/** Every character with the syllables above it. Should they ever not divide evenly, the last one takes what is left. */
const cellsOf = (w) => { const chars = [...w.zh], parts = w.py.split(' '); return chars.map((zi, i) => ({ zi, parts: i === chars.length - 1 ? parts.slice(i) : parts.slice(i, i + 1) })); };
const EMPTY = Object.freeze({ zi: '', parts: [] });
const box = ({ zi, parts }, { asked, tones }) => {
  const later = (x) => (asked.includes(x) ? ' later' : ''), sound = parts.length ? toned(parts.join(' ')) : '';
  return `<span class="box"><i class="sound">${tones ? `<span class="toneless">${parts.map(plain).join('')}</span><span class="later">${sound}</span>` : sound && `<span class="given${later('py')}">${sound}</span>`}</i><b class="zi${later('zi')}">${esc(zi)}</b></span>`;
};
/**
 * A word in its squares. `asked` lists what is written in only after the answer: 'zi' for the
 * characters, 'py' for the pinyin. While the characters are asked there are always four
 * squares, so that their number tells nothing. `tones`: the sounds are given, their tones are asked.
 */
export const squares = (w, { asked = [], tones = false } = {}) => {
  const cells = cellsOf(w), all = asked.includes('zi') ? [...cells, ...Array(Math.max(0, 4 - cells.length)).fill(EMPTY)] : cells;
  return `<div class="squares${asked.includes('zi') ? ' asked' : ''}" style="--n:${all.length}" ${HERE}>${all.map((c) => box(c, { asked, tones })).join('')}</div>`;
};

/** A mark stays with the word before it, an opening quote with the word after it. */
const runsOf = (db, tokens) => tokens.reduce((all, t, i) => (i && ((!db.word[t] && !opens(t)) || opens(tokens[i - 1])) ? [...all.slice(0, -1), [...all.at(-1), i]] : [...all, [i]]), []);
/** How many squares a row should have at least: the fewest, from four on, that leave no more than half a row blank. No word is torn. */
export const rowOf = (widths) => {
  const rows = (k) => widths.reduce(({ n, at }, w) => (at + w > k ? { n: n + 1, at: w } : { n, at: at + w }), { n: 1, at: 0 }).n, blank = (k) => rows(k) * k - widths.reduce((a, b) => a + b, 0);
  const longest = Math.max(...widths), choices = [4, 5, 6, 7, Math.max(8, longest)].filter((k) => k >= longest);
  return choices.find((k) => blank(k) <= k / 2) ?? choices.toSorted((a, b) => blank(a) - blank(b))[0];
};
/**
 * A sentence on squared paper: one square for each character and each mark, the pinyin of a
 * word above it. `asked`: all of it is written in after the answer. `hides(word)`: only the
 * pinyin of that word is. With `taps` a tap on a word says what it means.
 */
export const paper = (db, tokens, { asked = false, hides = () => false, taps = false } = {}) => {
  const later = (yes) => (yes ? ' class="later"' : '');
  const word = (w, i) => {
    const inside = `<i class="sound"><span${later(asked || hides(w))}>${toned(w.py)}</span></i>${[...w.zh].map((c) => `<b${later(asked)}>${esc(c)}</b>`).join('')}`, size = `style="--m:${[...w.zh].length}"`;
    return taps ? `<button type="button" class="word" ${size} ${act('gloss', i)}>${inside}</button>` : `<span class="word" ${size}>${inside}</span>`;
  };
  const wide = (run) => run.reduce((n, i) => n + (db.word[tokens[i]] ? [...db.word[tokens[i]].zh].length : 1), 0);
  const runs = runsOf(db, tokens), widths = runs.map(wide);
  return `<div class="paper${asked ? ' asked' : ''}" style="--row-of:${rowOf(widths)};--all:${asked ? 99 : widths.reduce((a, b) => a + b, 0)}" ${HERE}>${runs.map((run) => `<span class="run" style="--n:${wide(run)}">${run.map((i) => (db.word[tokens[i]] ? word(db.word[tokens[i]], i) : `<b class="mark${asked ? ' later' : ''}">${esc(tokens[i])}</b>`)).join('')}</span>`).join('')}</div>`;
};
/** What a tap on each word of a sentence says. */
export const glossOf = (db, tokens) => Object.fromEntries(tokens.flatMap((t, i) => (db.word[t] ? [[i, `${zh(db.word[t].zh)} ${py(db.word[t].py)} = ${meaning(db.word[t].en)}`]] : [])));

// ---------- Signs: what stands large at the top of a question or a page ----------
export const sign = (...lines) => `<div class="sign">${lines.filter(Boolean).join('')}</div>`;
/** One line of text in a sign. When it is asked, a ruled line keeps its place. */
export const textLine = (name, html, asked = false) => `<p class="${name}${asked ? ' asked' : ''}">${asked ? `<span class="later">${html}</span>` : html}</p>`;
/** The traditional form, for those who want it, where it is another one. */
const older = (ctx, w, asked) => (ctx.settings.trad && w.trad && w.trad !== w.zh ? textLine('older', `<small>Traditional</small> <span class="writing" lang="zh-Hant">${asked ? `<span class="later">${esc(w.trad)}</span>` : esc(w.trad)}</span>`) : '');
/** A word as a sign. `asked`: 'zi' the characters, 'py' the pinyin, 'en' the meaning. When the writing is asked, the meaning stands above it. */
export const wordSign = (ctx, w, { asked = [], tones = false, top = '' } = {}) => {
  const writing = asked.includes('zi'), en = asked.includes('en'), parts = [squares(w, { asked, tones }), older(ctx, w, writing)];
  return writing && !en ? sign(top, textLine('meaning given', meaning(w.en)), ...parts) : sign(top, ...parts, textLine('meaning', meaning(w.en), en));
};
/** A single character as a sign. If it has a second reading, a line below says so. */
export const charSign = (c) => sign(
  `<div class="squares" style="--n:1" ${HERE}><span class="box"><i class="sound"><span class="given">${toned(c.py[0])}</span></i><b class="zi">${esc(c.ch)}</b></span></div>`,
  textLine('meaning', meaning(c.en)), c.py[1] && textLine('older', `also ${c.py.slice(1).map(py).join(', ')}`),
);

// ---------- Tones ----------
/** How the voice goes in a tone, on five lines from low to high. A light one is a dot. */
export const contour = (tone) => {
  const at = CONTOURS[tone], y = (p) => 36 - (p - 1) * 7, x = (i) => (at.length === 3 ? [6, 16, 42][i] : [6, 42][i]);
  const line = tone === 5 || tone === '5' ? 'M24 22h.01' : at.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p)}`).join('');
  return `<svg class="contour t${tone}" viewBox="0 0 48 44" aria-hidden="true"><path class="staff" d="${[1, 2, 3, 4, 5].map((p) => `M0 ${y(p)}H48`).join('')}"/><path class="voice" d="${line}"/></svg>`;
};
/** "2, then 4" for two tones in a row. */
export const TONE_WORDS = Object.freeze({ 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 5: 'light' });
export const contours = (pattern) => `<span class="contours">${pattern.split('-').map(contour).join('')}</span><span class="which">${pattern.split('-').map((t) => TONE_WORDS[t]).join(' + ')}</span>`;
