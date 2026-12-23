// Chance that can be repeated. A seed is a number, and the same seed always gives the
// same order. There is no hidden state: whoever needs two different orders asks with two
// different seeds. Pure.

/** A seed made from words and numbers: `seedOf(7, 'options', 'water')`. */
export const seedOf = (...parts) => [...parts.join('|')].reduce((n, c) => Math.imul(n ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);

/** The i-th number of a seed, from 0 up to 1. */
export const roll = (seed, i = 0) => {
  const a = (seed + Math.imul(i + 1, 0x6d2b79f5)) >>> 0;
  const t = Math.imul(a ^ (a >>> 15), 1 | a), u = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((u ^ (u >>> 14)) >>> 0) / 4294967296;
};

export const shuffled = (seed, list) => list.map((x, i) => [roll(seed, i), x]).toSorted(([a], [b]) => a - b).map(([, x]) => x);
export const some = (seed, list, n) => shuffled(seed, list).slice(0, Math.max(0, n));
export const one = (seed, list) => list[Math.floor(roll(seed) * list.length)];

/** Takes from the front of a list, up to `n`, and leaves out whatever clashes with one it has. */
export const apart = (list, n, clash) => list.reduce((got, x) => (got.length < n && !got.some((y) => clash(x, y)) ? [...got, x] : got), []);
/** The first of each kind, by what `of` says it is. */
export const unlike = (list, of) => [...new Map(list.toReversed().map((x) => [of(x), x])).values()].toReversed().toSorted((a, b) => list.indexOf(a) - list.indexOf(b));
