// Looks into the cut fonts with HarfBuzz, the engine that browsers use: is every character
// there, does every point sit on its letter, and how high and deep does the ink go.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { inTurn } from './files.mjs';

const unquoted = (css) => [...css.matchAll(/@font-face \{([^}]*)\}/g)].map(([, body]) => ({ family: body.match(/font-family: '([^']+)'/)[1], file: body.match(/url\('([^']+)'\)/)[1], codes: new Set(body.match(/unicode-range: ([^;]+);/)[1].split(', ').flatMap((r) => { const [a, b = a] = r.slice(2).split('-').map((x) => parseInt(x, 16)); return Array.from({ length: b - a + 1 }, (_, i) => a + i); })) }));

/** The fonts of the site, ready to shape with. `at` is the weight to look at. */
export const openFonts = async (config, at = 500) => {
  const require = createRequire(join(config.root, 'package.json')), { convert } = require('fontverter'), hb = await import(require.resolve('harfbuzzjs').replace(/harfbuzz\.js$/, 'index.mjs'));
  const faces = await inTurn(unquoted(readFileSync(join(config.root, 'fonts/fonts.css'), 'utf8')), async ({ family, file, codes }) => {
    const face = new hb.Face(new hb.Blob(new Uint8Array(await convert(readFileSync(join(config.root, 'fonts', file)), 'truetype')).buffer)), font = new hb.Font(face);
    try { font.setVariations([new hb.Variation('wght', at)]); } catch { /* one weight only */ }
    return { family, file, codes, font, em: face.upem, has: new Set(face.collectUnicodes()) };
  });
  const faceFor = (family, code) => faces.find((f) => f.family === family && f.codes.has(code));
  const shape = (face, text, { lang, script, direction }) => {
    const buffer = new hb.Buffer(); buffer.addText(text); buffer.setDirection(direction === 'rtl' ? hb.Direction.RTL : hb.Direction.LTR); buffer.setScript(script); buffer.setLanguage(lang);
    hb.shape(face.font, buffer);
    const infos = buffer.getGlyphInfos(), places = buffer.getGlyphPositions();
    return infos.reduce(({ x, glyphs }, g, i) => {
      const p = places[i], e = face.font.glyphExtents(g.codepoint), left = x + p.xOffset + (e?.xBearing ?? 0), top = p.yOffset + (e?.yBearing ?? 0);
      return { x: x + p.xAdvance, glyphs: [...glyphs, { id: g.codepoint, cluster: g.cluster, from: x / face.em, wide: p.xAdvance / face.em, ink: e && e.width ? { left: left / face.em, right: (left + e.width) / face.em, top: top / face.em, bottom: (top + e.height) / face.em } : null }] };
    }, { x: 0, glyphs: [] }).glyphs;
  };
  const metrics = (face) => { const { ascender, descender } = face.font.hExtents(); return { up: ascender / face.em, down: -descender / face.em }; };
  return { faces, faceFor, shape, metrics };
};
