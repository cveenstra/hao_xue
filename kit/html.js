// Small helpers for writing HTML as text. Pure.
const MARKS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => MARKS[c]);
/** English text with the quotes and apostrophes of print; `prose` gives it as HTML. */
export const printed = (text) => text.replace(/"([^"]*)"/g, '“$1”').replace(/(\p{L})'(?=\p{L})/gu, '$1’');
export const prose = (text) => esc(printed(text));

/** What a tap does: `do` names the action, `id` says on what. The key finds the same button again after a redraw. */
export const act = (what, id) => `data-do="${what}"${id === undefined ? '' : ` data-id="${esc(id)}"`} data-key="${esc(id === undefined ? what : `${what}-${id}`)}"`;

/** The words of a piece of HTML, as a person reads them. */
export const wordsOf = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/&(amp|lt|gt|quot|#39);/g, (_, n) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[n]).replace(/\s+/g, ' ').trim();
/** Every tap in a piece of HTML: [action, id]. */
export const tapsOf = (html) => [...String(html).matchAll(/data-do="([^"]*)"(?: data-id="([^"]*)")?/g)].map(([, what, id]) => [what, id === undefined ? undefined : wordsOf(id)]);
/** "a, b and c" */
export const listed = (list) => [list.slice(0, -1).join(', '), list.at(-1)].filter(Boolean).join(' and ');
/** "1 point", "12,480 points": the two are never torn, so the space between them is one where no line breaks. */
export const count = (n, one, many = `${one}s`) => `${String(n).replace(/\B(?=(\d{3})+$)/g, ',')}\u00a0${n === 1 ? one : many}`;
