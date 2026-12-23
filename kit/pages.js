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

/** Parts that stand side by side make one row. `boxes` are { top, height }, in reading order. */
export const rowsOf = (boxes) => boxes.reduce((rows, { top, height }, i) => {
  const last = rows.at(-1);
  return last && Math.abs(last.top - top) < 1 ? [...rows.slice(0, -1), { ...last, parts: [...last.parts, i], height: Math.max(last.height, height) }] : [...rows, { top, height, parts: [i] }];
}, []);

/** Pages as lists of part numbers. A row is never cut in two. */
export const pagesOf = (boxes, gap, room) => { const rows = rowsOf(boxes); return pack(rows.map((r) => r.height), gap, room).map((page) => page.flatMap((r) => rows[r].parts)); };

/** The page that holds a part. A place is named by its part, so turning the phone keeps it in view. */
export const pageOf = (pages, part) => Math.max(0, pages.findLastIndex((page) => page[0] <= part));

/** The largest size from `least` to `most` that fits, found by halving. `fits(size)` says whether one does. */
export const largest = (fits, least, most, tries = 7) => {
  const halve = (lo, hi, left) => { const mid = (lo + hi) / 2; return left === 0 ? lo : fits(mid) ? halve(mid, hi, left - 1) : halve(lo, mid, left - 1); };
  return fits(most) ? most : halve(least, most, tries);
};
