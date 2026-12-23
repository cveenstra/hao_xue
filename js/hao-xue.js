// The Mandarin app: the one frozen object that the kit draws (see kit/contract.js). Pure.
import { freeze } from '../kit/names.js';
import { printed } from '../kit/html.js';
import { brief, buildCards, buildLesson, buildReview, buildTones, buildUnitPractice, buildUnitTest, buildWriting, indexData, knows, TEST } from './engine.js';
import { makeKinds } from './kinds.js';
import { marks } from './pinyin.js';
import { packFor, unpack } from './saved.js';
import { makeSheet, phraseOf, PHRASES } from './sheet.js';
import { makeSheets } from './sheets.js';
import { line, meaning, py, TONE_WORDS, zh } from './words.js';

export const DATA = Object.freeze(['course', 'chars', 'pinyin', 'strokes-1', 'strokes-2']);

/** A lesson is named after two or three of its words: those that are short in English, up to six characters. On a page the characters and the English have a line each. */
const namesOf = (db, lesson) => {
  const words = lesson.words.map((id) => ({ zh: db.word[id].zh, en: brief(db.word[id].en).split(',')[0] })), long = (list) => list.reduce((n, w) => n + w.zh.length, 0);
  const named = [...words.filter((w) => w.en.length <= 14), ...words.filter((w) => w.en.length > 14)].reduce((list, w) => (list.length < 3 && long(list) + w.zh.length <= 6 ? [...list, w] : list), []);
  return { zh: named.map((w) => w.zh).join(' '), en: printed(named.map((w) => w.en).join(', ')) };
};
/** The words in the squares of a unit, with how they are said and what they mean. */
const spelled = (db, unit) => PHRASES[unit].map((text) => db.words.find((w) => w.zh === text)).map((w) => `<span class="heard">${py(w.py)}<small>${meaning(brief(w.en))}</small></span>`).join('');

/** `files` has the content of data/course.json and so on, by name. */
export const makeApp = (files) => {
  const db = indexData(files), sheet = makeSheet(db);
  const units = db.units.map((u) => ({ id: u.id, name: u.title, line: `HSK ${u.hsk}`, script: `<span class="phrase">${zh(phraseOf(u.id))}</span><span class="spelled">${spelled(db, u.id)}</span>`, lessons: u.lessons.map((id) => ({ id, name: Object.values(namesOf(db, db.lesson[id])).join('\n'), keys: db.lesson[id].words.map((w) => `w:${w}`) })) }));
  const unitUp = (id) => ({ sheet: 'unit', id }), ids = units.map((u) => u.id), how = (ctx, seed) => ({ speech: ctx.voice, seed, srs: ctx.progress.srs });

  return freeze({
    id: 'hao-xue', name: 'Hào Xué', purpose: 'Mandarin in small steps.',
    writing: { lang: 'zh-Hans', dir: 'ltr', voice: ['zh', 'cmn'], rate: 0.8, aloud: true },
    ground: { day: '#ffffff', night: '#12100f' },
    praise: ['对！', 'Right!', '很好！', 'Good.'], becomes: 'written',
    saved: { key: 'haoxue.v1', settingsKey: null, unpack, pack: packFor((id) => Boolean(db.lesson[id])) },
    settings: [
      { id: 'pinyin', name: 'Pinyin in questions', note: 'Less pinyin, more reading.', start: 'auto', choices: [['auto', 'Until I know it'], ['always', 'Always'], ['never', 'Never']] },
      { id: 'trad', name: 'Traditional characters', note: 'Under the simplified ones, where they differ.', start: false, choices: [[true, 'On'], [false, 'Off']] },
    ],
    tabs: [{ id: 'chars', name: 'Hanzi', icon: 'letters', sheet: 'chars' }, { id: 'tones', name: 'Tones', icon: 'tone', sheet: 'tones' }],
    more: [{ sheet: 'grammar', name: 'How Mandarin works', icon: 'book' }, { sheet: 'spelling', name: 'How pinyin sounds', icon: 'read' }, { sheet: 'about', name: 'About', icon: 'about' }],
    units,
    words: {
      list: db.words.map((w) => ({ id: w.id, key: `w:${w.id}`, script: [...new Set([w.zh, w.trad])], reading: [marks(w.py)], meaning: [w.en] })),
      fold: { script: (text) => text.normalize('NFC').replace(/\s/g, ''), reading: (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/v/g, 'u').replace(/[^a-z]/g, '') },
      row: (ctx, id) => { const w = db.word[id]; return { script: zh(w.zh), reading: py(w.py), meaning: meaning(w.en) }; },
    },
    knows: (key) => knows(db, key),
    label: (_, key) => { const id = key.slice(2); return { w: () => zh(db.word[id].zh), c: () => zh(id), s: () => line(db, db.sentence[id].tokens), t: () => `${id.length > 1 ? 'tones' : 'tone'} ${id.split('-').map((t) => `<b class="t${t}">${TONE_WORDS[t]}</b>`).join(' + ')}` }[key[0]](); },
    kinds: makeKinds(db),
    sittings: {
      lesson: { ids: db.lessons.map((l) => l.id), make: (ctx, id, seed) => ({ name: namesOf(db, db.lesson[id]).en, steps: buildLesson(db, db.lesson[id], how(ctx, seed)), marks: [id], base: 10, again: true, up: unitUp(db.units[db.lesson[id].unit].id) }) },
      test: { ids, make: (_, id, seed) => ({ name: db.unit[id].title, steps: buildUnitTest(db, db.unit[id], { seed }), marks: db.unit[id].lessons, base: 5, again: false, need: TEST.need, up: unitUp(id) }) },
      practice: { ids, make: (ctx, id, seed) => ({ name: db.unit[id].title, steps: buildUnitPractice(db, db.unit[id], how(ctx, seed)), marks: [`P:${id}`], base: 10, again: true, up: unitUp(id) }) },
      review: { ids: [], make: (ctx, keys, seed) => ({ name: 'Review', steps: buildReview(db, keys, how(ctx, seed)), marks: [], base: 5, again: true, up: { sheet: 'today' } }) },
      cards: { ids: ids.map((id) => `unit:${id}`), make: (_, deck, seed) => { const id = deck.slice(5); return { name: db.unit[id].title, steps: buildCards(db, db.unit[id], { seed }), marks: [], base: 0, again: true, up: unitUp(id) }; } },
      draw: { ids: ['weakest', ...ids.map((id) => `unit:${id}`), ...db.chars.map((c) => c.ch)], make: (ctx, what) => ({ name: 'Characters', steps: buildWriting(db, what, ctx.progress), marks: [], base: 0, again: what.length > 1, up: what === 'weakest' ? { sheet: 'chars' } : what.startsWith('unit:') ? { sheet: 'set', id: what.slice(5) } : { sheet: 'char', id: what } }) },
      tones: { ids: ['drill'], make: (ctx, _, seed) => ({ name: 'Tones', steps: buildTones(db, how(ctx, seed)), marks: [], base: 5, again: true, up: { sheet: 'tones' } }) },
    },
    sheets: makeSheets(db),
    picture: (_, standings) => sheet.picture(standings),
    art: (_, standing, was) => sheet.art(standing, was),
    cheer: (_, what) => { const ch = what.startsWith('draw/') ? what.slice(5) : ''; return db.char[ch] ? sheet.written(ch) : sheet.seal(); },
    /** The addresses of the first version were #learn, #chars, #tones, #review and #more. */
    links: (path) => { const to = { learn: 'today', chars: 'chars', tones: 'tones', review: 'today', more: 'more' }[path]; return to ? { do: 'go', id: to } : null; },
  });
};
