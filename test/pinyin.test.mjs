// Pinyin: where the marks stand, how a word is really said, and what may be typed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkTyped, CONTOURS, joints, marks, spoken, syl, tonesOf } from '../js/pinyin.js';
import { meaning, mixed, reading, rowOf } from '../js/words.js';
import { db } from './app.mjs';

const words = [...db.words, ...db.extras], join = (py) => joints(py).map((s) => s.before + s.text).join('');

test('the mark stands on the right vowel', () => {
  const cases = { hao3: 'hǎo', xie4: 'xiè', dou1: 'dōu', gui4: 'guì', jiu3: 'jiǔ', 'nu:3': 'nǚ', 'lv4': 'lǜ', 'lu:e4': 'lüè', 'Bei3': 'Běi', 'E2': 'É', er4: 'èr', ma5: 'ma', r5: 'r', yuan2: 'yuán', zhuang1: 'zhuāng', xiong2: 'xióng' };
  for (const [from, to] of Object.entries(cases)) assert.equal(syl(from).text, to, from);
  assert.deepEqual(tonesOf('ni3 hao3 ma5'), [3, 3, 5]);
  assert.equal(marks('Bei3 jing1'), 'Běi jīng');
});
test('every syllable of the course has one mark, or none when it is light', () => {
  for (const w of words) for (const part of w.py.split(' ')) { const { text, tone } = syl(part), n = text.normalize('NFD').match(/[\u0300\u0301\u0304\u030c]/g)?.length ?? 0; assert.equal(n, tone === 5 ? 0 : 1, `${w.zh} ${part}`); }
});
test('syllables of one word are written together, with an apostrophe where they could be read wrong', () => {
  assert.deepEqual(['nu:3 er2', 'ni3 hao3', 'Xi1 an1', 'na3 r5'].map(join), ['nǚ’ér', 'nǐhǎo', 'Xī’ān', 'nǎr']);
});
test('how a word is said, when that is not how it is written', () => {
  const said = (zh, py) => spoken(py, zh);
  for (const [zh, py, other] of [['你好', 'ni3 hao3', 'ni2 hao3'], ['不客气', 'bu4 ke4 qi5', 'bu2 ke4 qi5'], ['一下', 'yi1 xia4', 'yi2 xia4'], ['一起', 'yi1 qi3', 'yi4 qi3'], ['第一', 'di4 yi1', null], ['不', 'bu4', null], ['再见', 'zai4 jian4', null], ['一点儿', 'yi1 dian3 r5', 'yi4 dian3 r5']]) assert.equal(said(zh, py), other, zh);
  assert.deepEqual(words.filter((w) => spoken(w.py, w.zh) && !/[不一]|3 .*3/.test(`${w.zh} ${w.py}`)), []);
});
test('what may be typed: numbers or marks, with spaces or without, ü as v or u:', () => {
  for (const text of ['ni3 hao3', 'ni3hao3', 'nǐ hǎo', 'nǐhǎo', 'NI3 HAO3', ' nǐ  hao3 ', 'ni3-hao3', 'ni3 ha3o']) assert.equal(checkTyped(text, 'ni3 hao3'), 'ok', text);
  for (const text of ['nu:3 er2', 'nv3 er2', 'nü3er2', 'nǚ’ér', "nǚ'ér"]) assert.equal(checkTyped(text, 'nu:3 er2'), 'ok', text);
  for (const text of ['ni3 hao', 'ni hao', 'ni2 hao3', 'ni5 hao3']) assert.equal(checkTyped(text, 'ni3 hao3'), 'tones', text);
  for (const text of ['', ' ', '3', 'ni', 'ni3 hao3 ma5', 'nihoa', '你好']) assert.equal(checkTyped(text, 'ni3 hao3'), 'no', text);
  for (const text of ['ma', 'ma5']) assert.equal(checkTyped(text, 'ma5'), 'ok', text);
  assert.equal(checkTyped('ma1', 'ma5'), 'tones');
});
test('every word of the course can be typed in each of these ways', () => {
  for (const w of words) for (const text of [w.py, w.py.replace(/ /g, ''), marks(w.py), join(w.py), w.py.replace(/5/g, ''), w.py.replace(/u:/g, 'v').toUpperCase()]) assert.equal(checkTyped(text, w.py), 'ok', `${w.zh}: ${text}`);
});
test('a tone goes the way that Chao wrote it', () => { assert.deepEqual([1, 2, 3, 4].map((t) => CONTOURS[t].join('')), ['55', '35', '214', '51']); });

// ---------- In a text ----------
test('Chinese and pinyin inside an English text get their own letters, English does not', () => {
  const html = mixed("Use 吗 at the end. 不 is bù, and bú before a 4th tone. It's 'yes'.");
  assert.equal(html.match(/class="tr"/g).length, 2);
  assert.equal(html.match(/lang="zh-Hans"/g).length, 2);
  assert.ok(html.includes('It’s “yes”.') && !/<[^>]*>\s*(?:Use|tone)/.test(html), html);
  assert.deepEqual(["particle for 's, of", "'s; of", "honorific for 'you'", "a person's age"].map(meaning), ['particle for ’s, of', '’s; of', 'honorific for “you”', 'a person’s age']);
});
test('a sentence in pinyin has spaces between words and marks as in print', () => {
  const s = db.sentences.find((x) => x.tokens.length > 4 && x.zh.includes('，') && x.zh.endsWith('。')), text = reading(db, s.tokens).replace(/<[^>]*>/g, '');
  assert.match(text, /^[^\s，。]+(?: [^\s，。]+)*, .*\.$/);
  for (const x of db.sentences) assert.doesNotMatch(reading(db, x.tokens).replace(/<[^>]*>/g, ''), /[。，？！、：]|\s[.,?!]|\s\s/, x.zh);
});
test('the rows of a sentence are as long as its words allow, and not half blank', () => {
  assert.deepEqual([rowOf([1, 1, 1, 2]), rowOf([2, 2]), rowOf([2, 1, 1, 1, 2]), rowOf([5, 2])], [5, 4, 4, 7]);
  for (const widths of [[1], [4, 1], [3, 3, 3], [2, 3, 1, 4, 2, 1], [8, 8]]) { const k = rowOf(widths); assert.ok(k >= Math.max(...widths) && k >= 4 && k <= 8, `${widths}: ${k}`); }
  assert.equal(rowOf([11, 2]), 11, 'a word is never torn, however long it is');
});
