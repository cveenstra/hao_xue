// The strokes of a character. The drawings (data/strokes-*.json) come in a box of 1024 by
// 1024 where y goes up; here the box is 100 by 100 and y goes down, as on a screen. Pure.
const r = (n) => Math.round(n * 10) / 10;
const toBox = (x, y) => [r(x / 10.24), r((900 - y) / 10.24)];
/** The shape of every stroke, as the path of an SVG. */
export const shapesOf = ({ strokes }) => strokes.map((d) => d.replace(/(-?[\d.]+)[\s,]+(-?[\d.]+)/g, (_, x, y) => toBox(Number(x), Number(y)).join(' ')));
/** The line that the pen follows in every stroke, as points. */
export const linesOf = ({ medians }) => medians.map((line) => line.map(([x, y]) => toBox(x, y)));
