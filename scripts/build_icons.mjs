// Draws the icons of the app: 好, "good", in one square of the practice sheet, from the same
// stroke data as the app. The PNG files are made from these drawings: npm run icons.
//   node scripts/build_icons.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { shapesOf } from '../js/strokes.js';
import { tokensOf } from '../kit/tools/css.mjs';

const ROOT = join(import.meta.dirname, '..'), read = (path) => readFileSync(join(ROOT, path), 'utf8');
/** 好 with its left and top at `at`, and `size` wide. */
const good = (shapes, at, size, ink) => `<g fill="${ink}" transform="translate(${at} ${at}) scale(${size / 100})">${shapes.map((d) => `<path d="${d}"/>`).join('')}</g>`;
/** The lines inside the square, from one side to the other. */
const lines = (from, to, color, width) => { const mid = (from + to) / 2, dash = 5 * width; return `<path d="M${mid} ${from}V${to}M${from} ${mid}H${to}M${from} ${from} ${to} ${to}M${to} ${from} ${from} ${to}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash} ${dash * 0.7}"/>`; };
const svg = (inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${inside}</svg>\n`;

/** Both drawings as [path, content]. Pure. `icon` has its own frame; `plate` fills the whole tile, for phones that cut the corners off. */
export const icons = (shapes, { paper, ink, rule, trace }) => [
  ['icons/icon.svg', svg(`<rect x="16" y="16" width="480" height="480" rx="26" fill="${paper}" stroke="${rule}" stroke-width="24"/>${lines(28, 484, trace, 8)}${good(shapes, 58, 396, ink)}`)],
  ['icons/plate.svg', svg(`<path d="M0 0H512V512H0z" fill="${paper}"/>${lines(0, 512, trace, 8)}${good(shapes, 61, 390, ink)}`)],
];
export const iconsNow = () => { const strokes = [1, 2].map((n) => JSON.parse(read(`data/strokes-${n}.json`))).find((s) => s['好']); return icons(shapesOf(strokes['好']), tokensOf(read('css/hao-xue.css'), 'light')); };

if (import.meta.main) {
  mkdirSync(join(ROOT, 'icons'), { recursive: true });
  iconsNow().forEach(([path, content]) => { writeFileSync(join(ROOT, path), content); console.log(path); });
}
