// What is on the screen, as HTML. Pure: the app, the state and the window's frame go in.
//   frame   { shape: 'tall' | 'side' | 'wide', keys, pages: [[part numbers], ...] | null, cloud }
import { standings, unitOf } from './course.js';
import { act, count, esc, tapsOf, wordsOf } from './html.js';
import { icon } from './icons.js';
import { dayMarks, GOAL, sheetAt, tabOf } from './own.js';
import { pageOf } from './pages.js';
import { pointsOn, streakOn } from './progress.js';
import { seedOf, one } from './dice.js';
import { ctxOf, kindOf, nameOf, shownOf, tabsOf } from './state.js';
import { stepOf } from './sitting.js';

const button = (cls, b) => `<button type="button" class="${cls}${b.danger ? ' danger' : ''}" ${act(b.do, b.id)}>${b.icon ? icon(b.icon) : ''}<span class="label">${esc(b.name)}</span>${b.note ? `<span class="under">${b.note}</span>` : ''}</button>`;
const round = (what, id, name, image, more = '') => `<button type="button" class="round" ${act(what, id)} aria-label="${esc(name)}"${more}>${icon(image)}</button>`;

// ---------- Pages ----------
const moreButton = round('go', 'more', 'More', 'more');
const tabs = (app, state, frame) => { const at = tabOf(app, state), wide = frame.shape === 'wide'; return `<nav class="tabs" aria-label="Sections">${wide ? `<p class="app-name">${esc(app.name)}</p>` : ''}${tabsOf(app, state).map(([id, name, image, to]) => `<button type="button" class="tab" ${act('tab', to)}${id === at ? ' aria-current="page"' : ''}>${icon(image)}<span>${esc(name)}</span></button>`).join('')}${wide ? `${dayMarks(state)}${moreButton}` : ''}</nav>`; };
const pageNow = (state, frame) => (frame.pages ? (state.place.part === 'last' ? frame.pages.length - 1 : pageOf(frame.pages, state.place.part)) : 0);

/** What a sheet shows besides its parts, so that the room for them can be measured. */
const sheetView = (app, state, frame) => {
  const sheet = sheetAt(app, state, frame), n = frame.pages?.length ?? 1, page = pageNow(state, frame), on = frame.pages?.[page], deep = state.trail.length > 0 || (sheet.up && !tabsOf(app, state).some(([, , , to]) => to === nameOf(state.place)));
  const parts = sheet.fixed || !on ? sheet.parts : on.map((i) => sheet.parts[i]), turns = n > 1 || sheet.prev || sheet.next, home = state.place.sheet === 'today', wide = frame.shape === 'wide';
  const turn = (by, name, image, can) => `<button type="button" class="turn" ${act('page', by)} aria-label="${name}"${can ? '' : ' aria-disabled="true"'}>${icon(image)}</button>`;
  const back = page > 0 || Boolean(sheet.prev), forth = page < n - 1 || Boolean(sheet.next), { main } = sheet, mark = `<p class="page-mark" role="status">${page + 1} of ${n}</p>`;
  return `<div class="frame ${frame.shape}${frame.keys ? ' keys' : ''} sheet-frame" data-key="${esc(nameOf(state.place))}">
  <header class="top">${deep ? round('back', undefined, 'Back', 'back') : ''}<h1${home && wide ? ' class="sr"' : ''}>${esc(sheet.title)}</h1>${n > 1 && main ? mark : ''}${home && !wide ? dayMarks(state) : ''}${sheet.say && state.voice ? round('say', sheet.say, 'Hear it', 'sound') : ''}${sheet.aside ? button('aside', sheet.aside) : ''}${wide || state.place.sheet === 'more' ? '' : moreButton}</header>
  ${tabs(app, state, frame)}
  <main class="page ${sheet.cls ?? state.place.sheet}${n > 1 ? ' paged' : ''}" tabindex="-1">${sheet.field ? `<div class="field"><label>${icon('words')}<input type="search" id="search" data-key="search" data-type="typed" value="${esc(sheet.field.text)}" placeholder="${esc(sheet.field.hint)}" aria-label="${esc(sheet.field.name)}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label>${sheet.field.text ? round('clear', undefined, 'Empty the field', 'close') : ''}</div>` : ''}<div class="parts">${parts.join('')}</div></main>
  ${main || sheet.also?.length || turns ? `<footer class="foot">${sheet.also?.length ? `<div class="also">${sheet.also.map((b) => button('second', b)).join('')}</div>` : ''}${main || turns ? `<div class="go">${turns ? turn(-1, 'Back', 'back', back) : ''}${main ? button('main', main) : `<div class="between">${n > 1 ? mark : ''}</div>`}${turns ? turn(1, 'Next', 'next', forth) : ''}</div>` : ''}</footer>` : ''}
</div>`;
};
export { sheetAt };

// ---------- Steps ----------
const progressMark = (s) => { const n = s.steps.length; return `<div class="done-so-far" role="progressbar" aria-label="Step ${s.i + 1} of ${n}" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${s.i}">${s.steps.map((_, i) => `<i class="${i < s.marked.length ? s.marked[i] : i === s.i ? 'now' : 'to-come'}"></i>`).join('')}</div>`; };
const NUMBER = (i, frame) => (frame.shape === 'wide' ? `<kbd>${i + 1}</kbd>` : '');

const choose = (s, now, frame) => `<div class="options n${s.options.length}${s.big ? ' big' : ''}">${s.options.map((o, i) => {
  const how = now.ok === null ? '' : o.id === s.right ? ' right' : o.id === now.picked ? ' wrong' : ' rest';
  return `<button type="button" class="option${how}" ${act('pick', o.id)}${now.ok === null ? '' : ' aria-disabled="true"'}>${NUMBER(i, frame)}<span class="what">${o.html}</span>${how === ' right' ? icon('right') : how === ' wrong' ? icon('wrong') : ''}</button>`;
}).join('')}</div>`;
const type = (s, now) => `<div class="write"><input type="text" id="answer" data-key="answer" data-type="text" value="${esc(now.text)}" aria-label="Your answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"${now.ok === null ? '' : ` class="${now.ok ? 'right' : 'wrong'}" readonly`}><p class="hint">${esc(s.hint)}</p></div>`;
/** The tiles lie in the bank and go to the tray. A tile that is gone leaves its place empty, so nothing moves. */
const build = (app, s, now) => {
  const under = (t) => `<small>${now.hints ? t.hint : t.under || '&nbsp;'}</small>`, off = now.ok === null ? '' : ' aria-disabled="true"', how = now.ok === null ? '' : now.ok ? ' right' : ' wrong';
  const put = now.tiles.map((id) => `<button type="button" class="piece put" ${act('tile', id)}${off}>${s.tiles.find((t) => t.id === id).html}</button>`), bank = s.tiles.map((t) => (now.tiles.includes(t.id) ? `<span class="piece gone">${t.html}${under(t)}</span>` : `<button type="button" class="piece" ${act('tile', t.id)}${off}>${t.html}${under(t)}</button>`));
  return `<div class="build"><div class="tray${how}" dir="${app.writing.dir}">${put.join('')}</div><div class="bank" dir="${app.writing.dir}">${bank.join('')}</div></div>`;
};
const match = (s, now, step, seed) => {
  const side = (name, list) => list.map((p) => { const id = `${name}/${p.id}`, done = now.paired.includes(p.id); return `<button type="button" class="half ${name}-side${done ? ' right' : now.slip?.includes(id) ? ' wrong' : ''}" ${act('pair', id)} aria-pressed="${now.held?.side === name && now.held.id === p.id}"${done ? ' aria-disabled="true"' : ''}><span class="what">${p[name]}</span></button>`; });
  const others = s.pairs.toSorted((a, b) => (seedOf(seed, a.id) > seedOf(seed, b.id) ? 1 : -1)), moved = others.every((p, i) => p === s.pairs[i]) ? [...others.slice(1), others[0]] : others;
  return `<div class="pairs n${s.pairs.length}"><div class="column">${side('left', s.pairs).join('')}</div><div class="column">${side('right', moved).join('')}</div></div>`;
};
/** A stroke as a path. Its corners are a little round, as a pen makes them. */
const ROUND = 7, n1 = (x) => x.toFixed(1);
export const line = (points) => points.map(([x, y], i) => {
  const a = points[i - 1], b = points[i + 1];
  if (!a) return `M${n1(x)} ${n1(y)}`;
  if (!b) return `L${n1(x)} ${n1(y)}`;
  const near = ([p, q]) => { const far = Math.hypot(p - x, q - y) || 1, k = Math.min(ROUND, far / 2) / far; return `${n1(x + (p - x) * k)} ${n1(y + (q - y) * k)}`; };
  return `L${near(a)}Q${n1(x)} ${n1(y)} ${near(b)}`;
}).join('');
const draw = (s, now) => {
  const n = now.ok === null ? now.strokes : s.strokes.length, next = s.strokes[n], a = next?.[0], b = next?.find(([x, y]) => a && Math.hypot(x - a[0], y - a[1]) > 9) ?? next?.at(-1), turn = a && b ? (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI : 0;
  const strokes = s.strokes.map((points, i) => (i < n ? `<path class="ink" d="${line(points)}"/>` : `<path class="guide" d="${line(points)}"/>`)).join('');
  return `<div class="pad${now.ok === null ? '' : now.ok ? ' right' : ' shown'}${now.slip ? ' slip' : ''}" data-pad="${n}"><svg viewBox="0 0 100 100" role="img" aria-label="Stroke ${Math.min(n + 1, s.strokes.length)} of ${s.strokes.length}">${s.base ? `<path class="line" d="M4 ${s.base}H96"/>` : ''}${s.shapes && now.ok !== null ? s.shapes.map((d) => `<path class="shape" d="${d}"/>`).join('') : strokes}${now.ok === null && a ? `<g class="start" transform="translate(${a[0].toFixed(1)} ${a[1].toFixed(1)}) rotate(${turn.toFixed(0)})"><circle r="3.6"/><path d="M6.500 0h7M10.800-3l3 3-3 3"/></g>` : ''}<path class="live" d=""/><path class="show" d=""/></svg></div>`;
};
const SLIPS = { off: 'Not quite. Follow the dots, from the ring.', backwards: 'Right shape. Start at the ring.' };

/** The words at the bottom: what came of the answer. */
const verdict = (app, sitting) => {
  const { now, i } = sitting, step = stepOf(sitting), left = sitting.steps.some((x, j) => j > i && x.back && x.key === step.key && x.kind === step.kind);
  if (now.ok) return `<p class="verdict yes">${icon('right')}<span><b>${esc(one(seedOf(sitting.what, i), app.praise))}</b></span></p>`;
  return `<p class="verdict ${now.shown ? 'shown' : 'no'}">${now.shown ? icon('again') : icon('wrong')}<span><b>${now.shown ? 'This is it.' : 'Not this time.'}</b>${left ? '<span>It comes back.</span>' : ''}</span></p>`;
};
const stepView = (app, state, frame) => {
  const { sitting } = state, step = stepOf(sitting), kind = kindOf(app, state), s = shownOf(app, state), { now } = sitting, does = kind.does, settled = now.ok !== null || does === 'read';
  const say = s.say && state.voice && (settled || !s.sayLater) && !tapsOf(s.hero ?? '').some(([what]) => what === 'say') ? round('say', s.say, 'Hear it', 'sound') : '';
  const onward = `<button type="button" class="main" ${act('on')}><span class="label">${sitting.i === sitting.steps.length - 1 ? 'Finish' : 'Next'}</span></button>`, show = `<button type="button" class="quiet" ${act('show')}>Show answer</button>`;
  const check = (can) => `<button type="button" class="main" ${act('check')}${can ? '' : ' aria-disabled="true"'}><span class="label">Check</span></button>`;
  const answers = { read: () => '', choose: () => choose(s, now, frame), type: () => type(s, now), build: () => build(app, s, now), match: () => '', flip: () => '', draw: () => '' }[does]();
  const field = does === 'match' ? match(s, now, step, seedOf(sitting.what, sitting.i)) : does === 'draw' ? draw(s, now) : '';
  const note = now.gloss !== null && s.gloss?.[now.gloss] ? s.gloss[now.gloss] : now.note ?? (now.slip && does === 'draw' ? SLIPS[now.slip] : s.note ?? '');
  const bar = settled ? `${does === 'read' ? say || '<span></span>' : verdict(app, sitting)}${onward}` : {
    choose: () => `${show}<span></span>`, type: () => `${show}${check(now.text.trim())}`, build: () => `${show}<button type="button" class="quiet" ${act('hints')} aria-pressed="${now.hints}">Meanings</button>${check(now.tiles.length)}`,
    match: () => `<p class="tally">${now.paired.length} of ${s.pairs.length}</p>`, draw: () => `${show}<button type="button" class="second" ${act('watch')}>${icon('watch')}<span class="label">Watch</span></button>`,
    flip: () => (now.turned ? `<button type="button" class="second wide-one" ${act('knew', 'no')}><span class="label">Not yet</span></button><button type="button" class="main" ${act('knew', 'yes')}><span class="label">I knew it</span></button>` : `<button type="button" class="main" ${act('turn')}><span class="label">Turn it over</span></button>`),
  }[does]();
  return `<div class="frame ${frame.shape}${frame.keys ? ' keys' : ''} step-frame does-${does} kind-${step.kind}${s.gloss ? ' glossed' : ''}${settled ? ' settled' : ''}${now.turned ? ' turned' : ''}" data-key="${esc(sitting.what)}-${sitting.i}">
  <header class="top">${round('back', undefined, 'Leave', 'close')}${progressMark(sitting)}${does === 'read' ? '' : say}</header>
  <main class="page step" tabindex="-1"><h1 class="ask">${s.ask}</h1>${s.hero && does !== 'match' ? `<div class="hero" data-fit${does === 'flip' && !now.turned ? ` ${act('turn')}` : ''}><div class="fit">${s.hero}</div></div>` : ''}${field}${s.note || s.gloss || does === 'draw' ? `<p class="note" role="status">${note}</p>` : ''}</main>
  ${answers ? `<section class="answers">${answers}</section>` : ''}
  <footer class="bar ${does}">${bar}</footer>
</div>`;
};

// ---------- The end of a sitting ----------
const resultView = (app, state, frame) => {
  const { sitting: s } = state, { result: r } = s, ctx = ctxOf(state), unit = s.up?.sheet === 'unit' ? unitOf(app, s.up.id) : null, test = s.need !== null, now = unit ? standings(app, state.progress).find((x) => x.id === unit.id) : null, was = unit ? s.was.find((x) => x.id === unit.id) : null;
  const gained = now && was ? now.learned - was.learned : 0, goal = pointsOn(state.progress, state.today), days = streakOn(state.progress, state.today), missed = r.missed.slice(0, 4).map((key) => app.label(ctx, key)), rest = r.missed.length - missed.length;
  const title = test ? (r.passed ? `“${esc(unit.name)}” is open` : 'Not yet') : sitting(s.what);
  const lines = [
    test ? (r.passed ? `${r.right} of ${r.asked} right. Its lessons count as done.` : `${r.right} of ${r.asked} right. ${s.need} open the unit. Try again when you like.`) : `${r.right} of ${r.asked} right the first time.`,
    gained > 0 ? `${count(gained, 'new word')} ${esc(app.becomes)}.` : '',
    missed.length ? `${r.missed.length === 1 ? 'This one comes' : 'These come'} back: ${missed.join(', ')}${rest ? `, and ${rest} more` : ''}.` : '',
  ].filter(Boolean);
  return `<div class="frame ${frame.shape} result-frame${r.passed ? '' : ' not-yet'}" data-key="${esc(s.what)}-end">
  <header class="top">${round('leave', undefined, 'Close', 'close')}${dayMarks(state)}</header>
  <main class="page result" tabindex="-1"><div class="art">${now ? app.art(ctx, now, was.share) : app.cheer(ctx, s.what)}</div><div class="tell"><h1>${title}</h1>${lines.map((l) => `<p>${l}</p>`).join('')}<p class="today-so-far">${goal >= GOAL ? `You have ${goal} points today. The goal of ${GOAL} is reached.` : `${goal} of ${GOAL} points today.`}${days > 1 ? ` ${days} days in a row.` : ''}</p></div></main>
  <footer class="foot">${s.then ? `<div class="also"><button type="button" class="second" ${act('leave')}><span class="label">Enough for now</span></button></div>` : test && !r.passed ? `<div class="also"><button type="button" class="second" ${act('leave')}><span class="label">Leave it</span></button></div>` : ''}<div class="go"><button type="button" class="main" ${test && !r.passed ? act('start', s.what) : act('on')}><span class="label">${s.then ? 'On to the lesson' : test && !r.passed ? 'Try again' : 'Done'}</span></button></div></footer>
</div>`;
};
const TITLES = { lesson: 'Lesson done', practice: 'Practice done', review: 'All repeated', cards: 'Cards done' };
const sitting = (what) => TITLES[what.split('/')[0]] ?? 'Done';

export const view = (app, state, frame) => (!state.sitting ? sheetView : state.sitting.result ? resultView : stepView)(app, state, frame);
/** The title of the window. */
export const titleOf = (app, state) => { const now = state.sitting ? state.sitting.name : wordsOf(sheetAt(app, state).title); return now === app.name ? app.name : `${now} · ${app.name}`; };
