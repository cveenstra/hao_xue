// When a card comes back. A card is { box, due, miss, seen }. Its box says how well it
// sits, and each box waits longer than the one before. Days are texts like '2026-12-23'.
// Pure: the day of today is always given.

/** Days that box 1, 2, 3 … waits. A miss puts a card back in box 1, which is due at once. */
export const WAITS = Object.freeze([0, 1, 3, 7, 16, 35, 80]);

const noon = (day) => Date.parse(`${day}T12:00:00Z`);
export const isDay = (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(noon(x)) && new Date(noon(x)).toISOString().startsWith(x);
export const addDays = (day, n) => new Date(noon(day) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);

const wait = (box) => WAITS[Math.min(Math.max(box, 1), WAITS.length) - 1];
/** The day a card was put in the box it is in. It is not saved, but its due day tells. */
const putThere = (card) => addDays(card.due, -wait(card.box));

/** A card after an answer. It goes up one box a day at most: five right answers in one lesson are still one day's work. */
export const graded = (card, ok, today) => {
  const was = card ?? { box: 1, due: today, miss: 0, seen: 0 }, seen = was.seen + 1;
  if (!ok) return { ...was, seen, box: 1, due: today, miss: was.miss + 1 };
  if (was.box > 1 && putThere(was) === today) return { ...was, seen };
  const box = Math.min(was.box + 1, WAITS.length);
  return { ...was, seen, box, due: addDays(today, wait(box)) };
};

/** The keys of the cards that are due: the shakiest first, then the most missed, then the oldest. */
export const due = (cards, today) => Object.entries(cards).filter(([, c]) => c.due <= today)
  .toSorted(([k, a], [l, b]) => a.box - b.box || b.miss - a.miss || (a.due < b.due ? -1 : a.due > b.due ? 1 : k < l ? -1 : 1)).map(([key]) => key);

/** 0 for a card never seen, up to 5 for one that sits. */
export const strength = (card) => Math.min(card?.box ?? 0, 5);
