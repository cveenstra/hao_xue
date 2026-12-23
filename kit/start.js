// The edge of the app: the page, the clock, the storage, the voice, the keys and the
// browser's history. What can be worked out without them is in the other files. The state
// is one value, and `act` is the only place that changes it.
import { fileName, fileOf, readFile } from './backup.js';
import { cloudOf } from './cloud.js';
import { frameOf } from './frame.js';
import { largest, pagesOf } from './pages.js';
import { patch } from './patch.js';
import { paceOf } from './settings.js';
import { voiceOf } from './speech.js';
import { begin, isCalm, isSettled, next, openPart, saved, shownOf, toSay } from './state.js';
import { storeOf } from './store.js';
import { updatesOf } from './updates.js';
import { line, sheetAt, titleOf, view } from './view.js';

const two = (n) => String(n).padStart(2, '0');
const dayOf = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const LEAST = 0.45, MOST = 4; // the smallest and the largest writing, as a share of its normal size

export const start = (app, root = document.getElementById('app')) => {
  const html = document.documentElement, store = storeOf(), { key, settingsKey } = app.saved;
  const dark = matchMedia('(prefers-color-scheme: dark)'), coarse = matchMedia('(pointer: coarse)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const claude = (() => { try { return globalThis.claude ?? null; } catch { return null; } })();
  const old = (() => { try { return history.state?.app === app.id ? history.state : null; } catch { return null; } })();

  let kept = store.read(key) ?? {}, pages = null, measured = '', fitted = '', tallest = {}, frame = null, live = null;
  const voice = voiceOf(app, (yes) => act({ do: 'voice', yes }));
  const fresh = (open) => begin(app, { kept, settings: settingsKey ? store.read(settingsKey) : null, today: dayOf(new Date()), voice: voice.there(), open });
  let state = fresh(old?.open ?? null);

  // ---------- What is kept ----------
  const save = (was) => {
    if (state.progress === was.progress && state.settings === was.settings) return;
    const now = saved(app, state, kept, state.progress === was.progress ? 0 : Date.now());
    kept = now.kept;
    store.write(key, now.kept);
    if (settingsKey) store.write(settingsKey, now.settings);
  };
  const cloud = cloudOf({ claude, mine: () => saved(app, state, kept).kept, take: (copy) => act({ do: 'join', kept: copy }, false), tell: () => draw() });

  // ---------- How much fits ----------
  const typing = () => document.activeElement?.matches?.('input') ?? false;
  const measureWindow = () => {
    const v = globalThis.visualViewport, zoomed = v && v.scale > 1.01;
    if (zoomed && frame) return frame;
    const width = Math.round(v?.width ?? innerWidth), height = Math.round(v?.height ?? innerHeight);
    tallest = { ...tallest, [width]: Math.max(tallest[width] ?? 0, innerHeight, height) };
    Object.assign(root.style, { height: `${height}px`, transform: v?.offsetTop ? `translateY(${Math.round(v.offsetTop)}px)` : '' });
    root.style.setProperty('--w', `${width / 100}px`); root.style.setProperty('--h', `${height / 100}px`);
    return frameOf({ width, height, full: tallest[width], typing: typing() && coarse.matches });
  };
  const roomFor = (sheet) => {
    const page = root.querySelector('.page'), probe = document.createElement('div'), room = page.querySelector('.parts').getBoundingClientRect().height;
    probe.className = `${page.className} probe`;
    probe.innerHTML = `<div class="parts">${sheet.parts.join('')}</div>`;
    page.append(probe);
    const grid = probe.firstElementChild, boxes = [...grid.children].map((e) => { const { top, height } = e.getBoundingClientRect(); return { top, height, leads: e.matches('.heading, .lead') }; }), gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
    probe.remove();
    return pagesOf(boxes, gap, room);
  };
  /** A word that is too long for its place is set smaller, so that it is never torn. */
  const holdWords = () => {
    const tight = [...root.querySelectorAll('.top h1, .what, .head .script, .found')].map((e) => [e, e.clientWidth / e.scrollWidth]).filter(([, share]) => share < 1);
    for (const [e, share] of tight) e.style.setProperty('--hold', (share * 0.99).toFixed(3));
  };
  const show = () => { patch(root, view(app, state, { ...frame, pages, cloud: cloud.status() })); holdWords(); };
  /** A sheet is drawn, measured, and drawn again in pages. The mark of the pages takes room too, so it is looked at twice. */
  const drawSheet = () => {
    const sheet = sheetAt(app, state, { cloud: cloud.status() }), id = JSON.stringify([frame, state.settings, sheet.parts, Boolean(sheet.main), sheet.also?.length]);
    if (sheet.fixed) { pages = null; measured = ''; show(); plainSize(); return; }
    if (id !== measured) { pages = null; show(); pages = roomFor(sheet); if (pages.length > 1) { show(); pages = roomFor(sheet); } measured = id; }
    show();
    const parts = root.querySelector('.parts');
    if (parts.querySelector('.grow .sign')) fitIn(parts, '.grow, .grow *', JSON.stringify([id, state.place])); else plainSize();
  };
  /** The letters of a line may reach a little over it: a font is often higher than the line. */
  const over = (e) => (e.matches('p') ? Math.max(1, 0.12 * parseFloat(getComputedStyle(e).fontSize)) : 1);
  /** The lines of a sign keep off its border: what stands in the padding does not count as fitting. */
  const clear = (e) => {
    const s = getComputedStyle(e), box = e.getBoundingClientRect(), edge = (side) => parseFloat(s[`border${side}Width`]) + parseFloat(s[`padding${side}`]) - 1;
    return [...e.children].map((line) => line.getBoundingClientRect()).every((line) => !line.height || (line.top >= box.top + edge('Top') && line.bottom <= box.bottom - edge('Bottom')));
  };
  const holds = (e) => e.scrollHeight <= e.clientHeight + over(e) && e.scrollWidth <= e.clientWidth && (!e.matches('.sign, .tip') || clear(e));
  /**
   * The writing in `box` gets as large as its place allows. The size stays until `id` changes,
   * or until its place gets too small for it. If even the smallest does not fit, the page is
   * "tight", and kit.css says what gives way.
   */
  const fitIn = (box, inside, id) => {
    if (!box) return;
    const boxes = [box, ...box.querySelectorAll(inside)].filter((e) => getComputedStyle(e).display !== 'inline' && e.clientWidth);
    const fits = (size) => { root.style.setProperty('--fit', size.toFixed(3)); return boxes.every(holds); }, settle = (most) => fits(largest(fits, LEAST, most, 8));
    if (id === fitted && boxes.every(holds)) return;
    root.classList.toggle('tight', id === fitted && root.classList.contains('tight'));
    fitted = id;
    if (!settle(MOST)) { root.classList.add('tight'); settle(1); }
  };
  /** Where nothing is fitted, writing has its normal size. */
  const plainSize = () => { root.style.removeProperty('--fit'); fitted = ''; };
  const drawEnd = () => { show(); fitIn(root.querySelector('.page.result .art'), '*', JSON.stringify([frame, 'end', state.sitting.what])); };
  const drawStep = () => { show(); fitIn(root.querySelector('[data-fit]'), '.fit > *, .fit > * > *', JSON.stringify([frame, state.settings, state.sitting.what, state.sitting.i, state.sitting.name])); };

  // ---------- Drawing ----------
  const hostLook = html.dataset.theme ?? null; // a page that shows this app in a frame may say which
  const paintTheme = () => {
    const wish = state.settings.theme === 'auto' ? hostLook ?? (dark.matches ? 'dark' : 'light') : state.settings.theme;
    html.dataset.look = wish;
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', app.ground[wish === 'dark' ? 'night' : 'day']);
  };
  const keyNow = () => document.activeElement?.closest?.('[data-key]')?.dataset.key ?? null;
  const draw = () => {
    const had = keyNow(), title = titleOf(app, state);
    paintTheme();
    frame = measureWindow();
    if (!state.sitting) drawSheet(); else if (state.sitting.result) drawEnd(); else drawStep();
    if (document.title !== title) document.title = title;
    if (document.activeElement && document.activeElement !== document.body && root.contains(document.activeElement)) return;
    const field = coarse.matches ? null : root.querySelector('.write input:not([readonly])');
    (field ?? (had && root.querySelector(`[data-key="${CSS.escape(had)}"]:not(.frame)`)) ?? root.querySelector('main'))?.focus({ preventScroll: true });
  };

  // ---------- The browser's own Back ----------
  // One extra entry lies on top while the app is not on its first page. Going back takes it
  // away, and the app goes back one place instead.
  let guarded = old?.deep ?? false, skipping = false;
  const deep = () => Boolean(state.sitting) || state.place.sheet !== 'today';
  const tried = (f) => { try { f(); return true; } catch { return false; } };
  const stash = () => tried(() => history.replaceState({ app: app.id, deep: guarded, open: openPart(state) }, ''));
  /** At once when you moved on, a moment later for the rest: a browser takes only some of these a second, and none at the moment of a reload. */
  const spot = ({ place, sitting }) => JSON.stringify([place, sitting?.what, sitting?.i, Boolean(sitting?.result)]);
  let later = 0;
  const keepSpot = (was) => { clearTimeout(later); if (spot(state) !== spot(was)) stash(); else later = setTimeout(stash, 400); };
  const followHistory = () => {
    if (deep() && !guarded) guarded = tried(() => history.pushState({ app: app.id, deep: true, open: null }, ''));
    else if (!deep() && guarded) { guarded = false; skipping = tried(() => history.back()); }
  };
  const updates = updatesOf({ reload: () => { stash(); location.reload(); } });

  const act = (action, mine = true) => {
    const was = state;
    state = next(app, state, { seed: Math.floor(Math.random() * 2 ** 31), today: dayOf(new Date()), at: Date.now(), ...action });
    if (state === was) return;
    save(was); draw(); followHistory(); keepSpot(was);
    if (mine && state.progress !== was.progress) cloud.changed();
    updates.calm(isCalm(state));
    const text = toSay(app, was, state);
    if (text) voice.say(text, paceOf(app, state.settings)); else if (was.sitting && !state.sitting) voice.hush();
  };

  // ---------- Files ----------
  const saveFile = async () => {
    const name = fileName(app, state.today), text = fileOf(app, saved(app, state, kept), new Date().toISOString());
    if (claude) {
      const files = await Promise.resolve(claude.use?.('downloads')).catch(() => null);
      if (!files) { act({ do: 'tell', said: 'This page cannot save files. Your progress is kept with your Claude account.' }); return; }
      await files.save({ filename: name, data: text }).then(() => act({ do: 'tell', said: `Saved as ${name}.` }), () => act({ do: 'tell', said: 'It was not saved.' }));
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    act({ do: 'tell', said: `Saved as ${name}.` });
  };
  const openFile = () => {
    const input = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
    input.addEventListener('change', async () => { const got = readFile(app, await input.files[0]?.text() ?? ''); act(got.fault ? { do: 'tell', said: got.fault } : { do: 'join', kept: got.kept, settings: got.settings, said: got.said }); });
    input.click();
  };

  // ---------- Strokes ----------
  const pad = () => root.querySelector('.pad svg');
  /** Draws the strokes that are left, one after the other, for someone who wants to see how it goes. */
  const watch = async (most = Infinity) => {
    const svg = pad(), { i } = state.sitting, path = svg?.querySelector('.show'), left = shownOf(app, state).strokes.slice(state.sitting.now.strokes).slice(0, most);
    for (const points of left) {
      if (!path?.isConnected || state.sitting?.i !== i) return;
      path.setAttribute('d', line(points)); path.setAttribute('pathLength', '1'); path.style.strokeDasharray = '1';
      await path.animate([{ strokeDashoffset: still.matches ? 0 : 1 }, { strokeDashoffset: 0, offset: 0.8 }, { strokeDashoffset: 0 }], { duration: 900, easing: 'ease-in-out' }).finished.catch(() => {});
    }
    path?.setAttribute('d', '');
  };
  const at = (svg, e) => { const r = svg.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100]; };
  root.addEventListener('pointerdown', (e) => { const svg = e.target.closest('.pad svg'); if (!svg || !state.sitting || isSettled(state.sitting)) return; e.preventDefault(); tried(() => svg.setPointerCapture(e.pointerId)); live = [at(svg, e)]; });
  root.addEventListener('pointermove', (e) => { const svg = live && pad(); if (!svg) return; live = [...live, ...(e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]).map((c) => at(svg, c))]; svg.querySelector('.live').setAttribute('d', line(live)); });
  const lift = (count) => () => {
    if (!live) return;
    const drawn = live, slips = state.sitting?.now.slips;
    live = null; pad()?.querySelector('.live').setAttribute('d', '');
    if (!count) return;
    act({ do: 'stroke', line: drawn });
    if (state.sitting?.now.slips > slips && state.sitting.now.slips % 2 === 0) watch(1);
  };
  root.addEventListener('pointerup', lift(true)); root.addEventListener('pointercancel', lift(false));

  // ---------- Taps and keys ----------
  const turnPage = (by) => { const { prev, next: after } = sheetAt(app, state); act({ do: 'page', by, pages: pages ?? [[0]], beside: { prev, next: after } }); };
  const emptied = () => { act({ do: 'typed', text: '' }); root.querySelector('#search')?.focus(); };
  const TAPS = { page: (by) => turnPage(Number(by)), clear: emptied, say: (text) => voice.say(text, paceOf(app, state.settings)), watch: () => watch(), 'save-file': saveFile, 'open-file': openFile };
  const tap = (what, id) => (TAPS[what] ?? (() => act({ do: what, id })))(id);
  const canTap = (b) => b && root.contains(b) && b.getAttribute('aria-disabled') !== 'true';
  document.addEventListener('click', (e) => { const b = e.target.closest?.('[data-do]'); if (canTap(b)) tap(b.dataset.do, b.dataset.id); });
  root.addEventListener('input', (e) => { const what = e.target.dataset.type; if (what) act({ do: what, text: e.target.value }); });
  root.addEventListener('focusin', () => { if (coarse.matches && typing()) draw(); });
  root.addEventListener('focusout', () => { if (coarse.matches) requestAnimationFrame(() => { if (!typing()) draw(); }); });

  const press = (e, selector) => { const b = [...root.querySelectorAll(selector)].find(canTap); if (b) { e.preventDefault(); b.click(); } return Boolean(b); };
  const digit = (e, n) => {
    const held = root.querySelector('.half[aria-pressed=true]'), side = held?.classList.contains('left-side') ? 'right' : 'left';
    if (root.querySelector('.pairs')) { const b = root.querySelectorAll(`.half.${side}-side`)[n]; if (canTap(b)) b.click(); return; }
    press(e, `.option:nth-child(${n + 1})`) || press(e, `[data-do=knew][data-id=${n === 0 ? 'no' : 'yes'}]`);
  };
  const KEYS = {
    Enter: (e) => { if (e.target.closest('button, a')) return; if (e.target.id === 'search') { press(e, '.result'); return; } press(e, '.bar .main, .foot .main'); },
    ' ': (e) => { if (!e.target.closest('button, a, input')) press(e, '[data-do=turn].main, .bar .main'); },
    ArrowRight: (e) => { press(e, '.turn[data-id="1"], .bar .main[data-do=on]'); }, ArrowLeft: (e) => { press(e, '.turn[data-id="-1"]'); },
    Escape: (e) => { e.preventDefault(); if (e.target.id === 'search' && state.typed) emptied(); else if (deep()) act({ do: 'back' }); },
    '/': (e) => { e.preventDefault(); if (state.sitting) return; act({ do: 'tab', id: 'words' }); root.querySelector('#search')?.focus(); },
  };
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const inField = e.target.matches?.('input');
    if (inField && !['Enter', 'Escape'].includes(e.key)) return;
    if (/^[1-9]$/.test(e.key)) digit(e, Number(e.key) - 1); else if (Object.hasOwn(KEYS, e.key)) KEYS[e.key](e);
  });

  // ---------- What happens outside ----------
  addEventListener('popstate', () => { if (skipping) { skipping = false; return; } guarded = false; if (deep()) act({ do: 'back' }); });
  const openLink = () => {
    const path = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (!path) return;
    const to = app.links(path);
    tried(() => history.replaceState(history.state, '', location.pathname + location.search));
    if (to) act({ do: to.do, id: to.id });
  };
  addEventListener('hashchange', openLink);
  addEventListener('storage', (e) => { if (e.key === key && e.newValue) { const copy = store.read(key); if (copy) act({ do: 'join', kept: copy }, false); } });
  const resized = () => draw();
  addEventListener('resize', resized); globalThis.visualViewport?.addEventListener('resize', resized); globalThis.visualViewport?.addEventListener('scroll', resized);
  dark.addEventListener?.('change', () => draw());
  const again = () => { measured = ''; fitted = ''; draw(); };
  document.fonts?.addEventListener?.('loadingdone', again);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stash(); cloud.now(); } else act({ do: 'day' }); });
  addEventListener('pagehide', stash);

  // ---------- Go ----------
  tried(() => { if (!old) history.replaceState({ app: app.id, deep: false, open: null }, '', location.href); });
  if (!tried(draw)) { state = fresh(null); draw(); } // what was open does not exist any more
  openLink();
  updates.calm(isCalm(state)); if (!claude) updates.start();
  cloud.start();
  const seen = { app, state: () => state, act, draw: again, show: (to, anew = true) => { state = to; if (anew) again(); else draw(); }, fresh: (more) => begin(app, { today: state.today, voice: state.voice, ...more }), cloud, frame: () => frame, pages: () => (state.sitting ? null : pages) };
  globalThis.kit = seen; // for the tools that walk through the app
  return seen;
};
