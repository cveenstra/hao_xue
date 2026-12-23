// Where a learner is in the course. Pure: works on an app and on progress (progress.js).
import { due } from './spacing.js';

/** A card is learned once it was right and has to come back another day. Words of a finished lesson count until one is missed. */
export const isLearned = (progress, key, done = false) => (progress.srs[key] ? progress.srs[key].box > 1 : done);
const learnedOf = (progress, lesson) => lesson.keys.filter((key) => isLearned(progress, key, lesson.id in progress.done)).length;
export const shareOf = (progress, lesson) => learnedOf(progress, lesson) / lesson.keys.length;

const finishedUnit = (progress, unit) => unit.lessons.every((l) => l.id in progress.done);
/** A unit is open when the one before it is finished, or once anything in it is: a lesson, or its test. Nothing has to stay closed. */
const openAt = (app, progress, i) => i === 0 || finishedUnit(progress, app.units[i - 1]) || app.units[i].lessons.some((l) => l.id in progress.done);

/** For every unit: how much of it is learned, whether it is open, and whether all its lessons are done. */
export const standings = (app, progress) => app.units.map((u, i) => {
  const total = new Set(u.lessons.flatMap((l) => l.keys)).size, learned = new Set(u.lessons.flatMap((l) => l.keys.filter((key) => isLearned(progress, key, l.id in progress.done)))).size;
  return { id: u.id, name: u.name, open: openAt(app, progress, i), done: finishedUnit(progress, u), learned, total, share: learned / total };
});

export const unitOf = (app, id) => app.units.find((u) => u.id === id);
export const unitWith = (app, lessonId) => app.units.find((u) => u.lessons.some((l) => l.id === lessonId));
export const lessonOf = (app, id) => unitWith(app, id)?.lessons.find((l) => l.id === id);
/** The next new lesson: the first one not done in a unit that is open. */
export const nextLesson = (app, progress) => app.units.flatMap((u, i) => (openAt(app, progress, i) ? u.lessons : [])).find((l) => !(l.id in progress.done)) ?? null;

export const AT_ONCE = 12; // cards in one round of review
/** The cards that are due today and that the course still has. */
export const dueCards = (app, progress, today) => due(progress.srs, today).filter(app.knows);
