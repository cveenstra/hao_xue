// The practice sheet: the picture of progress is made of characters that the course teaches,
// they are written in as words are learned, and only a finished unit has the seal. And the
// drawings and the fonts are what their scripts make.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { openTag } from '../kit/contract.js';
import { blank } from '../kit/progress.js';
import { standings } from '../kit/course.js';
import { tokensOf } from '../kit/tools/css.mjs';
import { inkOf, makeSheet, phraseOf, PHRASES } from '../js/sheet.js';
import { linesOf, shapesOf } from '../js/strokes.js';
import { chips, drawings } from '../scripts/build_art.mjs';
import { iconsNow } from '../scripts/build_icons.mjs';
import { LINE, lineOf, plain, withLine } from '../scripts/set_line.mjs';
import { APP, db } from './app.mjs';

const ROOT = join(import.meta.dirname, '..'), read = (path) => readFileSync(join(ROOT, path), 'utf8'), css = read('css/hao-xue.css'), sheet = makeSheet(db);
const count = (html, what) => html.split(what).length - 1, unit = (more) => ({ id: 'u1', name: 'First words', open: true, done: false, learned: 0, total: 20, share: 0, ...more });
const strokesIn = (id) => [...phraseOf(id)].reduce((n, c) => n + db.strokes[c].strokes.length, 0);

// ---------- What is written ----------
test('every unit has four characters of its own, from words that it teaches', () => {
  assert.deepEqual(Object.keys(PHRASES), db.units.map((u) => u.id));
  assert.equal(new Set(db.units.map((u) => phraseOf(u.id))).size, db.units.length);
  for (const u of db.units) {
    const taught = u.lessons.flatMap((id) => db.lesson[id].words).map((id) => db.word[id].zh);
    assert.equal([...phraseOf(u.id)].length, 4, u.id);
    for (const word of PHRASES[u.id]) assert.ok(taught.includes(word), `${u.id} does not teach ${word}`);
  }
});
test('the ink goes with the words: something with the first one, all with the last one, never less', () => {
  for (const all of [1, 4, 23, 41]) {
    assert.deepEqual([inkOf(0, all), inkOf(1, all)], [0, all]);
    if (all > 1) assert.ok(inkOf(0.001, all) === 1 && inkOf(0.999, all) === all - 1);
    for (let i = 1; i <= 100; i += 1) assert.ok(inkOf(i / 100, all) >= inkOf((i - 1) / 100, all));
  }
  for (const u of db.units) for (const share of [0, 0.4, 1]) { const art = sheet.art(unit({ id: u.id, share })), all = strokesIn(u.id); assert.deepEqual([count(art, 'class="ink"'), count(art, 'class="trace"')], [inkOf(share, all), all - inkOf(share, all)], u.id); }
});
test('only a finished unit has the seal', () => {
  const now = standings(APP, blank()), half = now.map((s, i) => ({ ...s, share: 1, done: i < 5 }));
  assert.deepEqual([count(sheet.picture(now), 'class="seal"'), count(sheet.picture(half), 'class="seal"')], [0, 5]);
  assert.deepEqual([unit({ share: 1 }), unit({ share: 1, done: true })].map((s) => count(sheet.art(s), 'class="seal')), [0, 1]);
});
test('at the end of a lesson only the new strokes are written in', () => {
  const fresh = (share, was) => count(sheet.art(unit({ share, learned: 1 }), was), 'ink fresh');
  assert.deepEqual([fresh(0.5), fresh(0.5, 0.5), fresh(0, 0)], [0, 0, 0]);
  assert.equal(fresh(0.5, 0.2), inkOf(0.5, strokesIn('u1')) - inkOf(0.2, strokesIn('u1')));
  assert.equal(fresh(1, 0), strokesIn('u1'));
});
test('a closed unit looks closed, the next one stands out, and every picture is whole', () => {
  const now = standings(APP, { ...blank(), done: Object.fromEntries(db.units[0].lessons.map((id) => [id, 1])) }), html = sheet.picture(now);
  assert.equal(count(html, 'class="strip'), db.units.length);
  assert.equal(count(html, ' closed"'), now.filter((s) => !s.open).length);
  assert.equal(count(html, ' next"'), 1);
  for (const x of [html, sheet.seal(), sheet.written('好'), ...db.units.map((u) => sheet.art(unit({ id: u.id, share: 0.5 })))]) assert.equal(openTag(x), null);
});

// ---------- Strokes ----------
test('every stroke has a shape and a line to follow, inside the square', () => {
  for (const c of db.chars) {
    const shapes = shapesOf(db.strokes[c.ch]), lines = linesOf(db.strokes[c.ch]), points = [...lines.flat(), ...shapes.flatMap((d) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]))];
    assert.equal(shapes.length, lines.length, c.ch);
    assert.ok(points.every(([x, y]) => x > -8 && x < 108 && y > -8 && y < 108), c.ch);
  }
});

// ---------- What scripts have made ----------
test('the squares and the icons are what their scripts draw (if not: npm run art, npm run icons)', () => {
  for (const [path, content] of [...drawings(css), ...iconsNow()]) assert.equal(read(path), content, path);
  assert.equal(chips(40), chips(40), 'the grain of the stone is the same every time');
});
test('the lines of the English font are 1.3 times its size (if not: npm run fonts)', async () => {
  const files = readdirSync(join(ROOT, 'fonts')).filter((f) => f.startsWith('besley-'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const font = await plain(file), { gaps, ...lines } = lineOf(font);
    for (const [where, [up, down]] of Object.entries(lines)) assert.ok(Math.abs(up - LINE.ascent) < 0.002 && Math.abs(down - LINE.descent) < 0.002, `${file} ${where}: ${up} and ${down}`);
    assert.deepEqual(gaps, [0, 0]);
    assert.ok(withLine(font, LINE).equals(font), 'doing it again changes nothing');
  }
});

// ---------- The face ----------
const rgb = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
test('by day it is white paper, black ink and red lines', () => {
  const t = tokensOf(css, 'light'), [r, g, b] = rgb(t.rule);
  assert.equal(t.paper, '#ffffff');
  assert.ok(Math.max(...rgb(t.ink)) < 32, t.ink);
  assert.ok(r > g + 90 && r > b + 90, t.rule);
});
test('by night it is a rubbing: white on a black stone, not gray', () => {
  const t = tokensOf(css, 'dark'), stone = rgb(t.paper), chalk = rgb(t.ink);
  assert.ok(Math.max(...stone) < 24 && stone[0] >= stone[2], `${stone}: black, and rather warm than blue`);
  assert.ok(Math.min(...chalk) > 230, t.ink);
  assert.ok(read('art/mi-night.svg').includes(t.grain) && !read('art/mi-day.svg').includes(t.grain), 'the grain of the stone is only there at night');
});
test('besides the black and the red, the only colors are those of the tones', () => {
  const hue = ([r, g, b]) => { const max = Math.max(r, g, b), d = max - Math.min(r, g, b); return d < 40 ? null : max === r ? (60 * ((g - b) / d) + 360) % 360 : max === g ? 60 * ((b - r) / d) + 120 : 60 * ((r - g) / d) + 240; };
  for (const look of ['light', 'dark']) {
    const t = tokensOf(css, look), red = (h) => h === null || h > 340 || h < 30, own = ['t1', 't2', 't3', 't4', 't5'];
    assert.deepEqual(Object.entries(t).filter(([k, v]) => /^#[0-9a-f]{6}$/i.test(v) && !own.includes(k) && k !== 'good' && !red(hue(rgb(v)))).map(([k, v]) => `${look} --${k}: ${v}`), []);
    assert.equal(t.good, t.t3, 'the green of a right answer is the green of the 3rd tone');
  }
});
