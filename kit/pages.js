// Putting the parts of a page on as many pages as the window needs. Sizes are in pixels. Pure.

const greedy = (heights, gap, room) => heights.reduce((pages, h, i) => {
  const last = pages.at(-1), taken = last.reduce((sum, j) => sum + heights[j] + gap, 0);
  return last.length && taken + h > room ? [...pages, [i]] : [...pages.slice(0, -1), [...last, i]];
}, [[]]);

/** As few pages as fit, and then as even as they can be. Gives lists of row numbers. */
export const pack = (heights, gap, room) => {
  const few = greedy(heights, gap, room);
  const even = (lo, hi) => {
    if (hi - lo < 1) return greedy(heights, gap, hi);
    const mid = (lo + hi) / 2;
    return greedy(heights, gap, mid).length <= few.length ? even(lo, mid) : even(mid, hi);
  };
  return few.length < 2 ? few : even(0, room);
};

/** Parts that stand side by side make one row. `boxes` are { top, height, leads? }, in reading order. */
export const rowsOf = (boxes) => boxes.reduce((rows, { top, height, leads = false }, i) => {
  const last = rows.at(-1);
  return last && Math.abs(last.top - top) < 1 ? [...rows.slice(0, -1), { ...last, parts: [...last.parts, i], height: Math.max(last.height, height) }] : [...rows, { top, height, leads, parts: [i] }];
}, []);
/** What leads, such as a heading, is never the last thing on a page: its row goes with the one after it, if a page can hold both. */
const withNext = (rows, gap, room) => rows.reduceRight((all, r) => (r.leads && all.length && r.height + gap + all[0].height <= room ? [{ ...r, parts: [...r.parts, ...all[0].parts], height: r.height + gap + all[0].height }, ...all.slice(1)] : [r, ...all]), []);

/** Pages as lists of part numbers. A row is never cut in two. */
export const pagesOf = (boxes, gap, room) => { const rows = withNext(rowsOf(boxes), gap, room); return pack(rows.map((r) => r.height), gap, room).map((page) => page.flatMap((r) => rows[r].parts)); };

/** The page that holds a part. A place is named by its part, so turning the phone keeps it in view. */
export const pageOf = (pages, part) => Math.max(0, pages.findLastIndex((page) => page[0] <= part));

/**
 * The largest size from `least` to `most` that fits, found by halving. `fits(size)` says whether one does.
 * The normal size, 1, is tried by itself: writing that has room for it is never a hair smaller.
 */
export const largest = (fits, least, most, tries = 7) => {
  const halve = (lo, hi, left) => { const mid = (lo + hi) / 2; return left === 0 ? lo : fits(mid) ? halve(mid, hi, left - 1) : halve(lo, mid, left - 1); };
  if (fits(most)) return most;
  if (least >= 1 || most <= 1) return halve(least, most, tries);
  return fits(1) ? halve(1, most, tries) : halve(least, 1, tries);
};
/**
 * How much smaller a word is set, so that its place holds it. `share` sets it at a size, and says
 * how much of it is seen then: 1 is all of it. Where letters are set on whole pixels, the width
 * of a word follows its size in steps, so it is looked at again, and then gets clearly smaller.
 */
const ROUNDS = 5;
export const holdOf = (share, hold = 1, rounds = ROUNDS) => {
  const seen = share(hold);
  return seen >= 1 || !rounds ? hold : holdOf(share, hold * Math.min(seen * 0.99, rounds < ROUNDS ? 0.96 : 1), rounds - 1);
};
