// The app as an object, made from the real course, and a few small helpers for the tests.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { wordsOf } from '../kit/html.js';
import { indexData } from '../js/engine.js';
import { DATA, makeApp } from '../js/hao-xue.js';

export const FILES = Object.fromEntries(DATA.map((name) => [name, JSON.parse(readFileSync(join(import.meta.dirname, '../data', `${name}.json`), 'utf8'))]));
export const APP = makeApp(FILES), db = indexData(FILES), DAY = '2026-12-23';
/** What a learner has set and knows. `known` lists cards that were right three times. */
export const ctxWith = ({ pinyin = 'auto', trad = false, voice = true, known = [], srs = {} } = {}) => ({
  settings: { pinyin, trad }, today: DAY, voice,
  progress: { done: {}, srs: { ...Object.fromEntries(known.map((key) => [key, { box: 4, due: '2027-01-01', miss: 0, seen: 3 }])), ...srs } },
});
const VOID = /^(?:br|hr|img|input|meta|link)$/i;
/** The text of a piece of HTML, without what is inside a tag that `hides` finds: what a learner can see. */
export const seen = (html, hides = (tag) => /class="[^"]*\blater\b/.test(tag)) => wordsOf(html.split(/(<[^>]*>)/).reduce(({ text, open }, x) => {
  const name = x.match(/^<\/?([a-z][a-z0-9-]*)/i)?.[1];
  if (!name) return { text: open.some(Boolean) ? text : text + x, open };
  if (x.startsWith('</')) return { text: `${text} `, open: open.slice(0, -1) };
  return VOID.test(name) || x.endsWith('/>') ? { text, open } : { text: `${text} `, open: [...open, hides(x)] };
}, { text: '', open: [] }).text);
/** The parts of a piece of HTML that stand in tags of one class, as text, in their order. */
export const inside = (html, tag, cls) => [...html.matchAll(new RegExp(`<${tag} class="(?:[^"]* )?${cls}(?: [^"]*)?"[^>]*>(.*?)</${tag}>`, 'g'))].map(([, x]) => x.replace(/<[^>]*>/g, ''));
