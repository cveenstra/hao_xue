// Every word, every sentence and every character of the course, on every kind of question and
// card, whatever is set: nothing stops, nothing is missing, and the answer is not on the
// screen before it is asked for.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkApp, stepFaults } from '../kit/contract.js';
import { tapsOf, wordsOf } from '../kit/html.js';
import { PAIRS, patternOf, Q, TONES } from '../js/engine.js';
import { joints, marks } from '../js/pinyin.js';
import { glossOf, paper, squares } from '../js/words.js';
import { APP, ctxWith, db, inside, seen } from './app.mjs';

const everything = [...db.words, ...db.extras], tips = db.lessons.flatMap((l) => l.grammar.map((tip, n) => [Q.tip(l, n), tip]));
/** The ways to look at a question: with a voice and without, pinyin by itself, always and never, with the traditional form and without. */
const WAYS = [ctxWith(), ctxWith({ pinyin: 'always', trad: true, voice: false }), ctxWith({ pinyin: 'never', trad: true })];
const inTones = (list) => list.flatMap((p) => db.withTones[p].map((w) => [p, w]));
/** Every question that can be asked about one word. Tones are asked only about words whose tones say something. */
const ofWord = (w, seed = 1) => [Q.word(w), Q.zh2en(db, w, seed), Q.en2zh(db, w, seed), Q.listen(db, w, seed), Q.pinyin(db, w, seed), Q.type(w), Q.card(w)];
const STEPS = [
  ...db.words.flatMap((w) => ofWord(w)), ...db.sentences.flatMap((s) => [Q.sent(db, s, 1), Q.build(db, s, 1)]), ...db.chars.map((c) => Q.write(c.ch)), ...tips.map(([step]) => step),
  ...inTones(TONES).map(([p, w]) => Q.tone(db, p, 1, () => [w])), ...inTones(PAIRS).flatMap(([p, w]) => [false, true].map((heard) => Q.pair(db, p, 1, () => [w], heard))), ...TONES.flatMap((t) => [1, 2, 3, 4, 5, 6].map((seed) => Q.heard(db, t, seed))),
];
const shown = (step, ctx = WAYS[0]) => APP.kinds[step.kind].show(step, ctx), of = (...kinds) => STEPS.filter((s) => kinds.includes(s.kind));
const chinese = (text) => text.replace(/[^\p{Script=Han}]/gu, ''), latin = (text) => text.replace(/\p{Script=Han}/gu, ' '), bare = (text) => text.replace(/\s/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"'), means = (text, en) => bare(text).includes(bare(en));

test('the kit accepts the app', () => { assert.deepEqual(checkApp(APP), []); });
test('every word, sentence and character can be asked in every way, and nothing is missing', () => {
  assert.deepEqual([...new Set(STEPS.map((s) => s.kind))].toSorted(), Object.keys(APP.kinds).filter((k) => k !== 'match').toSorted(), 'every kind but the pairs, which take four words at once');
  assert.deepEqual(WAYS.flatMap((ctx) => STEPS.flatMap((step) => stepFaults(APP, step, ctx, step.id ?? step.base))), []);
});
test('every page of a word or a character can be opened', () => {
  for (const ctx of WAYS) for (const [name, ids] of [['word', everything.map((w) => w.id)], ['char', db.chars.map((c) => c.ch)]]) for (const id of ids) {
    const { title, parts } = APP.sheets[name].show(ctx, id), text = seen([title, ...parts].join(' '), () => false);
    assert.doesNotMatch(text, /\b(?:null|undefined|NaN)\b|\[object/, `${name}/${id}`);
    assert.ok(text.includes(name === 'word' ? marks(db.word[id].py).split(' ')[0] : id), `${name}/${id}`);
  }
});
test('quote marks and apostrophes are those of a book, on every page and in every question', () => {
  const typewriter = (html) => wordsOf(html).match(/.{0,20}["'].{0,20}/)?.[0];
  assert.deepEqual(Object.entries(APP.sheets).flatMap(([name, { ids, show }]) => ids.map((id) => { const { title, parts } = show(WAYS[0], id); return typewriter([title, ...parts].join(' ')); })).filter(Boolean), []);
  assert.deepEqual(STEPS.map((step) => { const { ask, hero, options = [], tiles = [] } = shown(step); return typewriter([ask, hero, ...options.map((o) => o.html), ...tiles.flatMap((t) => [t.html, t.under, t.hint])].join(' ')); }).filter(Boolean), []);
});

// ---------- 儿 ----------
const er = everything.filter((w) => /儿/.test(w.zh));
test('a word with 儿 shows all its characters and all its syllables', () => {
  assert.ok(er.length > 3 && er.some((w) => / r5$/.test(w.py)) && er.some((w) => /er2/.test(w.py)), er.map((w) => `${w.zh} ${w.py}`).join());
  for (const w of everything) {
    const html = squares(w);
    assert.equal(inside(html, 'b', 'zi').join(''), w.zh);
    assert.equal(inside(html, 'i', 'sound').join('').replaceAll('’', ''), marks(w.py).replaceAll(' ', ''), w.zh);
    assert.equal(html.match(/class="box"/g).length, [...w.zh].length, w.zh);
  }
});
test('a reading with fewer or more syllables than the word has characters does not stop the app', () => {
  // The data of the first version had 哪儿 as "nar3", and its page stopped at the character without a syllable
  for (const [zh, py] of [['哪儿', 'nar3'], ['一点儿', 'yi4 dianr3'], ['儿', 'er2 zi5'], ['女儿', '']]) {
    const html = squares({ zh, py });
    assert.equal(inside(html, 'b', 'zi').join(''), zh);
    assert.equal(inside(html, 'i', 'sound').join(''), joints(py || '0').map((s) => s.text).join('').replace('0', ''));
    assert.doesNotMatch(html, /undefined|null|NaN/);
  }
});

// ---------- What a learner sees before the answer ----------
test('what is asked is not on the screen before the answer, and is there after it', () => {
  const hidden = { zh2en: ['en'], en2zh: ['zh', 'py'], listen: ['zh', 'py', 'en'], pinyin: ['py'], type: ['py'], card: ['py', 'en'], pairHeard: ['zh', 'py', 'en'] };
  const exact = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), whole = (text, ...parts) => new RegExp(`(?<![\\p{L}\\p{M}])${parts.map(exact).join('[^\\p{L}]*')}(?![\\p{L}\\p{M}])`, 'u').test(text);
  for (const ctx of WAYS) for (const step of of(...Object.keys(hidden))) {
    const { hero } = shown(step, ctx), w = db.word[step.id], before = seen(hero), after = seen(hero, () => false);
    const says = { zh: (text) => [w.zh, w.trad].some((x) => chinese(text).includes(x)), py: (text) => whole(latin(text), ...joints(w.py).map((s) => s.text)), en: (text) => means(text, w.en) };
    for (const x of ['zh', 'py', 'en']) {
      if (hidden[step.kind].includes(x)) assert.ok(!says[x](before), `${step.kind} ${w.zh} shows its ${x}: ${before}`);
      else if (x !== 'py' || step.kind !== 'zh2en') assert.ok(says[x](before), `${step.kind} ${w.zh} does not show its ${x}: ${before}`);
      assert.ok(says[x](after), `${step.kind} ${w.zh}: no ${x} after the answer: ${after}`);
    }
  }
});
test('a question about tones shows the letters without their marks', () => {
  for (const step of of('tone', 'pair')) {
    const { hero } = shown(step), w = db.word[step.id];
    assert.doesNotMatch(seen(hero), /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/, w.zh);
    assert.equal(inside(hero, 'span', 'toneless').join(''), marks(w.py.replace(/[1-5]/g, '5')).replaceAll(' ', ''));
  }
});
test('the number of squares does not tell how long the word is', () => {
  for (const step of of('en2zh', 'listen')) assert.equal(shown(step).hero.match(/class="box"/g).length, Math.max(4, [...db.word[step.id].zh].length));
});
test('a sentence to write is not there before the answer, nor is one to translate', () => {
  for (const step of of('build')) { const { hero } = shown(step), s = db.sentence[step.id]; assert.doesNotMatch(seen(hero), /\p{Script=Han}/u); assert.equal(chinese(seen(hero, () => false)), chinese(s.zh)); }
  for (const step of of('sent')) { const { hero } = shown(step), s = db.sentence[step.id]; assert.doesNotMatch(seen(hero), /[a-z]{3,} [a-z]{3,} [a-z]{3,} /i, s.en); assert.equal(chinese(seen(hero)), chinese(s.zh)); }
});
test('all answers in Chinese show their pinyin, or none does: a new word does not stand out', () => {
  const met = db.words.filter((_, i) => i % 2).map((w) => `w:${w.id}`), small = (html) => html.includes('<small>');
  for (const ctx of [...WAYS, ctxWith({ known: met })]) for (const step of of('en2zh', 'listen')) assert.equal(new Set(shown(step, ctx).options.map((o) => small(o.html))).size, 1, step.id);
  const [w] = db.words, at = (known) => shown(Q.en2zh(db, w, 1), ctxWith({ known })).options.map((o) => small(o.html));
  assert.deepEqual([at([])[0], at([`w:${w.id}`])[0]], [true, false], 'and it fades when the word is known');
});
test('pinyin is there until a word was right twice, always, or never', () => {
  const [w] = db.words, py = (ctx) => shown(Q.zh2en(db, w, 1), ctx).hero.includes('class="given"'), card = (seen, miss) => ({ srs: { [`w:${w.id}`]: { box: 2, due: '2026-12-24', seen, miss } } });
  assert.deepEqual([[0, 0], [1, 0], [2, 1], [2, 0], [5, 1]].map(([n, miss]) => py(ctxWith(card(n, miss)))), [true, true, true, false, false]);
  assert.deepEqual([py(ctxWith({ pinyin: 'always', ...card(9, 0) })), py(ctxWith({ pinyin: 'never' }))], [true, false]);
});

// ---------- A tap on a word ----------
test('a tap on a word in a sentence explains that word', () => {
  for (const s of [...db.sentences, ...tips.map(([, tip]) => tip)]) {
    const words = [...paper(db, s.tokens, { taps: true }).matchAll(/<button type="button" class="word"[^>]*data-id="(\d+)"[^>]*>(.*?)<\/button>/g)], gloss = glossOf(db, s.tokens);
    assert.deepEqual(words.map(([, i]) => i), Object.keys(gloss));
    for (const [, i, html] of words) {
      const w = db.word[s.tokens[i]], text = wordsOf(gloss[i]);
      assert.equal(html.replace(/<i.*?<\/i>|<[^>]*>/g, ''), w.zh);
      assert.ok(text.startsWith(w.zh) && means(text, w.en), text);
    }
  }
  const japan = db.sentences.find((s) => s.zh.includes('日本')), at = japan.tokens.findIndex((t) => db.word[t]?.zh.startsWith('日本'));
  assert.match(wordsOf(glossOf(db, japan.tokens)[at]), /^日本.* = Japan/, 'and not “day of the month”');
});
test('every tap in a sentence leads to an explanation', () => { for (const step of of('sent')) { const { hero, gloss } = shown(step); for (const [what, id] of tapsOf(hero)) assert.ok(what === 'gloss' && gloss[id], step.id); } });
test('the tones of the words are the ones that are asked', () => { for (const step of of('tone', 'pair', 'pairHeard')) assert.equal(shown(step).right, patternOf(db.word[step.id].py)); });
