// The pieces that apps build their pages from: writing in the language of the app, the sign
// that shows it large, buttons, cells, lines. Pure: gives HTML. Their looks are in kit.css.
import { act, esc } from './html.js';
import { icon } from './icons.js';
import { daysBetween, strength } from './spacing.js';

/** A button that says a text aloud. Without a voice on the device there is no button. */
export const sayButton = (ctx, text, name = 'Hear it') => (ctx.voice ? `<button type="button" class="say" ${act('say', text)} aria-label="${esc(name)}">${icon('sound')}</button>` : '');
/** The same, large: what a listening question has in its sign. */
export const hear = (text) => `<button type="button" class="hear" ${act('say', text)} aria-label="Hear it again">${icon('sound')}</button>`;
/** Five marks, filled as far as a card sits. */
export const meter = (card) => `<span class="meter" role="img" aria-label="${strength(card)} of 5">${[1, 2, 3, 4, 5].map((n) => `<i${n <= strength(card) ? ' class="on"' : ''}></i>`).join('')}</span>`;
/** "today", "tomorrow", "in 5 days", "in 3 weeks" */
export const inDays = (day, today) => { const n = daysBetween(today, day); return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : n < 14 ? `in ${n} days` : `in ${Math.round(n / 7)} weeks`; };
/** What is known about a card, in one line. */
export const cardLine = (card, today) => (!card ? 'Not met yet.' : card.box === 1 ? 'Missed last time. It comes back today.' : `It comes back ${inDays(card.due, today)}.`);
/** A large button that is one cell in a row of them. */
export const cell = (what, id, html, cls = '') => `<button type="button" class="cell${cls ? ` ${cls}` : ''}" ${act(what, id)}>${html}</button>`;
/** A line that leads somewhere. */
export const row = (what, id, html, cls = '') => `<button type="button" class="row${cls ? ` ${cls}` : ''}" ${act(what, id)}>${html}${icon('next')}</button>`;

// ---------- Writing ----------
/** The first part of a page, when it gets the room that is left: a sign, as large as fits. */
export const large = (html) => `<div class="grow">${html}</div>`;
/** A gap inside a line of a sign, painted in after the answer. */
export const gap = (html) => `<span class="gap"><span class="later">${html}</span></span>`;
const HIDDEN = '\u200b'; // a space that nobody sees: a line may break there
/**
 * The writing of one language. Gives { whole, inline, sign }.
 *   apart  true for a language that sets no space between its words. A line then only breaks
 *          at a space or a hidden space (see `inRow`), so no word is torn
 *   low    finds what reaches far under its line. Writing without that has the class "high":
 *          the next line can come closer
 */
export const writingIn = ({ lang, dir }, { apart = false, low = /^/ } = {}) => {
  const here = `lang="${lang}" dir="${dir}"`;
  /** A text as HTML, for a line of a sign. */
  const whole = (text) => (apart ? text.split(/([\s\u200b]+)/).map((part, i) => (i % 2 || !part ? part : `<span class="whole">${esc(part)}</span>`)).join('') : esc(text));
  /** Writing inside a line of text or a button. */
  const inline = (text, cls = '') => `<span class="writing${cls ? ` ${cls}` : ''}" ${here}>${whole(text)}</span>`;
  /**
   * The sign: `lines` are { hear?, script or glyph, reading, meaning } as HTML, a glyph being a
   * single letter or character. `later` names the lines that are painted in only after the answer;
   * until then dotted lines keep their place. When the writing itself is asked for, what is
   * given stands above it.
   */
  const sign = (lines, later = '') => {
    const asked = later.split(' '), all = Object.entries(lines).filter(([, html]) => html), isAsked = ([name]) => asked.includes(name), isWriting = ([name]) => name === 'script' || name === 'glyph';
    const backwards = all.some((l) => !isAsked(l)) && all.some((l) => isAsked(l) && isWriting(l)), order = backwards ? [...all.filter((l) => !isAsked(l)), ...all.filter(isAsked)] : all;
    const line = ([name, html]) => `<p class="${name}${isAsked([name]) ? ' asked' : ''}${isWriting([name]) && !low.test(html) ? ' high' : ''}"${isWriting([name]) ? ` ${here}` : ''}>${isAsked([name]) ? `<span class="later">${html}</span>` : html}</p>`;
    return `<div class="sign${backwards ? ' backwards' : ''}">${order.map(line).join('')}</div>`;
  };
  return Object.freeze({ whole, inline, sign });
};

// ---------- Sentences ----------
/** Marks stay with their word: "?" with the one before it, an opening quote with the one after. */
const groups = (list, textOf) => list.reduce((all, x, i) => {
  const isMark = (t) => !/[\p{L}\p{N}]/u.test(t), opens = (t) => /^[\p{Ps}\p{Pi}]+$/u.test(t);
  return i && ((isMark(textOf(x)) && !opens(textOf(x))) || opens(textOf(list[i - 1]))) ? [...all.slice(0, -1), [...all.at(-1), x]] : [...all, [x]];
}, []);
/** A sentence of a language without spaces: its words with a hidden space between them. */
export const inRow = (words) => groups(words, (w) => w).map((g) => g.join('')).join(HIDDEN);
/** A sentence whose words can be tapped. `parts` are { text, gloss }: gloss is what the tap says, as HTML; a part without one is only text. `spaced`: whether the language sets spaces between words. */
export const tappable = (parts, spaced = true) => ({
  html: groups(parts.map((p, i) => ({ ...p, i })), (p) => p.text).map((g) => { const html = g.map((p) => (p.gloss ? `<button type="button" class="word" ${act('gloss', p.i)}>${esc(p.text)}</button>` : esc(p.text))).join(''); return g.length > 1 ? `<span class="whole">${html}</span>` : html; }).join(spaced ? ' ' : HIDDEN),
  gloss: Object.fromEntries(parts.flatMap((p, i) => (p.gloss ? [[i, p.gloss]] : []))),
});
