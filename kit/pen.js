// Following a stroke with a finger. A stroke and a drawn line are lists of points in a box
// of 100 by 100. Pure.
const NEAR = 13;      // how far a drawn point may be from the stroke
const COVER = 0.72;   // the share of the stroke that has to be covered
const STRAY = 0.2;    // the share of the line that may wander off

const apart = ([ax, ay], [bx, by]) => Math.hypot(ax - bx, ay - by);
/** Points along a line, no more than `step` apart. */
export const along = (line, step = 3) => [line[0], ...line.slice(1).flatMap((b, i) => {
  const a = line[i], d = apart(a, b), n = Math.ceil(d / step) - 1;
  return [...Array.from({ length: Math.max(0, n) }, (_, k) => [a[0] + ((b[0] - a[0]) * (k + 1) * step) / d, a[1] + ((b[1] - a[1]) * (k + 1) * step) / d]), b];
})];
const near = (p, line, reach) => line.some((q) => apart(p, q) <= reach);
const share = (list, is) => list.filter(is).length / list.length;

/** Does a drawn line follow the stroke? `backwards` means: the right shape, from the wrong end. */
export const follows = (drawn, stroke) => {
  if (drawn.length < 2) return { ok: false, backwards: false };
  const line = along(drawn), guide = along(stroke), [start, end] = [stroke[0], stroke.at(-1)], [a, b] = [drawn[0], drawn.at(-1)];
  const fits = share(guide, (p) => near(p, line, NEAR)) >= COVER && share(line, (p) => !near(p, guide, NEAR * 1.6)) <= STRAY;
  const short = apart(start, end) < 8; // a dot, or a ring: it has no direction
  const forward = short || apart(a, start) + apart(b, end) <= apart(a, end) + apart(b, start);
  return { ok: fits && forward, backwards: fits && !forward };
};
