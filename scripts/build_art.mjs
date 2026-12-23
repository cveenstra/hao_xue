// Draws the squares of the practice sheet, 米字格, for day and for night, in the colors of
// css/hao-xue.css.
//   node scripts/build_art.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { roll, seedOf } from '../kit/dice.js';
import { tokensOf } from '../kit/tools/css.mjs';

const ROOT = join(import.meta.dirname, '..');
/** The grain of the stone: `n` small chips, each a crooked triangle, where the paper of a rubbing took no ink. The same every time. Pure. */
export const chips = (n) => {
  const dice = (...parts) => roll(seedOf('stone', ...parts)), tenths = (x) => Math.round(10 * x) / 10;
  return Array.from({ length: n }, (_, i) => { const size = 0.5 + 3 * dice(i, 'size') ** 5, by = (k) => tenths(size * (2 * dice(i, k) - 1)); return `M${tenths(98 * dice(i, 'x') + 1)} ${tenths(98 * dice(i, 'y') + 1)}l${by('a')} ${by('b')} ${by('c')} ${by('d')}z`; }).join('');
};
/** One square: a cross and the two diagonals in dashes, and at night the grain of the stone behind them. Pure. */
export const square = ({ thin, grain }) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">${grain ? `<path d="${chips(150)}" fill="${grain}"/>` : ''}<path d="M0 0 100 100M100 0 0 100M50 0V100M0 50H100" fill="none" stroke="${thin}" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/></svg>\n`;
/** Every drawing as [path, content]. */
export const drawings = (css) => [['light', 'day'], ['dark', 'night']].map(([look, name]) => [`art/mi-${name}.svg`, square(tokensOf(css, look))]);

if (import.meta.main) {
  mkdirSync(join(ROOT, 'art'), { recursive: true });
  drawings(readFileSync(join(ROOT, 'css/hao-xue.css'), 'utf8')).forEach(([path, content]) => { writeFileSync(join(ROOT, path), content); console.log(path); });
}
