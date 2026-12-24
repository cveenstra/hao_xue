// Goes through the whole app in a real browser, at every size of window, by day and by
// night: each kind of screen, and of each kind of step the real ones with the longest texts,
// before and after the answer. Fails if anything scrolls, runs out of its box, is cut or
// covered, is too small to tap or to read, lies under the notch of a phone, if the writing is
// small though there is room, or if the page reports an error, asks another site for
// something, or shows "null".
//
//   node kit/tools/walk.mjs                    all sizes, day and night
//   node kit/tools/walk.mjs 390x844 dark       only those
//   node kit/tools/walk.mjs --every 320x568    every word and every question of the course
//   node kit/tools/walk.mjs wider              with letters a little wider, as Linux and some phones set them
//   SHOTS=<folder> node kit/tools/walk.mjs …   and save a picture of each screen that is wrong
//   BROWSER=webkit node kit/tools/walk.mjs …   in the browser that iPhones have, or firefox
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './files.mjs';
import { AS_PHONE, ENGINE, launch, serve } from './serve.mjs';

/** Phones, a phone with the bars of its browser (390x664), new iPhones held upright and on their side, a tablet, computers. */
export const SIZES = ['320x568', '360x640', '375x667', '390x664', '390x844', '393x852', '414x896', '667x375', '852x393', '768x1024', '1280x720', '1440x900'];
/** What the notch and the bar at the bottom take away once the app is installed: top, right, bottom, left. Only Chromium can play this. */
export const EDGES = { '393x852': [59, 0, 34, 0], '852x393': [0, 59, 21, 59] };
/** A phone with its keyboard open: the window, and what the keyboard leaves of it. */
export const KEYS = { '320x568': 220, '360x640': 260, '390x844': 370, '667x375': 140, '852x393': 150 };
const LOOKS = ['light', 'dark'], AT_ONCE = 4;

/** Runs in the page. Gives plain sentences, one for each thing that is wrong on the screen. */
export const inspect = () => {
  const app = document.getElementById('app'), W = innerWidth, H = innerHeight, out = [], rect = (e) => e.getBoundingClientRect();
  const name = (e) => `${e.tagName.toLowerCase()}${(e.getAttribute('class') ?? '').trim().split(/\s+/).filter(Boolean).map((c) => `.${c}`).join('')} "${(e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 28)}"`;
  const at = (r) => [r.left, r.top, r.right, r.bottom].map((x) => Math.round(x * 10) / 10).join(' ');
  const heard = (e) => getComputedStyle(e).clipPath === 'inset(50%)'; // only for people who listen to the page
  const seen = [...app.querySelectorAll('*')].filter((e) => { const r = rect(e); return r.width > 0 && r.height > 0 && !e.parentElement.closest('svg') && !heard(e) && getComputedStyle(e).visibility !== 'hidden'; });
  const styles = new Map(seen.map((e) => [e, getComputedStyle(e)])), flat = (e) => styles.get(e).display === 'inline', off = (e) => styles.get(e).position === 'absolute', around = (e) => (['contents', 'inline'].includes(getComputedStyle(e.parentElement).display) ? around(e.parentElement) : e.parentElement); // the box that has to hold it
  const spare = (e) => Math.max(2.5, 0.12 * parseFloat(styles.get(e).fontSize)); // the letters of a line reach a little over it
  const probe = document.createElement('i'); probe.style.cssText = 'position: fixed; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; document.body.append(probe);
  const [top, right, bottom, left] = ['Top', 'Right', 'Bottom', 'Left'].map((k) => parseFloat(getComputedStyle(probe)[`padding${k}`])), low = app.querySelector('.keys') ? H : H - bottom; probe.remove();
  const hidden = (r) => r.left < left - 0.6 || r.top < top - 0.6 || r.right > W - right + 0.6 || r.bottom > low + 0.6; // under the notch, or the bar at the bottom
  if (document.documentElement.scrollHeight > H || document.documentElement.scrollWidth > W || app.scrollHeight > app.clientHeight + 1 || app.scrollWidth > app.clientWidth + 1) out.push(`the page is larger than the window: ${app.scrollWidth}x${app.scrollHeight}`);
  for (const e of seen) {
    const r = rect(e), up = around(e);
    if (r.left < -0.6 || r.top < -0.6 || r.right > W + 0.6 || r.bottom > H + 0.6) out.push(`${name(e)} is off the screen: ${at(r)}`);
    if (flat(e) || e.matches('svg')) continue;
    if (!e.matches('input') && ![...e.querySelectorAll('*')].some((c) => styles.has(c) && off(c)) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + spare(e))) out.push(`${name(e)} needs ${e.scrollWidth}x${e.scrollHeight} and has ${e.clientWidth}x${e.clientHeight}`);
    if (up !== app && !off(e)) { const p = rect(up); if (r.left < p.left - 1 || r.top < p.top - 1 || r.right > p.right + 1 || r.bottom > p.bottom + 1) out.push(`${name(e)} runs out of ${name(up)}: ${at(r)} in ${at(p)}`); }
    if (e.matches('button, a, input, .sign, .cell, .option') && hidden(r) && (left || top || right || bottom)) out.push(`${name(e)} is under the edge that the phone keeps for itself: ${at(r)}`);
    if (e.matches('button, a, input') && !e.closest('[inert]') && (r.width < 43.5 || r.height < 43.5)) out.push(`${name(e)} is small to tap: ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  for (const a of seen.filter((e) => e.matches('a') && flat(e))) out.push(`${name(a)} is a link inside a text, and too small to tap`);
  // ---------- Text: size, color, and nothing on top of it ----------
  const paint = (globalThis.walkPaint ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })), known = (globalThis.walkColors ??= new Map());
  const rgb = (c) => { if (!known.has(c)) { paint.clearRect(0, 0, 1, 1); paint.fillStyle = c; paint.fillRect(0, 0, 1, 1); known.set(c, [...paint.getImageData(0, 0, 1, 1).data]); } return known.get(c); };
  const light = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ground = (e) => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c[3] > 250) return c; } return rgb('white'); };
  const words = [];
  const texts = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
  for (let n = texts.nextNode(); n; n = texts.nextNode()) {
    const e = n.parentElement;
    if (!n.textContent.trim() || !styles.has(e) || e.closest('svg')) continue;
    const s = styles.get(e), size = parseFloat(s.fontSize), range = document.createRange(); range.selectNodeContents(n);
    if (size < 12.99) out.push(`${name(e)} is set at ${s.fontSize}`);
    const large = e.closest('.sign .script, .sign .glyph'), high = large && range.getClientRects()[0]?.height / size, line = large && parseFloat(getComputedStyle(large).lineHeight) / parseFloat(getComputedStyle(large).fontSize); // a line lower than its font never counts as fitting, so the writing stays small
    if (large && high > line + Math.max(0.02, 1 / size)) out.push(`--script-line is ${line.toFixed(2)} and the font needs ${high.toFixed(2)}`);
    const [a, b] = [light(rgb(s.color)), light(ground(e))].toSorted((x, y) => y - x), ratio = (a + 0.05) / (b + 0.05);
    if (ratio < 4.5) out.push(`${name(e)} is hard to read: ${ratio.toFixed(1)} to 1`);
    for (const { 0: word, index } of n.textContent.matchAll(/[^\s\-\u2010-\u2014/\u05be\u200b]+/g)) { const part = document.createRange(); part.setStart(n, index); part.setEnd(n, index + word.length); if (new Set([...part.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top / 6))).size > 1) out.push(`${name(e)}: the word "${word}" is broken`); }
    const box = e.closest('button, .cell, .piece'), edge = box && styles.get(box).boxShadow !== 'none' && rect(box); // a box whose edge can be seen
    for (const r of range.getClientRects()) if (edge && r.width > 0.5 && (r.left < edge.left + 3 || r.right > edge.right - 3)) out.push(`${name(e)} touches the edge of ${name(box)}: ${at(r)} in ${at(edge)}`);
    if ([...range.getClientRects()].some((r) => r.width > 0.5 && hidden({ left: r.left, right: r.right, top: r.top + r.height * 0.16, bottom: r.bottom - r.height * 0.16 }))) out.push(`${name(e)} cannot be read under the edge of the phone`);
    for (const r of range.getClientRects()) if (r.width > 0.5) words.push([e, { left: r.left + 1, right: r.right - 1, top: r.top + r.height * 0.16, bottom: r.bottom - r.height * 0.16 }]);
  }
  const over = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  words.forEach(([a, p], i) => words.slice(i + 1).forEach(([b, q]) => { if (over(p, q)) out.push(`${name(a)} and ${name(b)} lie on each other`); }));
  // ---------- The round mark on an answer is whole, and leaves the words free ----------
  for (const mark of seen.filter((e) => e.matches('.option > .icon'))) {
    const r = rect(mark), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2, far = r.width / 2 - 1.5;
    const cover = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => document.elementFromPoint(x + a * (far + 0.5), y + b * (far + 0.5))).find((hit) => hit && !mark.contains(hit));
    if (cover) out.push(`the mark on ${name(mark.parentElement)} lies under ${name(cover)}`);
    for (const [e, q] of words) if (Math.hypot(Math.max(q.left - x, x - q.right, 0), Math.max(q.top - y, y - q.bottom, 0)) < far) out.push(`a mark lies on the words of ${name(e)}: ${at(q)} under ${at(r)}`);
  }
  // ---------- A tap in the middle of a button lands on that button ----------
  for (const b of seen.filter((e) => e.matches('button, a, input'))) { const r = rect(b), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (hit && !b.contains(hit) && !hit.contains(b)) out.push(`${name(b)} is under ${name(hit)}`); }
  // ---------- Each script runs its own way ----------
  for (const e of seen.filter((x) => x.matches('[dir]'))) if (styles.get(e).direction !== e.dir) out.push(`${name(e)} runs the wrong way`);
  // ---------- The lines of a sign keep off its border ----------
  for (const e of seen.filter((x) => x.matches('.sign, .tip'))) {
    const s = styles.get(e), box = rect(e), edge = (side) => parseFloat(s[`border${side}Width`]) + parseFloat(s[`padding${side}`]) - 2.5;
    for (const line of seen.filter((x) => x.parentElement === e)) { const r = rect(line); if (r.top < box.top + edge('Top') || r.bottom > box.bottom - edge('Bottom')) out.push(`${name(line)} stands too near the border of its sign`); }
  }
  // ---------- A heading is not left alone at the end of a page ----------
  const end = app.querySelector('.page:not(.probe) > .parts > :last-child');
  if (end?.matches('.heading') && seen.includes(end)) out.push(`${name(end)} stands at the end of a page, without what it is the heading of`);
  // ---------- The writing is the hero: from a common phone up it has at least its normal size ----------
  const hero = app.querySelector('.hero, .page:not(.probe) > .parts:has(> .grow .sign)'), size = hero && Number(getComputedStyle(hero).getPropertyValue('--fit'));
  if (hero && W >= 390 && low - top >= 800 && size < 1) out.push(`the writing is small, ${size} of its normal size, though there is room`);
  // ---------- Slips ----------
  const said = [app.innerText, ...seen.flatMap((e) => ['aria-label', 'placeholder', 'title'].map((k) => e.getAttribute(k) ?? ''))].join(' \n '), slip = said.match(/.{0,20}(\b(null|undefined|NaN)\b|\[object).{0,20}/);
  if (slip) out.push(`it says "${slip[0].trim()}"`);
  if (app.querySelectorAll('h1').length !== 1) out.push(`${app.querySelectorAll('h1').length} main headings`);
  if (!app.contains(document.activeElement)) out.push('the keyboard has no place on the page');
  return [...new Set(out)];
};

/** Runs in the page: makes the screens there and looks at each. `typing`: only those with a field, with the field in use. */
const walkHere = async ([code, every, from, count, typing]) => {
  const look = (0, eval)(`(${code})`), kit_ = (file) => import(new URL(`kit/${file}`, document.baseURI)), [{ screensOf, everyScreen }, { NOW }] = await Promise.all([kit_('tools/screens.mjs'), kit_('sitting.js')]);
  globalThis.walkList ??= every ? everyScreen(kit.app) : screensOf(kit.app);
  const field = (s) => (s.sitting ? !s.sitting.result && kit.app.kinds[s.sitting.steps[s.sitting.i].kind].does === 'type' : s.place.sheet === 'words');
  // A step is reached as a person reaches it, from its beginning: the writing has the size it got there.
  // What was just read must not move when the answer comes: the places before and after are compared.
  const PLACES = '.ask, .hero, .hero p, .option, .tray, .write input, .pad svg', places = () => Object.fromEntries([...document.querySelectorAll(PLACES)].map((e, i) => { const r = e.getBoundingClientRect(); return [`${e.className || e.tagName}${i}`, [r.left, r.top, r.width, r.height].map(Math.round)]; }));
  const reach = (state, ready) => {
    if (!state.sitting || state.sitting.result) { kit.show(state); ready(); return []; }
    const { marked, i, now } = state.sitting, asked = (at) => ({ ...state, sitting: { ...state.sitting, marked: marked.slice(0, i), now: at } });
    kit.show(asked(NOW)); ready();
    if (now.ok === null) { kit.show(state, false); return []; }
    kit.show(asked({ ...now, ok: null, shown: false, picked: null, note: null }), false);
    const before = places();
    kit.show(state, false);
    if (document.querySelector('#app.tight')) return []; // there was no room for the answer: the rest gives way
    const after = places();
    return Object.keys(before).filter((k) => after[k] && before[k].some((x, i) => Math.abs(x - after[k][i]) > 1)).map((k) => `${k.replace(/\d+$/, '')} moves with the answer: ${before[k]} to ${after[k]}`).slice(0, 2);
  };
  const list = typing ? globalThis.walkList.filter((x) => field(x.state)) : globalThis.walkList, part = list.slice(from, from + count), wrong = [];
  let shown = 0;
  for (const { name, state } of part) {
    const moved = reach(state, () => { if (typing) document.querySelector('#answer, #search').focus(); });
    for (let p = 0; p < (kit.pages()?.length ?? 1); p += 1) {
      if (p) kit.show({ ...state, place: { ...state.place, part: kit.pages()[p][0] } });
      shown += 1;
      const found = [...look(), ...moved];
      if (found.length) wrong.push({ name: `${name}${p ? `, page ${p + 1}` : ''}`, found, state: { ...state, place: { ...state.place, part: kit.pages()?.[p]?.[0] ?? 0 } } });
    }
  }
  return { left: list.length > from + count, shown, wrong };
};

const walk = async (browser, url, { size, look, every, typing }) => {
  const [width, height] = size.split('x').map(Number), phone = width < 900, wrong = [], tag = `${size} ${look}${typing ? ' typing' : ''}`;
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: look, reducedMotion: 'reduce', deviceScaleFactor: 1, ...(phone ? AS_PHONE : {}) }), page = await context.newPage();
  page.on('pageerror', (e) => wrong.push(`${tag}: ${e.message}`));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) wrong.push(`${tag}: ${m.text()}`); });
  page.on('request', (r) => { if (!r.url().startsWith(url) && !r.url().startsWith('data:')) wrong.push(`${tag}: asks for ${r.url()}`); });
  page.on('response', (r) => { if (r.status() >= 400) wrong.push(`${tag}: ${r.status()} for ${r.url()}`); });
  if (EDGES[size] && ENGINE === 'chromium') { const [top, right, bottom, left] = EDGES[size]; await (await context.newCDPSession(page)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top, right, bottom, left } }); }
  await page.goto(url); await page.waitForFunction(() => globalThis.kit); await page.evaluate(() => document.fonts.ready);
  if (typing) { await page.evaluate(() => { kit.act({ do: 'tab', id: 'words' }); document.querySelector('#search').focus(); }); await page.setViewportSize({ width, height: KEYS[size] }); await page.waitForTimeout(60); }
  const step = async (from, shown) => {
    const got = await page.evaluate(walkHere, [inspect.toString(), every, from, 100, typing]);
    for (const { name, found, state } of got.wrong) {
      wrong.push(...found.map((w) => `${tag}, ${name}: ${w}`));
      if (process.env.SHOTS) { await page.evaluate((s) => kit.show(s), state); await page.screenshot({ path: join(process.env.SHOTS, `${tag} ${name}`.replace(/[^\w.-]+/g, '_').slice(0, 90) + '.png') }); }
    }
    return got.left ? step(from + 100, shown + got.shown) : shown + got.shown;
  };
  const shown = await step(0, 0);
  await context.close();
  return { tag, shown, wrong };
};

/** A word is not as wide on every device: where each letter is set on whole pixels, ten letters can be 3 px wider. Chinese signs are whole already. */
const WIDER = '\n*:not(:lang(zh-Hans), :lang(zh-Hant)) { letter-spacing: 0.3px !important; } :lang(zh-Hans), :lang(zh-Hant) { letter-spacing: 0 !important; }';

if (import.meta.main) {
  const args = process.argv.slice(2), change = (path, content) => (content && path === 'kit/kit.css' && args.includes('wider') ? `${content}${WIDER}` : content), config = await loadConfig(), site = await serve(config, { change }), every = args.includes('--every'), asked = args.filter((a) => /^\d+x\d+$/.test(a)), sizes = asked.length ? asked : SIZES, looks = LOOKS.filter((l) => !args.some((a) => LOOKS.includes(a)) || args.includes(l));
  if (process.env.SHOTS) mkdirSync(process.env.SHOTS, { recursive: true });
  const jobs = sizes.flatMap((size) => looks.flatMap((look) => [{ size, look, every }, ...(KEYS[size] && !every ? [{ size, look, every, typing: true }] : [])])).values(), browser = await launch(), found = [], began = Date.now();
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (const job of jobs) { const r = await walk(browser, site.url, job).catch((e) => ({ tag: `${job.size} ${job.look}`, shown: 0, wrong: [`${job.size} ${job.look} stopped: ${e.message.split('\n').slice(0, 3).join(' ')}`] })); found.push(...r.wrong); console.log(`${r.tag}: ${r.shown} screens, ${r.wrong.length} wrong`); } }));
  await browser.close(); await site.close();
  for (const w of found.slice(0, Number(process.env.SAY) || 40)) console.log(`  ${w}`);
  console.log(`${found.length ? `${found.length} things wrong` : 'Nothing wrong'}, ${Math.round((Date.now() - began) / 1000)} s.`);
  process.exitCode = found.length ? 1 : 0;
}
