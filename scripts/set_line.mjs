// Besley, the font of the English text, asks for lines of 1.68 times its size: far more than
// its letters need, so every button and every line would count as too full. This writes
// other numbers into fonts/besley-*.woff2: 1.3 times its size, with the capitals in the
// middle. No letter is changed. It runs after the fonts are cut: npm run fonts.
//   node scripts/set_line.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { convert } = createRequire(import.meta.url)('fontverter'), FONTS = join(import.meta.dirname, '../fonts');
export const LINE = Object.freeze({ ascent: 1, descent: 0.3 });

/** Where the tables of a font file are: { name: { at, length, entry } }. */
const tablesOf = (font) => Object.fromEntries(Array.from({ length: font.readUInt16BE(4) }, (_, i) => 12 + 16 * i).map((entry) => [font.toString('latin1', entry, entry + 4), { entry, at: font.readUInt32BE(entry + 8), length: font.readUInt32BE(entry + 12) }]));
/** How high a line is, in sizes of the font: what each of the three places in the file says. */
export const lineOf = (font) => {
  const t = tablesOf(font), unit = font.readUInt16BE(t.head.at + 18), h = t.hhea.at, o = t['OS/2'].at, pair = (up, down) => [up / unit, down / unit];
  return { hhea: pair(font.readInt16BE(h + 4), -font.readInt16BE(h + 6)), typo: pair(font.readInt16BE(o + 68), -font.readInt16BE(o + 70)), win: pair(font.readUInt16BE(o + 74), font.readUInt16BE(o + 76)), gaps: [font.readInt16BE(h + 8), font.readInt16BE(o + 72)] };
};
const sum = (font, at, length) => Array.from({ length: Math.ceil(length / 4) }, (_, i) => [0, 1, 2, 3].reduce((n, k) => n * 256 + (font[at + 4 * i + k] ?? 0), 0)).reduce((n, x) => (n + x) % 2 ** 32, 0);
/** The same font with another line. Pure: gives a new file. */
export const withLine = (font, { ascent, descent }) => {
  const t = tablesOf(font), unit = font.readUInt16BE(t.head.at + 18), up = Math.round(ascent * unit), down = Math.round(descent * unit), next = Buffer.from(font);
  const at = (table, place, value) => next.writeInt16BE(value, t[table].at + place);
  [['hhea', 4, up], ['hhea', 6, -down], ['hhea', 8, 0], ['OS/2', 68, up], ['OS/2', 70, -down], ['OS/2', 72, 0], ['OS/2', 74, up], ['OS/2', 76, down]].forEach((x) => at(...x));
  next.writeUInt32BE(0, t.head.at + 8);
  Object.values(t).forEach(({ entry, at: from, length }) => next.writeUInt32BE(sum(next, from, length), entry + 4));
  next.writeUInt32BE((0xb1b0afba - sum(next, 0, next.length) + 2 ** 32) % 2 ** 32, t.head.at + 8);
  return next;
};
export const plain = async (file) => Buffer.from(await convert(readFileSync(join(FONTS, file)), 'truetype'));

if (import.meta.main) {
  const files = readdirSync(FONTS).filter((f) => /^besley-\d+\.woff2$/.test(f));
  for (const file of files) { const font = await plain(file), next = await convert(withLine(font, LINE), 'woff2'); writeFileSync(join(FONTS, file), next); console.log(`fonts/${file}: lines of ${LINE.ascent + LINE.descent} instead of ${lineOf(font).hhea.reduce((a, b) => a + b).toFixed(2)}, ${(next.length / 1024).toFixed(1)} kB`); }
}
