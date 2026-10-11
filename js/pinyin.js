// Pinyin helpers: numbered <-> tone marks, tone colouring, tone sandhi, and checking typed answers.
const MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', 'ü': 'ǖǘǚǜ' };
const TONE_OF = {};
const BASE_OF = {};
for (const [v, ms] of Object.entries(MARKS)) [...ms].forEach((c, i) => { TONE_OF[c] = i + 1; BASE_OF[c] = v; });

/** 'ni3' -> {text:'nǐ', tone:3}; 'ma5' -> {text:'ma', tone:5} */
export function syl(s) {
  const m = /^([a-zA-ZüÜ:]+?)([1-5])$/.exec(s);
  if (!m) return { text: s, tone: 0 };
  let body = m[1].replace(/u:/g, 'ü').replace(/U:/g, 'Ü').replace(/v/g, 'ü');
  const tone = +m[2];
  if (tone === 5) return { text: body, tone: 5 };
  const low = body.toLowerCase();
  let idx;
  if (low.includes('a')) idx = low.indexOf('a');
  else if (low.includes('e')) idx = low.indexOf('e');
  else if (low.includes('ou')) idx = low.indexOf('o');
  else idx = Math.max(...[...low].map((c, i) => ('aeiouü'.includes(c) ? i : -1)));
  let mk = MARKS[low[idx]][tone - 1];
  if (body[idx] !== low[idx]) mk = mk.toUpperCase();
  return { text: body.slice(0, idx) + mk + body.slice(idx + 1), tone };
}

export const sylls = (py) => py.trim().split(/\s+/).map(syl);
export const marks = (py) => sylls(py).map((s) => s.text).join(' ');
export const tonesOf = (py) => sylls(py).map((s) => s.tone);

/** Tone-coloured pinyin as HTML spans. */
export function colored(py, joiner = ' ') {
  return sylls(py).map((s) => `<span class="t${s.tone || 5}">${s.text}</span>`).join(joiner);
}

/**
 * How a word is said after the standard sandhi rules, as numbered pinyin, or null when it is
 * unchanged. Only rules that apply inside a word: 3+3 -> 2+3, 不 + 4th -> bú, 一 + 4th -> yí,
 * 一 + 1st/2nd/3rd -> yì (一 at the end of a word, as in 第一, keeps yī).
 */
export function spoken(py, zh) {
  const parts = py.trim().split(/\s+/);
  const t = parts.map((p) => +(p.match(/[1-5]$/) || [5])[0]);
  const chars = [...zh];
  const out = parts.slice();
  for (let i = 0; i < parts.length - 1; i++) {
    const next = t[i + 1];
    if (chars[i] === '不' && t[i] === 4 && next === 4) out[i] = 'bu2';
    else if (chars[i] === '一' && t[i] === 1) {
      if (next === 4) out[i] = 'yi2';
      else if (next >= 1 && next <= 3) out[i] = 'yi4';
    }
  }
  for (let i = 0; i < parts.length - 1; i++) {
    if (t[i] === 3 && t[i + 1] === 3) out[i] = out[i].replace(/3$/, '2');
  }
  return out.join(' ') === parts.join(' ') ? null : out.join(' ');
}

/**
 * Check a typed answer against numbered pinyin. Accepts tone marks or tone numbers (or a mix),
 * spaces or none, and ü / v / u: for ü. Neutral tone may be left unmarked or written as 5.
 * Returns 'ok', 'tones' (right letters, wrong or missing tones) or 'no'.
 */
export function checkTyped(input, py) {
  const letters = [];
  const toneAt = [];
  const s = input.normalize('NFC').toLowerCase().replace(/u:/g, 'v').replace(/ü/g, 'v');
  for (const c of s) {
    if (TONE_OF[c]) { letters.push(BASE_OF[c] === 'ü' ? 'v' : BASE_OF[c]); toneAt.push(TONE_OF[c]); continue; }
    if (/[1-5]/.test(c)) { if (letters.length) toneAt[letters.length - 1] = +c; continue; }
    if (/[a-z]/.test(c)) { letters.push(c); toneAt.push(0); }
  }
  const target = py.toLowerCase().replace(/u:/g, 'v').replace(/ü/g, 'v').split(/\s+/)
    .map((p) => ({ body: p.replace(/[1-5]$/, ''), tone: +(p.match(/[1-5]$/) || [5])[0] }));
  if (letters.join('') !== target.map((t) => t.body).join('')) return 'no';
  let pos = 0;
  let allRight = true;
  for (const t of target) {
    const span = toneAt.slice(pos, pos + t.body.length).filter(Boolean);
    pos += t.body.length;
    const got = span.length ? span[span.length - 1] : 0;
    const ok = t.tone === 5 ? got === 0 || got === 5 : got === t.tone;
    if (!ok) allRight = false;
  }
  return allRight ? 'ok' : 'tones';
}

export const TONE_NAMES = ['', 'high and level', 'rising', 'dipping', 'falling', 'neutral'];
// Chao tone letters (pitch 1-5) used to draw the contour diagrams.
export const CONTOURS = { 1: [5, 5], 2: [3, 5], 3: [2, 1, 4], 4: [5, 1], 5: [3, 3] };
