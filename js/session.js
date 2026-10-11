// Builds the sequence of steps for a lesson, a review, a tone drill or a tracing session.
import { D } from './data.js';
import { getState, dueItems } from './store.js';
import { hasVoice } from './speech.js';
import { shuffle, pick } from './util.js';
import { tonesOf } from './pinyin.js';

const W = (id) => D.byId[id];
export const singleChars = (w) => [...w.zh].filter((c) => D.charMap[c]);

/** Words learned so far (lessons before and including li), for distractors. */
export function knownWords(li) {
  const ids = [];
  for (let i = 0; i <= li; i++) ids.push(...D.lessons[i].words);
  return ids.map(W);
}

const QUIZ_TYPES = ['zh2en', 'en2zh', 'pinyin'];

export function lessonSteps(li) {
  const lesson = D.lessons[li];
  const words = lesson.words.map(W);
  const steps = [];
  const pool = knownWords(li);
  let quizI = 0;
  words.forEach((w, i) => {
    steps.push({ type: 'intro', word: w });
    steps.push({ type: QUIZ_TYPES[quizI++ % QUIZ_TYPES.length], word: w, pool });
    if (i % 2 === 1) steps.push({ type: 'match', words: shuffle([...words.slice(0, i + 1), ...pool.filter((p) => !words.includes(p))]).slice(0, 4) });
  });
  if (words.length > 2 && words.length % 2 === 1) steps.push({ type: 'match', words: words.slice(0, 4) });
  // typing, listening and tracing on this lesson's words
  steps.push({ type: 'type', word: pick(words) });
  if (hasVoice()) steps.push({ type: 'listen', word: pick(words), pool });
  const traceable = words.filter((w) => singleChars(w).length);
  if (traceable.length) {
    const w = pick(traceable);
    const ch = singleChars(w).find((c) => !getState().chars[c]) || singleChars(w)[0];
    steps.push({ type: 'trace', ch, word: w });
  }
  for (const g of lesson.grammar) steps.push({ type: 'grammar', tip: g });
  const sents = shuffle(lesson.sentences.map(W)).slice(0, 3);
  sents.forEach((s, i) => steps.push({ type: i % 2 ? 'sentmeaning' : 'build', sentence: s, pool: lesson.sentences.map(W) }));
  if (sents.length < 2) {
    const prev = D.lessons.slice(0, li).flatMap((l) => l.sentences).map(W);
    shuffle(prev).slice(0, 2 - sents.length).forEach((s) => steps.push({ type: 'build', sentence: s, pool: prev }));
  }
  return steps;
}

export function reviewSteps(limit = 15) {
  const st = getState();
  let ids = dueItems('items').filter((id) => D.byId[id]);
  if (ids.length < 5) {
    // nothing much due: practise the weakest words you've seen
    const seen = Object.entries(st.items).sort((a, b) => a[1].b - b[1].b || b[1].w - a[1].w).map(([id]) => id);
    ids = [...new Set([...ids, ...seen])];
  }
  ids = ids.slice(0, limit);
  if (!ids.length) return [];
  const maxLesson = Math.max(...ids.map((id) => D.wordLesson[id] ?? 0));
  const pool = knownWords(maxLesson);
  const types = hasVoice() ? ['zh2en', 'en2zh', 'pinyin', 'type', 'listen'] : ['zh2en', 'en2zh', 'pinyin', 'type'];
  return shuffle(ids).map((id) => ({ type: pick(types), word: W(id), pool, review: true }));
}

export function flashSteps(unitIndex) {
  const ids = D.units[unitIndex].lessons.flatMap((lid) => D.lessons[D.lessonIndex[lid]].words);
  return shuffle(ids).map((id) => ({ type: 'flash', word: W(id) }));
}

export function toneSteps(n = 10) {
  const steps = [];
  const two = D.words.filter((w) => w.py.split(' ').length === 2 && !/5/.test(w.py) && w.py === w.py.toLowerCase());
  const seenWords = D.words.filter((w) => getState().items[w.id]);
  const twoPool = seenWords.filter((w) => two.includes(w)).length >= 6 ? two.filter((w) => seenWords.includes(w)) : two.slice(0, 60);
  const one = D.words.filter((w) => w.py.split(' ').length === 1 && !/5/.test(w.py));
  for (let i = 0; i < n; i++) {
    const r = i % (hasVoice() ? 4 : 2);
    if (r === 0) steps.push({ type: 'tonemark', word: pick(one) });
    else if (r === 1) steps.push({ type: 'tonepair', word: pick(twoPool) });
    else if (r === 2) steps.push({ type: 'hear', set: pick(D.pinyin.minimal) });
    else steps.push({ type: 'tonepair', word: pick(twoPool), audioOnly: true });
  }
  return steps;
}

export function traceSteps(chars) {
  return chars.map((ch) => ({ type: 'trace', ch, word: D.words.find((w) => w.zh.includes(ch)) }));
}

export const tonePattern = (w) => tonesOf(w.py).join('-');
