// The small pure parts: chance, pages, the look-up, the pen, and text for the screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { apart, one, roll, seedOf, shuffled, some, unlike } from '../dice.js';
import { act, count, esc, listed, printed, prose, tapsOf, wordsOf } from '../html.js';
import { holdOf, largest, pack, pageOf, pagesOf, rowsOf } from '../pages.js';
import { gap, inDays, inRow, large, sayButton, tappable, writingIn } from '../parts.js';
import { along, follows } from '../pen.js';
import { indexOf, search } from '../search.js';

const seeds = Array.from({ length: 2000 }, (_, i) => seedOf('t', i));

// ---------- Chance ----------
test('the same seed gives the same order, and nothing is lost in a shuffle', () => {
  const list = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(shuffled(9, list), shuffled(9, list));
  for (const s of seeds.slice(0, 200)) assert.deepEqual(shuffled(s, list).toSorted(), list);
  assert.deepEqual(list, [1, 2, 3, 4, 5, 6]);
});
test('every place comes up equally often', () => {
  const places = [0, 1, 2, 3].map((x) => seeds.filter((s) => shuffled(s, [0, 1, 2, 3]).indexOf(0) === x).length / seeds.length);
  assert.ok(places.every((p) => Math.abs(p - 0.25) < 0.03), places.join());
  assert.ok(Math.abs(seeds.reduce((sum, s) => sum + roll(s), 0) / seeds.length - 0.5) < 0.02);
  assert.equal(new Set(seeds.map((s) => one(s, ['a', 'b', 'c']))).size, 3);
});
test('some, apart and unlike', () => {
  assert.equal(some(3, [1, 2, 3], 9).length, 3);
  assert.deepEqual(some(3, [1, 2, 3], -1), []);
  assert.deepEqual(apart([1, 2, 5, 6, 9], 3, (a, b) => Math.abs(a - b) < 2), [1, 5, 9]);
  assert.deepEqual(unlike(['a1', 'b1', 'a2', 'c1'], (x) => x[0]), ['a1', 'b1', 'c1']);
});

// ---------- Pages ----------
test('pages: every part once, in order, and no page is too full', () => {
  for (const s of seeds.slice(0, 300)) {
    const heights = Array.from({ length: 1 + Math.floor(roll(s) * 30) }, (_, i) => 20 + Math.floor(roll(s, i + 1) * 90)), room = 120 + Math.floor(roll(s, 99) * 400), pages = pack(heights, 10, room);
    assert.deepEqual(pages.flat(), heights.map((_, i) => i));
    for (const page of pages) assert.ok(page.reduce((sum, i) => sum + heights[i] + 10, -10) <= room);
  }
});
test('pages: as few as can be, and evenly full', () => {
  assert.deepEqual(pack([50, 50, 50, 50], 0, 150), [[0, 1], [2, 3]]);
  assert.deepEqual(pack([500, 20], 0, 100), [[0], [1]], 'a part that is too high gets a page to itself');
});
test('parts side by side are one row, and a row stays whole', () => {
  const boxes = [{ top: 0, height: 30 }, ...[0, 1, 2].map(() => ({ top: 40, height: 50 })), ...[0, 1, 2].map(() => ({ top: 100, height: 50 }))];
  assert.deepEqual(rowsOf(boxes).map((r) => r.parts), [[0], [1, 2, 3], [4, 5, 6]]);
  assert.deepEqual(pagesOf(boxes, 10, 100), [[0, 1, 2, 3], [4, 5, 6]]);
});
test('a heading stays with what comes after it, as long as a page can hold both', () => {
  const boxes = [50, 20, 50, 20, 20, 50].map((height, i) => ({ top: 100 * i, height, leads: height === 20 }));
  assert.deepEqual(pagesOf(boxes, 0, 100), [[0], [1, 2], [3, 4, 5]], 'one heading, and then two together');
  assert.deepEqual(pagesOf(boxes.slice(0, 3), 0, 60), [[0], [1], [2]], 'no page can hold both');
  assert.deepEqual(pagesOf(boxes.slice(0, 2), 0, 60), [[0], [1]], 'nothing comes after it');
});
test('a place is kept when the pages change', () => {
  assert.equal(pageOf([[0, 1, 2], [3, 4]], 4), 1);
  assert.equal(pageOf([[0], [1], [2], [3], [4]], 4), 4);
  assert.equal(pageOf([[0, 1, 2]], 7), 0);
});
test('a word is set smaller until its place holds it, on a device that sets each letter on whole pixels too', () => {
  const smooth = (letters, size) => letters * 0.58 * size, whole = (letters, size) => letters * Math.ceil(0.58 * size - 0.2);
  const seen = [smooth, whole].flatMap((wide) => [5, 9, 13].flatMap((letters) => [80, 101, 143, 200].flatMap((room) => [16, 21, 28].map((size) => {
    const share = (hold) => room / wide(letters, size * hold), hold = holdOf(share);
    assert.ok(share(hold) >= 1 && hold > 0.4 * Math.min(1, share(1)), `${letters} letters of ${size} px in ${room} px: ${hold}`);
    return { hold, fits: share(1) >= 1 };
  }))));
  assert.ok(seen.filter((x) => x.fits).every((x) => x.hold === 1) && seen.some((x) => x.fits) && seen.some((x) => !x.fits), 'what fits keeps its size');
  assert.ok(Math.abs(holdOf(() => 0.9) - (0.9 * 0.99) ** 5) < 1e-9, 'a place that never fits does not keep it going');
});
test('the largest size that fits', () => {
  assert.equal(largest(() => true, 1, 5), 5);
  assert.ok(Math.abs(largest((x) => x <= 3.3, 1, 5) - 3.3) < 0.05);
  assert.ok(largest((x) => x <= 3.3, 1, 5) <= 3.3);
  assert.equal(largest(() => false, 1, 5), 1);
  assert.equal(largest((x) => x <= 1.001, 0.45, 4), 1);
  assert.ok(Math.abs(largest((x) => x <= 0.8, 0.45, 4) - 0.8) < 0.01);
  assert.equal(largest(() => false, 0.45, 4), 0.45);
});

// ---------- The look-up ----------
const WORDS = [['w1', 'CASA', 'cása', ['house', 'home']], ['w2', 'CASO', 'cáso', ['case']], ['w3', 'ACQUA', 'ácqua', ['water']], ['w4', 'CASCATA', 'cascáta', ['waterfall']], ['w5', 'BERE', 'bére', ['to drink water']]].map(([id, script, reading, meaning]) => ({ id, script: [script], reading: [reading], meaning }));
const fold = { script: (t) => t.toUpperCase(), reading: (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase() }, index = indexOf(WORDS, fold), found = (q) => search(index, q, fold).map((w) => w.id);
test('the look-up finds a word by its writing, its reading and its meaning', () => {
  assert.deepEqual(['ACQUA', 'acqua', 'ácqua', 'water'].map((q) => found(q)[0]), ['w3', 'w3', 'w3', 'w3']);
  const cafe = { id: 'w9', script: ['BAR'], reading: ['bar'], meaning: ['café'] };
  for (const q of ['cafe', 'café', 'cafe\u0301', 'Café']) assert.deepEqual(search(indexOf([cafe], fold), q, fold), [cafe], q);
});
test('the look-up puts whole words first, then beginnings, then the rest', () => {
  assert.deepEqual(found('water'), ['w3', 'w5', 'w4']);
  assert.deepEqual(found('cas'), ['w1', 'w2', 'w4']);
  assert.deepEqual(found('home'), ['w1']);
});
test('the look-up gives nothing for nothing', () => { assert.deepEqual([found(''), found('   '), found('?!'), found('zzz')], [[], [], [], []]); });

// ---------- Writing ----------
const { inline, sign } = writingIn({ lang: 'he', dir: 'rtl' }, { low: /[jS]/ }), order = (html) => [...html.matchAll(/<p class="(\w+)([^"]*)"/g)].map(([, name, more]) => name + more);
test('a sign has the writing, how it is read and what it means, and says which language it is in', () => {
  assert.deepEqual(order(sign({ script: 'S', reading: 'R', meaning: 'M' })), ['script', 'reading', 'meaning']);
  assert.match(sign({ script: 'S', reading: 'R' }), /<p class="script" lang="he" dir="rtl">S<\/p><p class="reading">R<\/p>/);
  assert.deepEqual(order(sign({ script: 'S', reading: '', meaning: 'M' })), ['script', 'meaning'], 'a line with nothing in it is left out');
});
test('what a sign asks for is painted in later, and keeps its place', () => {
  assert.match(sign({ script: 'S', meaning: 'M' }, 'meaning'), /<p class="meaning asked"><span class="later">M<\/span><\/p>/);
  assert.doesNotMatch(sign({ script: 'S', meaning: 'M' }), /later|asked/);
  assert.match(gap('x'), /class="gap"><span class="later">x</);
});
test('when the writing is asked for, what is given stands above it', () => {
  const html = sign({ script: 'S', reading: 'R', meaning: 'M' }, 'script reading');
  assert.deepEqual([order(html), /class="sign backwards"/.test(html)], [['meaning', 'script asked', 'reading asked'], true]);
  assert.deepEqual(order(sign({ script: 'S', reading: 'R' }, 'script reading')), ['script asked', 'reading asked'], 'with nothing given nothing moves');
});
test('writing that stays above its line lets the next line come closer', () => {
  assert.deepEqual([{ glyph: 'a' }, { glyph: 'j' }, { script: 'a' }, { script: 'aj' }].map((lines) => order(sign({ ...lines, reading: 'a' }))), [['glyph high', 'reading'], ['glyph', 'reading'], ['script high', 'reading'], ['script', 'reading']]);
  assert.equal(order(writingIn({ lang: 'km', dir: 'ltr' }).sign({ glyph: 'a' }))[0], 'glyph', 'without a rule it keeps its room');
});
test('writing inside a line says its language', () => {
  assert.equal(inline('<b>'), '<span class="writing" lang="he" dir="rtl">&lt;b&gt;</span>');
  assert.match(inline('a', 'glyph'), /^<span class="writing glyph" /);
});
test('in a language without spaces a word is never torn: a line breaks only at a hidden space', () => {
  const { whole, inline: text } = writingIn({ lang: 'km', dir: 'ltr' }, { apart: true });
  assert.equal(whole('ab\u200b<c>'), '<span class="whole">ab</span>\u200b<span class="whole">&lt;c&gt;</span>');
  assert.match(text('ab'), /<span class="writing" lang="km" dir="ltr"><span class="whole">ab<\/span><\/span>/);
  assert.equal(writingIn({ lang: 'he', dir: 'rtl' }).whole('ab cd'), 'ab cd', 'a language with spaces needs no help');
  assert.equal(inRow(['ab', '，', '“', 'cd', '”', '？', 'ef']), 'ab，\u200b“cd”？\u200bef', 'marks stay with their word');
});
test('a sentence can be tapped word by word, but not its marks', () => {
  const parts = [{ text: 'one', gloss: '1' }, { text: '!' }, { text: 'two', gloss: '2' }], { html, gloss } = tappable(parts, false);
  assert.deepEqual([wordsOf(html), tapsOf(html), gloss], ['one ! \u200b two', [['gloss', '0'], ['gloss', '2']], { 0: '1', 2: '2' }]);
  assert.match(html, /^<span class="whole"><button [^>]*>one<\/button>!<\/span>\u200b<button [^>]*>two<\/button>$/, 'the mark can not go to the next line alone');
  assert.match(tappable([{ text: 'one', gloss: '1' }, { text: 'two', gloss: '2' }]).html, /<\/button> <button/, 'with spaces, where the language has them');
});
test('a sign that takes the room that is left is the first part of a page', () => { assert.equal(large('<i>x</i>'), '<div class="grow"><i>x</i></div>'); });

// ---------- The pen ----------
const down = [[50, 10], [50, 90]], wobble = (line) => along(line, 7).map(([x, y], i) => [x + (i % 2 ? 4 : -4), y]);
test('a line that follows the stroke counts, and one that does not is refused', () => {
  assert.ok(follows(wobble(down), down).ok);
  assert.deepEqual(follows(wobble(down).toReversed(), down), { ok: false, backwards: true });
  assert.ok(!follows([[50, 10], [50, 45]], down).ok, 'half of it');
  assert.ok(!follows([[10, 10], [10, 90]], down).ok, 'beside it');
  assert.ok(!follows([[50, 10], [50, 90], [95, 90], [95, 10]], down).ok, 'it wanders off');
  assert.ok(!follows([[50, 10]], down).ok);
});
test('a dot has no direction', () => { const dot = [[50, 50], [53, 53]]; assert.ok(follows(dot.toReversed(), dot).ok); });
test('points along a line are close together and keep its corners', () => {
  const line = along([[0, 0], [10, 0], [10, 10]], 3);
  assert.ok(line.some(([x, y]) => x === 10 && y === 0));
  line.slice(1).forEach((p, i) => assert.ok(Math.hypot(p[0] - line[i][0], p[1] - line[i][1]) <= 3.001));
});

// ---------- Text ----------
test('text for the screen', () => {
  assert.equal(esc(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  assert.equal(wordsOf('<p>A &amp; <b>B</b></p>'), 'A & B');
  assert.deepEqual([printed(`don't say "no"`), prose('a "<b>"')], ['don’t say “no”', 'a “&lt;b&gt;”']);
  assert.equal(listed(['a', 'b', 'c']), 'a, b and c');
  assert.equal(listed(['a']), 'a');
  assert.deepEqual([count(1, 'word'), count(2, 'word'), count(999, 'point'), count(12480, 'point'), count(1234567, 'point')], ['1\u00a0word', '2\u00a0words', '999\u00a0points', '12,480\u00a0points', '1,234,567\u00a0points'], 'and never torn');
  assert.deepEqual(tapsOf(`<button ${act('go', 'word/"x"')}>a</button><button ${act('back')}>b</button>`), [['go', 'word/"x"'], ['back', undefined]]);
  assert.deepEqual(['2026-12-20', '2026-12-23', '2026-12-24', '2026-12-30', '2027-01-27'].map((d) => inDays(d, '2026-12-23')), ['today', 'today', 'tomorrow', 'in 7 days', 'in 5 weeks']);
  assert.deepEqual([sayButton({ voice: false }, 'x'), tapsOf(sayButton({ voice: true }, 'x'))], ['', [['say', 'x']]], 'no voice, no button');
});
