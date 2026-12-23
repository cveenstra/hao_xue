// What the kit's tools need to know about this app. The page itself never loads this file.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA, makeApp } from './js/hao-xue.js';

export const ROOT = import.meta.dirname;
const read = (name) => JSON.parse(readFileSync(join(ROOT, 'data', `${name}.json`), 'utf8'));

/** The letters of the characters and of pinyin come from one font, those of the English from another. */
const PINYIN = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüĀÁǍÀĒÉĚÈŌÓǑÒ', LETTERS = String.fromCodePoint(...Array.from({ length: 26 }, (_, i) => 65 + i), ...Array.from({ length: 26 }, (_, i) => 97 + i));
const isChinese = (c) => /[\p{Script=Han}\u3000-\u303f\uff00-\uffef]/u.test(c), signs = (text, keep) => [...new Set(text)].filter(keep).join('');

export default {
  root: ROOT,
  /** Where the site lives: the last part of its address. The tools serve it at the same place. */
  base: '/hao_xue/',
  /** What the site is made of. Everything here goes into the offline copy. */
  site: ['index.html', 'manifest.webmanifest', 'art', 'css', 'data', 'fonts', 'icons', 'js', 'kit'],
  /** Parts of those folders that the page does not need. */
  leave: ['kit/tools', 'kit/test', 'kit/MANIFEST.json', 'kit/contract.js', 'fonts/LICENSE.txt', 'data/ARPHICPL.txt', 'icons/plate.svg', 'icons/made-from.json'],
  /** The icons for phones and computers, and the drawing that each is made from. */
  icons: [['icons/icon.svg', 192], ['icons/icon.svg', 512], ['icons/plate.svg', 180], ['icons/plate.svg', 512]].map(([from, size]) => ({ from, size, to: from.replace('.svg', `-${size}.png`) })),
  styles: ['kit/kit.css', 'css/hao-xue.css'],
  /** Text in colors of its own, and what it stands on: the kit's checks look at the contrast. */
  contrast: ['t1', 't2', 't3', 't4', 't5'].flatMap((tone) => ['paper', 'surface', 'sign'].map((ground) => [tone, ground])),
  /** Parts of the data that never come on the screen, so the fonts do not need their signs. */
  unseen: [/"radical_def":"[^"]*"/g, /"d":"[^"]*"/g],
  /** The app object, made here as the page makes it. */
  load: () => makeApp(Object.fromEntries(DATA.map((name) => [name, read(name)]))),
  fonts: [
    { family: 'LXGW WenKai', out: 'wenkai', weight: '400 800', from: '@fontsource/lxgw-wenkai', files: ['files/lxgw-wenkai-latin-500-normal.woff2'], only: (text) => signs(text, (c) => isChinese(c) || PINYIN.includes(c) || '“”’…·/.,:?!- \u00a0'.includes(c)), also: LETTERS + PINYIN },
    {
      family: 'Besley', out: 'besley', weight: '400 800', axes: { wght: { min: 400, max: 800, default: 500 } }, from: '@fontsource-variable/besley', files: ['files/besley-latin-wght-normal.woff2', 'files/besley-latin-ext-wght-normal.woff2'],
      only: (text) => signs(text, (c) => !isChinese(c) && !(PINYIN.includes(c) && c > 'ÿ')),
      /** More than the course shows: what a person may type into the look-up. */
      also: String.fromCodePoint(...Array.from({ length: 95 }, (_, i) => 32 + i)),
    },
  ],
  fontBytes: 230_000,
  /** A save as the first version of the app wrote it, with a field that nobody knows: kit/tools/flows.mjs opens it. */
  oldSave: {
    'haoxue.v1': {
      v: 1, savedAt: 1766300000000, xp: 640, streak: { count: 6, last: '2026-12-21' }, daily: { date: '2026-12-21', xp: 40 },
      lessons: { u1l1: { done: true, best: 0.9, at: 1766200000000 }, u1l2: { done: true, best: 1, at: 1766300000000 }, 'a-lesson-that-is-gone': { done: true, best: 1, at: 1 } },
      items: { w1: { b: 3, due: '2026-12-28', r: 6, w: 1, at: 1766200000000 }, w3: { b: 4, due: '2099-01-01', r: 5, w: 0, at: 1766300000000 }, w7: { b: 0, due: '2026-12-20', r: 2, w: 2, at: 1766100000000 }, w9999: { b: 2, due: '2026-12-30', r: 3, w: 0, at: 1 } },
      chars: { 你: { b: 1, due: '2026-12-20', r: 3, w: 0, at: 1766200000000, acc: 0.93, traced: 3 } },
      tones: { right: 17, wrong: 5 }, settings: { trad: true, pinyin: 'always', audio: false, speed: 0.6, somethingNew: 7 }, fromTheFuture: { keep: ['me', 1] },
    },
  },
  /** Addresses of the first version, and where they lead now. */
  oldLinks: { '#learn': 'today', '#chars': 'chars', '#tones': 'tones', '#review': 'today', '#more': 'more' },
  /** The texts that are shaped, character by character, in the check of the fonts. */
  shaped: () => { const { words, extras, sentences } = read('course'), { chars } = read('chars'); return { lang: 'zh-Hans', script: 'Hani', direction: 'ltr', texts: [...[...words, ...extras].flatMap((w) => [w.zh, w.trad]), ...sentences.map((s) => s.zh), ...chars.flatMap((c) => [c.ch, c.radical, ...c.comps.map((x) => x.c)])].filter(Boolean) }; },
};
