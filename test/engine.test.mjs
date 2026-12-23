// The Mandarin questions: fair, answerable, and made only of what has been taught.
import test from 'node:test';
import assert from 'node:assert/strict';
import { alike, brief, buildCards, buildLesson, buildReview, buildTones, buildUnitPractice, buildUnitTest, buildWriting, charsOf, isBuilt, knows, metChars, PAIRS, patternOf, Q, TEST, toneScore, TONES, weakest } from '../js/engine.js';
import { spoken } from '../js/pinyin.js';
import { ctxWith, db } from './app.mjs';

const everyStep = [1, 2, 3].flatMap((seed) => [...db.lessons.flatMap((l) => buildLesson(db, l, { seed, speech: true })), ...db.units.flatMap((u) => [...buildUnitPractice(db, u, { seed, speech: true }), ...buildUnitTest(db, u, { seed })]), ...buildReview(db, db.words.map((w) => `w:${w.id}`), { seed, speech: true }), ...buildTones(db, { seed, speech: true })]);
const of = (...kinds) => everyStep.filter((s) => kinds.includes(s.kind));

// ---------- The other answers ----------
test('the wrong answers can not be right too', () => {
  for (const s of of('zh2en', 'en2zh', 'listen')) {
    const rest = s.options.filter((id) => id !== s.id);
    assert.ok(s.options.includes(s.id) && rest.length === 3 && new Set(s.options).size === 4);
    for (const [i, id] of s.options.entries()) for (const other of s.options.slice(i + 1)) assert.ok(!alike(db.word[id], db.word[other]), `${s.kind} ${db.word[s.id].zh}: ${db.word[id].zh} and ${db.word[other].zh}`);
  }
});
test('words that are written alike, said alike, or mean the same are alike', () => {
  const word = (zh, py, en) => ({ zh, py, en }), a = word('要', 'yao4', 'to want to; must');
  for (const b of [word('要', 'yao1', 'other'), word('药', 'yao4', 'medicine'), word('想', 'xiang3', 'to think; to want to'), word('想', 'xiang3', 'Want to (do)')]) assert.ok(alike(a, b) && alike(b, a), JSON.stringify(b));
  assert.ok(!alike(a, word('走', 'zou3', 'to walk')));
  assert.ok(!alike(word('大', 'da4', 'big (size)'), word('小', 'xiao3', 'small (size)')), 'what stands in brackets only explains');
});
test('a question about pinyin offers the same letters in four different tones, and never the tones that are said', () => {
  for (const s of of('pinyin')) {
    const w = db.word[s.id], bare = (py) => py.replace(/[1-5]/g, '');
    assert.ok(s.options.includes(w.py) && s.options.length === 4 && new Set(s.options).size === 4, w.zh);
    assert.equal(new Set(s.options.map(bare)).size, 1);
    assert.ok(!s.options.includes(spoken(w.py, w.zh)), `${w.zh} is said ${spoken(w.py, w.zh)}`);
  }
});
test('the wrong sentences say something else', () => {
  const said = (id) => db.sentence[id].en.toLowerCase().replace(/[^a-z]/g, '');
  for (const s of of('sent')) assert.ok(s.options.includes(s.id) && new Set(s.options.map(said)).size === 4, s.id);
});
test('a sentence to build has its own words, and one or two that do not belong', () => {
  for (const s of of('build')) {
    const need = db.sentence[s.id].tokens.filter((t) => db.word[t]), spare = need.reduce((left, t) => left.toSpliced(left.indexOf(t), 1), s.tiles);
    assert.ok(spare.length > 0 && spare.length < 3, s.id);
    for (const id of spare) assert.ok(!need.some((t) => alike(db.word[t], db.word[id])), `${s.id}: ${db.word[id].zh}`);
    assert.ok(isBuilt(db, db.sentence[s.id], need));
    assert.ok(!isBuilt(db, db.sentence[s.id], need.toReversed()) || need.length < 2 || need.map((t) => db.word[t].zh).join() === need.map((t) => db.word[t].zh).toReversed().join(), s.id);
  }
});
test('four pairs, and no two of them go together', () => {
  for (const s of of('match')) { const words = s.ids.map((id) => db.word[id]); assert.ok(words.length > 2); assert.equal(new Set(words.map((w) => brief(w.en))).size, words.length); }
});
test('a meaning in short has no brackets and only one sense', () => {
  assert.deepEqual(['to want to; to think', 'you (courteous)', '(suffix)', 'hello (when answering the phone)'].map(brief), ['to want to', 'you', '(suffix)', 'hello']);
  for (const w of [...db.words, ...db.extras]) assert.ok(brief(w.en), w.zh);
});

// ---------- Lessons ----------
test('a new word is met on a card before it is asked, and asked at least twice', () => {
  for (const l of db.lessons) {
    const steps = buildLesson(db, l, { seed: 4 });
    for (const id of l.words) {
      const card = steps.findIndex((s) => s.kind === 'word' && s.id === id), first = steps.findIndex((s) => s.key === `w:${id}`);
      assert.ok(card >= 0 && card < first, `${l.id}: ${db.word[id].zh}`);
      assert.ok(steps.filter((s) => s.key === `w:${id}`).length >= 2, `${l.id}: ${db.word[id].zh}`);
    }
  }
});
test('a lesson teaches all of its grammar, writes a new character, and uses only what was taught', () => {
  db.lessons.forEach((l, i) => {
    const steps = buildLesson(db, l, { seed: 4 }), taught = (id) => db.at[id] === undefined || db.at[id] <= i;
    assert.equal(steps.filter((s) => s.kind === 'tip').length, l.grammar.length);
    assert.equal(steps.filter((s) => s.kind === 'write').length, 1, l.id);
    for (const s of steps.filter((x) => ['build', 'sent'].includes(x.kind))) for (const t of db.sentence[s.id].tokens) assert.ok(taught(t), `${l.id}: ${db.sentence[s.id].zh} has ${db.word[t]?.zh}`);
    for (const s of steps.filter((x) => x.options && ['zh2en', 'en2zh'].includes(x.kind))) if (i > 2) for (const id of s.options) assert.ok(taught(id), `${l.id}: ${db.word[id].zh} is offered before it is taught`);
  });
});
test('a character that was never written comes before one that was', () => {
  const [l] = db.lessons, chars = [...new Set(l.words.flatMap((id) => [...db.word[id].zh]))], srs = Object.fromEntries(chars.slice(1).map((c) => [`c:${c}`, { box: 1, due: '2026-12-23', miss: 1, seen: 1 }]));
  for (const seed of [1, 2, 3, 4, 5]) assert.equal(buildLesson(db, l, { seed, srs }).find((s) => s.kind === 'write').id, chars[0]);
});
test('the test of a unit has ten questions from all of its lessons, and asks nothing twice', () => {
  for (const u of db.units) for (const seed of [1, 2, 3, 4]) {
    const steps = buildUnitTest(db, u, { seed }), from = new Set(steps.map((s) => u.lessons.findIndex((id) => db.lesson[id].words.includes(s.id) || db.lesson[id].sentences.includes(s.id))));
    assert.equal(steps.length, TEST.length, u.id);
    assert.equal(new Set(steps.map((s) => s.key)).size, TEST.length);
    assert.ok(!from.has(-1) && from.size === u.lessons.length, `${u.id}: ${from.size} of ${u.lessons.length} lessons`);
  }
});
test('the same seed gives the same lesson, another seed another one', () => {
  const make = (seed) => JSON.stringify(buildLesson(db, db.lessons[9], { seed }));
  assert.equal(make(3), make(3));
  assert.notEqual(make(3), make(4));
});

// ---------- Review, cards and characters ----------
test('review asks for every card it knows, and skips what the course no longer has', () => {
  const keys = ['w:w1', 'w:w99999', 'c:你', 'c:龘', `s:${db.sentences[0].id}`, 't:3', 't:2-4', 't:7', 'odd', 'w:x1'];
  assert.deepEqual(buildReview(db, keys).map((s) => s.key), ['w:w1', 'c:你', `s:${db.sentences[0].id}`, 't:3', 't:2-4']);
  assert.deepEqual(keys.filter((k) => knows(db, k)), ['w:w1', 'c:你', `s:${db.sentences[0].id}`, 't:3', 't:2-4']);
});
test('every card of the course can come up in a review', () => {
  const all = [...db.words.map((w) => `w:${w.id}`), ...db.chars.map((c) => `c:${c.ch}`), ...db.sentences.map((s) => `s:${s.id}`), ...TONES.map((t) => `t:${t}`), ...PAIRS.map((p) => `t:${p}`)];
  for (const speech of [true, false]) assert.deepEqual(buildReview(db, all, { speech }).filter((s) => s.kind !== 'match').map((s) => s.key), all);
});
test('a stack of cards has each word of the unit once', () => { for (const u of db.units) assert.deepEqual(buildCards(db, u).map((s) => s.id).toSorted(), u.lessons.flatMap((id) => db.lesson[id].words).toSorted()); });
test('the characters that sit worst are written first, and only those that were met', () => {
  const at = (box) => ({ box, due: '2026-12-23', miss: 0, seen: 1 }), srs = { 'c:你': at(4), 'c:好': at(2), 'w:w1': at(2) };
  assert.deepEqual(weakest(srs, ['你', '好', '我'], 3), ['我', '好', '你']);
  const met = metChars(db, { srs, done: {} });
  assert.ok(met.includes('你') && met.includes('好') && met.length < 5, met.join());
  assert.deepEqual(buildWriting(db, 'weakest', { srs, done: {} }).map((s) => s.id), weakest(srs, met, 6));
  assert.ok(buildWriting(db, 'weakest', { srs: {}, done: {} }).length === 6, 'and with nothing met, those of the first unit');
  for (const u of db.units) assert.ok(charsOf(db, u).length > 5, u.id);
  assert.equal(db.units.flatMap((u) => charsOf(db, u)).length, db.chars.length, 'every character belongs to one unit');
});

// ---------- Tones ----------
test('every tone and every two tones in a row have words to ask', () => { for (const p of [...TONES, ...PAIRS]) assert.ok(db.withTones[p]?.length > 0, p); });
test('ten questions about tones: half of them two in a row, by ear only with a voice, the shaky ones first', () => {
  for (const seed of [1, 2, 3]) {
    const kinds = (speech) => buildTones(db, { seed, speech }).map((s) => s.kind), silent = kinds(false);
    assert.equal(silent.length, 10);
    assert.deepEqual([silent.filter((k) => k === 'tone').length, silent.filter((k) => k === 'pair').length], [5, 5]);
    assert.ok(kinds(true).includes('heard'));
    const shaky = { 't:3': { box: 1, due: '2026-12-23', miss: 3, seen: 3 }, ...Object.fromEntries(['t:1', 't:2', 't:4'].map((k) => [k, { box: 5, due: '2027-01-01', miss: 0, seen: 5 }])) };
    assert.equal(buildTones(db, { seed, srs: shaky })[0].key, 't:3');
  }
});
test('a word that is said in other tones than it is written is never asked by ear', () => {
  const heard = PAIRS.flatMap((p) => Array.from({ length: 12 }, (_, seed) => Q.pair(db, p, seed, (words) => words, true)));
  assert.ok(heard.filter((s) => s.kind === 'pairHeard').length > 100 && heard.some((s) => s.kind === 'pair'), 'by eye when there is no other word');
  for (const s of [...heard, ...of('pairHeard')].filter((x) => x.kind === 'pairHeard')) assert.equal(spoken(db.word[s.id].py, db.word[s.id].zh), null, db.word[s.id].zh);
  for (const s of of('pair', 'pairHeard')) { const w = db.word[s.id], other = spoken(w.py, w.zh); assert.ok(s.options.includes(patternOf(w.py)) && new Set(s.options).size === 4); if (other) assert.ok(!s.options.includes(patternOf(other)), `${w.zh}: ${patternOf(other)} is right too`); }
});
test('names and the r of 哪儿 stay out of the tone questions', () => { for (const w of Object.values(db.withTones).flat()) assert.ok(w.py === w.py.toLowerCase() && !/r5/.test(w.py), w.zh); });
test('the score of the tones has what the first version counted, and what came after', () => {
  const srs = { 't:3': { box: 2, seen: 4, miss: 1 }, 't:2-4': { box: 1, seen: 2, miss: 2 }, 'w:w1': { box: 2, seen: 9, miss: 0 } };
  assert.deepEqual(toneScore({ srs, tones: { right: 8, wrong: 2 } }), { right: 11, all: 16 });
  assert.deepEqual(toneScore(ctxWith().progress), { right: 0, all: 0 });
});
