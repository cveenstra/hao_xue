// The whole state of the app, and what each action does to it. Pure: today's date, a seed for
// chance and the pages that fit come with the action.
//
//   { place: { sheet, id, part }, trail: [Place], sitting, paused, progress, settings,
//     today, voice, typed, sure, said }
//     part: the number of the first piece of the page on the screen ('last' for the last page)
//     trail: where Back goes. paused: a sitting that was left in the middle, to go on with
//     typed: the words in the look-up. sure: asked before starting over
//     said: a short message about a backup
import { AT_ONCE, dueCards, nextLesson, standings, unitOf, unitWith } from './course.js';
import { OWN_SHEETS } from './names.js';
import { pageOf } from './pages.js';
import { join, startedOver, tidy } from './progress.js';
import { answer, begin as beginSitting, isSettled, onward, stepOf } from './sitting.js';
import { changed, readSettings } from './settings.js';

const HOME = Object.freeze({ sheet: 'today', id: '', part: 0 });
/** The start of a visit. `kept` is what was saved, `settings` what was saved apart from it. */
export const begin = (app, { kept = {}, settings = null, today, voice = false, open = null }) => {
  const read = app.saved.unpack(kept ?? {});
  const fresh = { place: HOME, trail: [], sitting: null, paused: null, progress: tidy(read.progress), settings: readSettings(app, settings ?? read.settings), today, voice, typed: '', sure: false, said: null };
  return open ? { ...fresh, ...open } : fresh;
};
/** What goes into the storage. `kept` is what was there: its unknown fields stay. `at` is the time. */
export const saved = (app, state, kept, at) => ({ kept: app.saved.pack({ progress: at ? { ...state.progress, savedAt: at } : state.progress, settings: state.settings }, kept ?? {}), settings: state.settings });
/** What brings a visitor back to the same screen after a reload. */
export const openPart = ({ place, trail, sitting, paused }) => ({ place, trail, sitting, paused });

export const ctxOf = (state) => ({ settings: state.settings, progress: state.progress, today: state.today, voice: state.voice });
export const placeOf = (id, part = 0) => { const at = id.indexOf('/'); return at < 0 ? { sheet: id, id: '', part } : { sheet: id.slice(0, at), id: id.slice(at + 1), part }; };
/** Whether there is such a page. */
export const isPlace = (app, { sheet, id }) => (sheet === 'unit' ? Boolean(unitOf(app, id)) : OWN_SHEETS.includes(sheet) || Boolean(app.sheets[sheet]?.ids.includes(id)));
export const nameOf = ({ sheet, id }) => (id ? `${sheet}/${id}` : sheet);
export const kindOf = (app, state) => app.kinds[stepOf(state.sitting).kind];
export const shownOf = (app, state) => kindOf(app, state).show(stepOf(state.sitting), ctxOf(state));

/** The unit that the learner is in: that of the next lesson; when all are done, the one that needs practice most. */
export const unitNow = (app, progress) => { const l = nextLesson(app, progress); return l ? unitWith(app, l.id).id : standings(app, progress).toSorted((a, b) => a.share - b.share)[0].id; };
/** Every tab: [id, name, icon, the page it leads to]. */
export const tabsOf = (app, state) => [['today', 'Today', 'today', 'today'], ['course', 'Course', 'course', `unit/${unitNow(app, state.progress)}`], ...app.tabs.map((t) => [t.id, t.name, t.icon, t.sheet]), ['words', 'Words', 'words', 'words']];
/** Today's sitting: the cards that are due, then the next new lesson, or practice when there is none. */
export const plan = (app, state) => {
  const due = dueCards(app, state.progress, state.today).slice(0, AT_ONCE), lesson = nextLesson(app, state.progress);
  return { due, lesson, then: lesson ? `lesson/${lesson.id}` : `practice/${unitNow(app, state.progress)}` };
};

const start = (app, state, id, seed) => {
  if (state.paused?.what === id) return { ...state, sitting: state.paused, paused: null, said: null };
  const { sheet: name, id: of } = placeOf(id), maker = app.sittings[name], today = id === 'today' ? plan(app, state) : null;
  if (today) return today.due.length ? start(app, { ...state, dayPlan: today }, 'review', seed) : start(app, state, today.then, seed);
  const { dayPlan, ...rest } = state, about = name === 'review' ? dueCards(app, state.progress, state.today).slice(0, AT_ONCE) : maker?.ids.includes(of) ? of : null;
  const made = about === null ? null : maker?.make(ctxOf(rest), about, seed);
  if (!made?.steps.length) return dayPlan ? start(app, rest, dayPlan.then, seed) : rest;
  return { ...rest, said: null, sitting: beginSitting({ ...made, ...(dayPlan ? { then: dayPlan.then } : {}) }, id, standings(app, state.progress)) };
};
/** Closes a sitting. A finished one leads to the page above it. One that is left in the middle can be gone on with, from today's page; one that has hardly begun leaves you where you were. */
const closed = (state) => {
  const { sitting } = state, rest = { ...state, sitting: null };
  if (sitting.result) return { ...rest, place: { part: 0, id: '', ...(sitting.up ?? HOME) }, trail: [] };
  return sitting.i > 0 ? { ...rest, paused: sitting, place: HOME, trail: [] } : rest;
};
const same = (a, b) => a.sheet === b.sheet && a.id === b.id;
const go = (state, place) => (same(state.place, place) ? { ...state, place } : { ...state, place, trail: [...state.trail, state.place].slice(-30), sure: false, said: null });
/** Where Back goes from here: where you came from, or up; from the page of a tab, to today. */
const back = (app, state) => {
  if (state.sitting) return closed(state);
  const up = tabsOf(app, state).some((t) => t.at(-1) === nameOf(state.place)) ? HOME : app.sheets[state.place.sheet]?.show(ctxOf(state), state.place.id).up ?? { unit: { sheet: 'units' }, settings: { sheet: 'more' }, backup: { sheet: 'more' }, over: { sheet: 'more' } }[state.place.sheet] ?? HOME;
  return { ...state, sure: false, said: null, place: state.trail.at(-1) ?? { id: '', part: 0, ...up }, trail: state.trail.slice(0, -1) };
};
/** Turns a page. After the last one comes the neighbor, when there is one. */
const turn = (state, by, pages, beside) => {
  const at = state.place.part === 'last' ? pages.length - 1 : pageOf(pages, state.place.part), page = pages[at + by], other = by > 0 ? beside?.next : beside?.prev;
  if (page) return { ...state, place: { ...state.place, part: page[0] } };
  return other ? { ...state, place: { id: '', ...other, part: by > 0 ? 0 : 'last' } } : state;
};

const settled = (app, state, action) => { const { sitting, progress } = answer(state.sitting, state.progress, kindOf(app, state), shownOf(app, state), { ...action, today: state.today, ctx: ctxOf(state) }); return { ...state, sitting, progress }; };
const on = (app, state, seed) => {
  if (state.sitting.result) return state.sitting.then ? start(app, { ...state, sitting: null }, state.sitting.then, seed) : closed(state);
  const { sitting, progress } = onward(state.sitting, state.progress, kindOf(app, state), state.today);
  return { ...state, sitting, progress };
};

const IN_SITTING = new Set(['pick', 'text', 'check', 'tile', 'hints', 'pair', 'stroke', 'turn', 'knew', 'gloss', 'show']);
const DO = {
  go: (app, s, { id }) => (isPlace(app, placeOf(id)) ? go(s, placeOf(id)) : s),
  tab: (app, s, { id }) => (isPlace(app, placeOf(id)) ? { ...s, place: placeOf(id), trail: [], sure: false, said: null } : s),
  back: (app, s) => back(app, s),
  page: (_, s, { by, pages, beside }) => turn(s, by, pages, beside),
  start: (app, s, { id, seed }) => start(app, s, id, seed),
  leave: (_, s) => (s.sitting ? closed(s) : s),
  on: (app, s, { seed }) => (s.sitting ? on(app, s, seed) : s),
  set: (app, s, { id }) => ({ ...s, settings: changed(app, s.settings, id) }),
  typed: (_, s, { text }) => ({ ...s, typed: text, place: { ...s.place, part: 0 } }),
  over: (_, s, { at }) => (s.sure ? { ...s, progress: startedOver(at), paused: null, sure: false, said: 'Done. You start from the first lesson.' } : { ...s, sure: true, said: null }),
  keep: (_, s) => ({ ...s, sure: false }),
  join: (app, s, { kept, settings, said = s.said }) => ({ ...s, progress: join(s.progress, app.saved.unpack(kept).progress), ...(settings ? { settings: readSettings(app, settings) } : {}), said }),
  tell: (_, s, { said }) => ({ ...s, said }),
  voice: (_, s, { yes }) => ({ ...s, voice: yes }),
};
/** What an action does. An unknown one, or one that has no meaning here, changes nothing. */
export const next = (app, state, action) => {
  const now = action.today && action.today !== state.today ? { ...state, today: action.today } : state;
  if (IN_SITTING.has(action.do)) return now.sitting && !now.sitting.result ? settled(app, now, action) : now;
  return DO[action.do]?.(app, now, action) ?? now;
};
/** What is said aloud after an action: a new step, or an answer. Null for nothing. */
export const toSay = (app, was, now) => {
  const s = now.sitting;
  if (!now.voice || !s || s.result) return null;
  const shown = shownOf(app, now), fresh = was.sitting?.i !== s.i || was.sitting?.what !== s.what, answered = !fresh && isSettled(s) && !isSettled(was.sitting);
  if (fresh && shown.say && (shown.aloud || (now.settings.aloud && !shown.sayLater))) return shown.say;
  if (now.settings.aloud && answered && shown.sayLater) return shown.say;
  const pair = now.settings.aloud && !fresh && s.now.paired.length > was.sitting.now.paired.length ? shown.pairs.find((p) => p.id === s.now.paired.at(-1)) : null;
  return pair?.say ?? null;
};
/** Whether a new version of the app may come in now. */
export const isCalm = (state) => !state.sitting && !state.typed && !state.sure;
export { isSettled };
