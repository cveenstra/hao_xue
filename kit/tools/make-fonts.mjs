// Cuts the fonts down to the characters that the app can show, and writes fonts/*.woff2 and
// fonts/fonts.css. Run it after a change to the text (npm run fonts). A test fails while a
// character is missing, and while one is there that is never shown. The sources are the font
// packages named in app.config.mjs: `files` are names, or { file, only } to take no more than
// those characters from a file. `license` is the name of the file with the font's license,
// where that is not LICENSE.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { inTurn, loadConfig, siteText } from './files.mjs';
import { shownText } from './screens.mjs';

/** Characters as a list of ranges, for unicode-range in CSS. Pure. */
export const ranges = (codes) => {
  const runs = [...codes].toSorted((a, b) => a - b).reduce((all, c) => (all.length && all.at(-1)[1] === c - 1 ? [...all.slice(0, -1), [all.at(-1)[0], c]] : [...all, [c, c]]), []);
  return runs.map(([a, b]) => `U+${a.toString(16).toUpperCase()}${a === b ? '' : `-${b.toString(16).toUpperCase()}`}`).join(', ');
};
/** Which file shows which character: the first one that has it. Pure. */
export const share = (wanted, sets) => sets.reduce(({ left, parts }, has) => ({ left: left.filter((c) => !has.has(c)), parts: [...parts, left.filter((c) => has.has(c))] }), { left: [...wanted], parts: [] });
/** The characters of a text that need a font: no line ends, no marks for the direction. Pure. */
export const wantedIn = (text) => [...new Set(text)].map((c) => c.codePointAt(0)).filter((c) => c > 31 && c !== 0x7f && !(c >= 0x200b && c <= 0x200f) && !(c >= 0xfe00 && c <= 0xfe0f)).toSorted((a, b) => a - b);

const main = async () => {
  const config = await loadConfig(), require = createRequire(join(config.root, 'package.json')), subset = require('subset-font'), hb = await import(require.resolve('harfbuzzjs').replace(/harfbuzz\.js$/, 'index.mjs')), { convert } = require('fontverter');
  const out = join(config.root, 'fonts'), text = siteText(config) + shownText(config.load());
  mkdirSync(out, { recursive: true });
  readdirSync(out).filter((f) => f.endsWith('.woff2')).forEach((f) => rmSync(join(out, f)));
  const faces = await inTurn(config.fonts, async (font) => {
    const sources = font.files.map((f) => readFileSync(join(config.root, 'node_modules', font.from, f.file ?? f)));
    const sets = await inTurn(sources, async (s, i) => { const face = new hb.Face(new hb.Blob(new Uint8Array(await convert(s, 'truetype')).buffer)), { only } = font.files[i]; return new Set(face.collectUnicodes().filter((c) => !only || only.includes(String.fromCodePoint(c)))); });
    const { parts } = share(wantedIn(`${font.only ? font.only(text) : text}${font.also ?? ''}`), sets);
    return inTurn(parts, async (codes, i) => {
      if (!codes.length) return '';
      const name = `${font.out}-${i + 1}.woff2`, cut = await subset(sources[i], String.fromCodePoint(...codes), { targetFormat: 'woff2', ...(font.axes ? { variationAxes: font.axes } : {}) });
      writeFileSync(join(out, name), cut);
      console.log(`fonts/${name}: ${codes.length} characters, ${(cut.length / 1024).toFixed(1)} kB`);
      return `@font-face { font-family: '${font.family}'; font-weight: ${font.weight}; font-display: block; src: url('${name}') format('woff2'); unicode-range: ${ranges(codes)}; }\n`;
    });
  });
  writeFileSync(join(out, 'fonts.css'), `/* Written by kit/tools/make-fonts.mjs. The license is in LICENSE.txt. */\n${faces.flat().join('')}`);
  writeFileSync(join(out, 'LICENSE.txt'), config.fonts.map((f) => readFileSync(join(config.root, 'node_modules', f.from, f.license ?? 'LICENSE'), 'utf8')).filter((x, i, all) => all.indexOf(x) === i).join('\n\n'));
};
if (import.meta.main) await main();
