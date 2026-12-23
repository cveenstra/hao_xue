// The pages that the kit draws by itself: today, a unit, the picker, the look-up, more,
// settings, backup and starting over. Pure: gives sheets as contract.js describes them,
// with these additions: `cls` a class for the page, `fixed` for one that is a single
// screen, `field` for the look-up, `aside` for a button in the top line.
import { isLearned, standings, unitOf } from './course.js';
import { act, count, esc, listed } from './html.js';
import { icon } from './icons.js';
import { cell, row } from './parts.js';
import { pointsOn, streakOn } from './progress.js';
import { indexOf, search } from './search.js';
import { own } from './settings.js';
import { ctxOf, plan, unitNow } from './state.js';

export const GOAL = 30; // points for one day
const MOST = 60;        // lines that the look-up shows

const quoted = (text) => `“${esc(text)}”`;
/** What is in today's sitting, in one line. */
export const planLine = (app, state) => {
  const { due, lesson, then } = plan(app, state), repeat = due.length ? `${count(due.length, 'card')} to repeat` : '';
  const next = lesson ? `${due.length ? 'a new lesson' : Object.keys(state.progress.done).length ? 'New lesson' : 'First lesson'}: ${quoted(lesson.name)}` : `practice: ${quoted(unitOf(app, then.split('/')[1]).name)}`;
  return repeat ? `${repeat}, then ${next}` : next[0].toUpperCase() + next.slice(1);
};
/** Small signs of today: days in a row, and points of the day's goal. */
export const dayMarks = (state) => {
  const days = streakOn(state.progress, state.today), points = pointsOn(state.progress, state.today), share = Math.min(1, points / GOAL);
  return `<p class="day">${days ? `<span class="streak">${icon('streak')}<b>${days}</b><span class="sr"> ${days === 1 ? 'day' : 'days'} in a row</span></span>` : ''}<span class="goal${share === 1 ? ' full' : ''}" role="img" aria-label="${points} of ${GOAL} points today"><i style="--share:${share.toFixed(2)}"></i><span><b>${points}</b>/${GOAL}</span></span></p>`;
};

/** The picture of progress, only to look at: what a backup keeps, and what starting over takes away. */
const kept = (app, state) => `<div class="grow kept"><div class="picture" inert aria-hidden="true">${app.picture(ctxOf(state), standings(app, state.progress))}</div></div>`;

const today = (app, state) => {
  const ctx = ctxOf(state), unit = unitOf(app, unitNow(app, state.progress)), { paused } = state;
  return {
    title: app.name, cls: 'today', fixed: true,
    main: paused ? { do: 'start', id: paused.what, name: 'Go on', note: `${quoted(paused.name)}, step ${paused.i + 1} of ${paused.steps.length}` } : { do: 'start', id: 'today', name: 'Start', note: planLine(app, state) },
    parts: [`<div class="picture">${app.picture(ctx, standings(app, state.progress))}</div>`, `<button type="button" class="up-next" ${act('go', `unit/${unit.id}`)}><span class="names"><b>${esc(unit.name)}</b><span class="unit-line">${esc(unit.line)}</span></span><span class="script">${unit.script}</span></button>`],
  };
};

/** One mark for each card of a lesson, painted when it is learned. */
const dots = (progress, lesson) => `<span class="dots" role="img" aria-label="${lesson.keys.filter((k) => isLearned(progress, k, lesson.id in progress.done)).length} of ${lesson.keys.length} learned">${lesson.keys.map((k) => `<i${isLearned(progress, k, lesson.id in progress.done) ? ' class="on"' : ''}></i>`).join('')}</span>`;
const unit = (app, state, id) => {
  const { progress } = state, ctx = ctxOf(state), u = unitOf(app, id), i = app.units.indexOf(u), at = standings(app, progress)[i], next = u.lessons.find((l) => !(l.id in progress.done)), started = u.lessons.some((l) => l.id in progress.done);
  const lesson = (l) => `<span class="name">${esc(l.name)}</span>${dots(progress, l)}`;
  const mark = (l) => (l.id in progress.done ? ' done' : l === next && at.open ? ' here' : '');
  const early = { do: 'start', id: `test/${id}`, name: 'I know this already' };
  return {
    title: u.name, cls: 'unit', aside: { do: 'go', id: 'units', name: 'All units', icon: 'course' }, up: { sheet: 'units' },
    ...(i > 0 ? { prev: { sheet: 'unit', id: app.units[i - 1].id } } : {}), ...(i < app.units.length - 1 ? { next: { sheet: 'unit', id: app.units[i + 1].id } } : {}),
    parts: [
      `<div class="grow unit-head"><div class="head"><div class="art">${app.art(ctx, at, at.share)}</div><div class="names"><p class="script">${u.script}</p><p class="unit-line">${esc(u.line)}</p><p class="count">${at.learned ? `${at.learned} of ${count(at.total, 'word')} learned` : count(at.total, 'word')}</p></div></div></div>`,
      ...(at.open ? [] : [`<p class="lead">This unit opens after ${quoted(app.units[i - 1].name)}. If you know it already, a short test opens it now: 10 questions, 8 of them right.</p>`]),
      ...u.lessons.map((l) => (at.open ? cell('start', `lesson/${l.id}`, lesson(l), `lesson${mark(l)}`) : `<div class="cell lesson closed">${lesson(l)}</div>`)),
    ],
    main: !at.open ? early : next && state.paused?.what === `lesson/${next.id}` ? { do: 'start', id: state.paused.what, name: 'Go on', note: `${quoted(next.name)}, step ${state.paused.i + 1} of ${state.paused.steps.length}` } : next ? { do: 'start', id: `lesson/${next.id}`, name: 'Learn', note: quoted(next.name) } : { do: 'start', id: `practice/${id}`, name: 'Practice this unit' },
    also: !at.open ? [] : [...(started && next ? [{ do: 'start', id: `practice/${id}`, name: 'Practice' }] : []), { do: 'start', id: `cards/unit:${id}`, name: 'Cards' }, ...(next ? [early] : [])],
  };
};
const units = (app, state) => {
  const now = unitNow(app, state.progress);
  return { title: 'All units', cls: 'units', up: { sheet: 'today' }, parts: standings(app, state.progress).map((s) => cell('go', `unit/${s.id}`, `<span class="name">${esc(s.name)}</span><span class="script">${unitOf(app, s.id).script}</span><i class="fill" style="--share:${s.share.toFixed(2)}"></i>`, `of-units${s.done ? ' done' : ''}${s.id === now ? ' here' : ''}${s.open ? '' : ' closed'}`)) };
};

/** The words to look at again: missed and not yet right, the most missed first. */
const shaky = (app, progress) => app.words.list.filter((w) => progress.srs[w.key]?.box === 1 && progress.srs[w.key].miss).toSorted((a, b) => progress.srs[b.key].miss - progress.srs[a.key].miss);
/** The words of the unit in hand, for someone who has not missed any yet. */
const wordsOfUnit = (app, unit) => { const keys = new Set(unit.lessons.flatMap((l) => l.keys)); return app.words.list.filter((w) => keys.has(w.key)); };
const words = (app, state) => {
  const ctx = ctxOf(state), asked = state.typed.trim(), hard = shaky(app, state.progress), here = unitOf(app, unitNow(app, state.progress));
  const found = asked ? search(indexOf(app.words.list, app.words.fold), state.typed, app.words.fold) : hard.length ? hard : wordsOfUnit(app, here), sample = app.words.list.find((w) => !/[\s(]/.test(w.meaning[0] + w.reading[0])) ?? app.words.list[0];
  const line = (w) => { const r = app.words.row(ctx, w.id); return row('go', `word/${w.id}`, `<span class="found"><span class="meaning">${r.meaning}</span><span class="reading">${r.reading}</span></span><span class="script">${r.script}</span>`, 'result'); };
  const r = app.words.row(ctx, sample.id), example = `${esc(sample.meaning[0])}, ${r.script} or ${r.reading}`;
  return {
    title: 'Words', cls: 'words', field: { text: state.typed, name: 'Search all words', hint: `${app.words.list.length} words` },
    parts: asked ? (found.length ? found.slice(0, MOST).map(line) : [`<p class="lead">Nothing fits ${quoted(asked)}. Try a shorter piece of the word.</p>`])
      : [`<p class="lead">${hard.length ? 'These words were hard. Look at them again.' : `Type a word as you know it: ${example}. Or look at the words of ${quoted(here.name)}.`}</p>`, ...found.slice(0, MOST).map(line)],
  };
};

const more = (app) => ({
  title: 'More', cls: 'more', up: { sheet: 'today' },
  parts: [...app.more.filter((m) => m.icon !== 'about').map((m) => [m.id ? `${m.sheet}/${m.id}` : m.sheet, m.icon, m.name]), ['settings', 'settings', 'Settings'], ['backup', 'save', 'Backup'], ['over', 'over', 'Start over'], ...app.more.filter((m) => m.icon === 'about').map((m) => [m.sheet, m.icon, m.name])]
    .map(([to, image, name]) => row('go', to, `${icon(image)}<span class="name">${esc(name)}</span>`)),
});
const settings = (app, state) => ({
  title: 'Settings', cls: 'settings', up: { sheet: 'more' },
  parts: own(app).filter((s) => state.voice || !s.voice).map((s) => `<div class="setting" role="group" aria-label="${esc(s.name)}"><h2>${esc(s.name)}</h2><div class="choices">${s.choices.map(([v, name]) => `<button type="button" ${act('set', `${s.id}/${v}`)} aria-pressed="${state.settings[s.id] === v}">${esc(name)}</button>`).join('')}</div>${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}</div>`),
});
const backup = (app, state, _, extra) => ({
  title: 'Backup', cls: 'backup', up: { sheet: 'more' },
  parts: [
    kept(app, state),
    `<p class="lead">Your progress is kept on this device${extra.cloud === 'synced' ? ', and with your Claude account' : ', and nowhere else'}. Save it to a file to keep it safe, or to take it to another device.</p>`,
    `<p>Opening a file adds to what you have here. Of each card, the copy that got further is kept. Nothing is lost.</p>`,
    ...(state.said ? [`<p class="told" role="status">${esc(state.said)}</p>`] : []),
  ],
  main: { do: 'save-file', name: 'Save to a file', icon: 'save' }, also: [{ do: 'open-file', name: 'Open a file', icon: 'open' }],
});
const over = (app, state) => {
  const { progress } = state, done = Object.keys(progress.done).length, cards = Object.keys(progress.srs).length;
  const have = listed([progress.xp ? count(progress.xp, 'point') : '', done ? count(done, 'finished lesson') : '', cards ? count(cards, 'card') : ''].filter(Boolean));
  if (state.said) return { title: 'Start over', cls: 'over', up: { sheet: 'more' }, parts: [kept(app, state), `<p class="told" role="status">${esc(state.said)}</p>`], main: { do: 'tab', id: 'today', name: 'To the first lesson' } };
  return {
    title: 'Start over', cls: 'over', up: { sheet: 'more' },
    parts: [kept(app, state), `<p class="lead">This deletes everything you have learned here${have ? `: ${have}` : ''}. Your settings stay.</p>`, '<p>Save a backup first if you may want it back.</p>', ...(state.sure ? ['<p class="told" role="status">Are you sure? This cannot be undone.</p>'] : [])],
    main: state.sure ? { do: 'over', name: 'Yes, delete it all', danger: true } : { do: 'over', name: 'Delete and start over' },
    also: state.sure ? [{ do: 'keep', name: 'No, keep it' }] : [{ do: 'go', id: 'backup', name: 'Backup' }],
  };
};

const OWN = { today, unit, units, words, more, settings, backup, over };
/** The sheet at a place, whoever draws it. `extra` holds what only the page knows: { cloud }. */
export const sheetAt = (app, state, extra = {}) => { const { sheet, id } = state.place; return OWN[sheet] ? OWN[sheet](app, state, id, extra) : app.sheets[sheet].show(ctxOf(state), id); };

/** The tab that a place belongs to: its own, or that of the page above it. */
export const tabOf = (app, state) => {
  const tabs = { today: 'today', unit: 'course', units: 'course', words: 'words', ...Object.fromEntries(app.tabs.map((t) => [t.sheet, t.id])) };
  const from = (place, left) => tabs[place.sheet] ?? (left && !OWN[place.sheet] ? ((up) => (up ? from({ id: '', ...up }, left - 1) : null))(app.sheets[place.sheet].show(ctxOf(state), place.id).up) : null);
  return from(state.place, 4);
};
