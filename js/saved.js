// How progress is kept in the browser. The first version of this app wrote
//
//   { v: 1, savedAt, xp, streak: { count, last }, daily: { date, xp }, lessons: { id: { done, best, at } },
//     items: { word: Card }, chars: { character: Card }, tones: { right, wrong }, settings }
//   Card  { b: 0 to 6, due, r: times right, w: times wrong, at, ... }     a character also has acc and traced
//
// and people have learned with it, so that is still what is written, and the first version can
// still read it. The kit counts its boxes from 1 and keeps all cards in one map; what the old
// format has no place for goes into three new fields: `done`, `days` and `cards`. Nothing is
// dropped on the way there or back, and a field that nobody knows stays. Pure.
const mapOf = (x, f) => Object.fromEntries(Object.entries(x ?? {}).map(f));
const only = (x, keep) => Object.fromEntries(Object.entries(x ?? {}).filter(keep));

const toCard = ({ b = 0, r = 0, w = 0, ...rest }) => ({ ...rest, box: b + 1, miss: w, seen: r + w });
const fromCard = ({ box, miss, seen, ...rest }) => ({ ...rest, b: box - 1, r: Math.max(0, seen - miss), w: miss });
/** The two kinds of cards that the first version had, and where it kept them. */
const HOMES = Object.freeze({ w: 'items', c: 'chars' });
const isOld = (key) => key.slice(0, 2) === 'w:' || key.slice(0, 2) === 'c:';
const SPEEDS = Object.freeze([[0.6, 'slow'], [0.8, 'normal'], [1, 'quick']]);

/** What is kept, as the kit wants it: { progress, settings }. */
export const unpack = ({ items, chars, cards, lessons, daily, settings, done, ...rest }) => ({
  progress: {
    ...rest, lessons: lessons ?? {}, today: daily, done: { ...mapOf(only(lessons, ([, l]) => l?.done), ([id]) => [id, 1]), ...done },
    srs: { ...cards, ...mapOf(items, ([id, c]) => [`w:${id}`, toCard(c)]), ...mapOf(chars, ([ch, c]) => [`c:${ch}`, toCard(c)]) },
  },
  settings: settings ? { ...settings, speed: SPEEDS.find(([n]) => n === settings.speed)?.[1] ?? settings.speed ?? 'normal', aloud: settings.audio ?? true } : {},
});

/** The kit's progress and settings, as they are kept. `isLesson` tells the lessons from other things that can be done. */
export const packFor = (isLesson) => ({ progress: { srs, today, done, lessons, tones, ...rest }, settings: { speed, aloud, ...settings } }, kept = {}) => {
  const home = (kind) => mapOf(only(srs, ([key]) => key.startsWith(`${kind}:`)), ([key, c]) => [key.slice(2), fromCard(c)]);
  return {
    v: 1, ...kept, ...rest, daily: today, done, tones: tones ?? { right: 0, wrong: 0 },
    lessons: { ...lessons, ...mapOf(only(done, ([id]) => isLesson(id)), ([id]) => [id, { best: 0, at: 0, ...lessons?.[id], done: true }]) },
    ...Object.fromEntries(Object.entries(HOMES).map(([kind, name]) => [name, home(kind)])), cards: only(srs, ([key]) => !isOld(key)),
    settings: { ...kept.settings, ...settings, audio: aloud ?? true, speed: SPEEDS.find(([, name]) => name === speed)?.[0] ?? 0.8 },
  };
};
