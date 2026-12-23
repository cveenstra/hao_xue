// The fonts of the app this kit is in: every character that it can show is there, every
// point sits on its letter, and no line cuts off what reaches above or below it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import config from '../../app.config.mjs';
import { tokensOf } from '../tools/css.mjs';
import { siteText } from '../tools/files.mjs';
import { ranges, share, wantedIn } from '../tools/make-fonts.mjs';
import { shownText } from '../tools/screens.mjs';
import { openFonts } from '../tools/shape.mjs';

const css = config.styles.map((f) => readFileSync(join(config.root, f), 'utf8')).join('\n'), line = Number(tokensOf(css, 'light')['script-line']);
const WEIGHTS = [500, 600, 700];
/** The words of a text, each with only the signs of its script: how signs stand together is a matter of the whole word. */
const wordsOf = ({ script, texts }) => [...new Set(texts.flatMap((t) => t.split(/\s+/)).map((w) => (w.match(new RegExp(`\\p{Script_Extensions=${script}}`, 'gu')) ?? []).join('')))].filter((w) => /\p{L}/u.test(w));

test('characters are shared out: the first file that has one shows it', () => {
  assert.equal(ranges([65, 66, 67, 97, 0x5d0]), 'U+41-43, U+61, U+5D0');
  assert.deepEqual(share([1, 2, 3, 4], [new Set([1, 2]), new Set([2, 3])]), { left: [4], parts: [[1, 2], [3]] });
  assert.deepEqual(wantedIn('ab\n\u200fa'), [97, 98]);
});
test('the fonts have every character that the app can show, and no other', async () => {
  const { faces, shape } = await openFonts(config), text = siteText(config) + shownText(config.load());
  for (const { family, also = '', only } of config.fonts) {
    const mine = faces.filter((f) => f.family === family), wanted = wantedIn((only ? only(text) : text) + also), named = (codes) => codes.map((c) => `${String.fromCodePoint(c)} U+${c.toString(16)}`);
    assert.deepEqual(named(wanted.filter((c) => !mine.some((f) => f.codes.has(c)))), [], `${family}: run npm run fonts`);
    assert.deepEqual(named(mine.flatMap((f) => [...f.codes]).filter((c) => !wanted.includes(c))), [], `${family} has what is never shown: run npm run fonts`);
    for (const f of mine) {
      assert.deepEqual([...f.codes].filter((c) => !f.has.has(c)), [], `${f.file} does not have what fonts.css says`);
      assert.ok([...f.codes].some((c) => shape(f, String.fromCodePoint(c), { lang: 'en', script: 'Latn', direction: 'ltr' }).some((g) => g.ink)), `${f.file} has only spaces, and a browser takes no font without ink: let it have one more sign`);
    }
  }
});
test('the font does not pull two words together: the space between them is as wide as it should be', async () => {
  const { faces, faceFor, shape } = await openFonts(config), letters = String.fromCodePoint(...Array.from({ length: 95 }, (_, i) => 32 + i)).match(/[a-z.,]/gi);
  for (const { family } of config.fonts) {
    const face = faceFor(family, 32), wide = (text) => shape(face, text, { lang: 'en', script: 'Latn', direction: 'ltr' }).reduce((sum, g) => sum + g.wide, 0), mine = letters.filter((c) => face?.codes.has(c.codePointAt(0)));
    const tight = mine.flatMap((a) => mine.filter((b) => wide(`${a} ${b}`) - wide(a) - wide(b) < 0.8 * wide(' ')).map((b) => `${a} ${b}`));
    assert.deepEqual(tight.slice(0, 5), [], `${family}: give the space a file of its own in app.config.mjs, { file, only: ' \\u00a0\\u00b7' }, before the others`);
    assert.ok(faces.length);
  }
});
test('every font has the space: browsers take the height of a line from the first font that has one', async () => {
  const { faces } = await openFonts(config);
  for (const { family } of config.fonts) assert.ok(faces.some((f) => f.family === family && f.codes.has(32)), `${family}: without a space of its own its lines are as high as those of another font, a different one on each device`);
});
test('every word is written with real signs, and each point stands over or under its letter', async () => {
  const how = config.shaped(), { faceFor, shape } = await openFonts(config, 600), family = config.fonts[0].family;
  for (const word of wordsOf(how)) {
    const glyphs = shape(faceFor(family, word.codePointAt(0)), word, how), starts = [...new Set(glyphs.map((g) => g.cluster)), word.length].toSorted((a, b) => a - b);
    assert.ok(glyphs.every((g) => g.id !== 0), `${word}: a sign is missing`);
    for (const [i, start] of starts.slice(0, -1).entries()) {
      if (!/^\p{L}\p{Mn}+$/u.test(word.slice(start, starts[i + 1]))) continue; // a second letter, or a vowel sign that has a place of its own
      const mine = glyphs.filter((g) => g.cluster === start && g.ink), base = mine.toSorted((a, b) => (b.ink.right - b.ink.left) * (b.ink.top - b.ink.bottom) - (a.ink.right - a.ink.left) * (a.ink.top - a.ink.bottom))[0];
      for (const g of mine) assert.ok(g.ink.left > base.ink.left - 0.2 && g.ink.right < base.ink.right + 0.2, `${word}: a point stands beside its letter`);
    }
  }
});
test('nothing is cut off above or below: the line of the writing is higher than its ink', async () => {
  const how = config.shaped(), family = config.fonts[0].family, words = wordsOf(how);
  assert.ok(words.length > 9 && line > 1, `${words.length} words, --script-line ${line}`);
  for (const weight of WEIGHTS) {
    const { faceFor, shape, metrics } = await openFonts(config, weight);
    // The room that a line has beyond its font is shared out: half of it above, half below.
    const needs = words.map((word) => {
      const face = faceFor(family, word.codePointAt(0)), { up, down } = metrics(face), ink = shape(face, word, how).flatMap((g) => (g.ink ? [g.ink] : []));
      return { word, line: up + down + 2 * Math.max(0, ...ink.map((i) => i.top - up), ...ink.map((i) => -i.bottom - down)) };
    }), most = needs.toSorted((a, b) => b.line - a.line)[0];
    assert.ok(line >= most.line - 0.002, `--script-line is ${line}; ${most.word} at weight ${weight} needs ${(Math.ceil(most.line * 100) / 100).toFixed(2)}`);
  }
});
test('the fonts are small, come from the repository, and their license is with them', () => {
  const list = readFileSync(join(config.root, 'fonts/fonts.css'), 'utf8'), files = [...list.matchAll(/url\('([^']+)'\)/g)].map(([, f]) => f);
  assert.ok(files.length && files.every((f) => existsSync(join(config.root, 'fonts', f))), files.join());
  assert.ok(files.reduce((sum, f) => sum + statSync(join(config.root, 'fonts', f)).size, 0) < (config.fontBytes ?? 80_000));
  assert.match(readFileSync(join(config.root, 'fonts/LICENSE.txt'), 'utf8'), /SIL OPEN FONT LICENSE/i);
});
