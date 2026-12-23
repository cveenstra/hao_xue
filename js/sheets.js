// The pages that are not questions: the characters and their parts, the tones, every
// syllable, the grammar, the card of a word, where it all comes from. Pure: gives pieces of
// HTML, and the kit puts as many on a page as fit.
import { isLearned } from '../kit/course.js';
import { count, esc, listed, printed, prose } from '../kit/html.js';
import { icon } from '../kit/icons.js';
import { cardLine, cell, large, meter, row, sayButton } from '../kit/parts.js';
import { brief, charsOf, metChars, PAIRS, toneScore, TONES } from './engine.js';
import { factsOf } from './kinds.js';
import { spoken, TONE_NAMES } from './pinyin.js';
import { charSign, contour, contours, line, meaning, mixed, paper, py, reading, sign, textLine, TONE_WORDS, wordSign, zh } from './words.js';

const REPO = 'https://github.com/cveenstra/hao_xue';
const link = (url, name, what) => `<a class="row" href="${url}" target="_blank" rel="noopener"><span class="found"><span>${name}</span><small>${what}</small></span>${icon('out')}</a>`;
const small = (html) => `<small>${html}</small>`;
const beside = (list, i, sheet) => ({ ...(i > 0 ? { prev: { sheet, id: list[i - 1] } } : {}), ...(i < list.length - 1 ? { next: { sheet, id: list[i + 1] } } : {}) });
/** Something to hear, or only to see when the device has no voice. */
const heard = (ctx, text, html, cls = '') => (ctx.voice ? cell('say', text, html, cls) : `<div class="cell ${cls}">${html}</div>`);

/** So many sentences are on the card of a word: the first ones of the course, which are the easiest. */
const EXAMPLES = 6;
/** Letters that do not sound as in English. Written for this app. */
const SPELLING = Object.freeze([
  ['q', 'like “ch” in “cheese”, with the tip of the tongue behind the lower teeth'], ['x', 'between “s” in “see” and “sh” in “she”, with the tongue as for q'], ['j', 'like q, but softer: no puff of air'],
  ['zh ch sh', 'like “j”, “ch” and “sh”, with the tip of the tongue curled back'], ['r', 'as for sh, but with the voice: close to the “s” in “measure”'],
  ['z', 'like “ds” in “beds”'], ['c', 'like “ts” in “cats”, with a puff of air'],
  ['ü', 'say “ee”, and round your lips as for “oo”. After j, q, x and y it is written u'],
  ['zhi chi shi ri', 'the i is not “ee” here: the consonant just hums on. The same after z, c and s'],
  ['b d g', 'without the voice, close to “p”, “t” and “k” without their puff of air. p, t and k have a strong one'],
]);
const CHANGES = Object.freeze([
  ['Two 3rd tones in a row: the first one is said as a 2nd tone.', ['你好', '可以', '水果']],
  ['不 is bù by itself, and bú before a 4th tone.', ['不客气']],
  ['一 is yī when you count, and at the end of a word. It is yí before a 4th tone, and yì before the others.', ['一下', '一起', '第一']],
]);

export const makeSheets = (db) => {
  const unitIds = db.units.map((u) => u.id), all = db.chars.map((c) => c.ch), byText = (text) => db.words.find((w) => w.zh === text);
  const unitOf = (i) => db.units[db.lessons[i].unit], canWrite = (ctx, ch) => isLearned(ctx.progress, `c:${ch}`);
  const tips = db.lessons.flatMap((l) => l.grammar.map((tip, n) => ({ id: `${l.id}.${n}`, tip, lesson: l }))), tipIds = tips.map((t) => t.id);
  const initials = db.sounds.initials.map((start, i) => ({ id: start || 'none', start, list: db.sounds.chart[i].filter(Boolean) })), starts = initials.map((x) => x.id);
  const pairWord = Object.fromEntries(PAIRS.map((p) => [p, db.withTones[p][0]])), inColumns = [...TONES, '5'].flatMap((b) => TONES.map((a) => `${a}-${b}`)); // the first tone across, the second one down
  const symbol = (ctx, c) => cell('go', `char/${c.ch}`, `${zh(c.ch, 'glyph')}<span>${py(c.py[0])}</span>${meter(ctx.progress.srs[`c:${c.ch}`])}`, 'symbol');
  const sits = (ctx, key, more = '') => `<p class="sits">${meter(ctx.progress.srs[key])} ${cardLine(ctx.progress.srs[key], ctx.today)}${more}</p>`;

  return {
    // ---------- Characters ----------
    chars: { ids: [''], show: (ctx) => {
      const can = all.filter((ch) => canWrite(ctx, ch)).length, met = new Set(metChars(db, ctx.progress)), now = db.units.find((u) => charsOf(db, u).some((c) => !met.has(c.ch))) ?? db.units[0];
      return {
        title: 'Characters', script: zh('汉字'),
        parts: [
          `<p class="lead">${can ? `You can write ${can} of ${all.length} characters.` : `${all.length} characters, stroke by stroke. Every unit brings its own.`}</p>`,
          ...db.units.map((u) => { const own = charsOf(db, u).map((c) => c.ch), done = own.filter((ch) => canWrite(ctx, ch)).length; return cell('go', `set/${u.id}`, `${zh(own.slice(0, 4).join(''))}<span>${esc(u.title)}</span><i class="fill" style="--share:${(done / own.length).toFixed(2)}"></i>`, `set${u === now ? ' here' : ''}`); }),
        ],
        main: { do: 'start', id: 'draw/weakest', name: 'Practice writing' },
      };
    } },
    set: { ids: unitIds, show: (ctx, id) => ({ title: db.unit[id].title, up: { sheet: 'chars' }, ...beside(unitIds, unitIds.indexOf(id), 'set'), parts: charsOf(db, db.unit[id]).map((c) => symbol(ctx, c)), main: { do: 'start', id: `draw/unit:${id}`, name: 'Write these' } }) },
    char: { ids: all, show: (ctx, id) => {
      const c = db.char[id], card = ctx.progress.srs[`c:${id}`];
      return {
        title: `Character ${all.indexOf(id) + 1} of ${all.length}`, say: id, up: { sheet: 'set', id: unitOf(c.first).id }, ...beside(all, all.indexOf(id), 'char'),
        parts: [
          large(charSign(c)),
          `<p>${c.comps.length ? `Built from ${listed(c.comps.map((x) => `${zh(x.c)} ${prose(x.en)}`))}. ` : ''}${c.radical === id ? 'It is a radical itself.' : `Its radical is ${zh(c.radical)}, ${prose(c.radical_en)}.`}</p>`, `<p class="note">In the dictionary: ${meaning(c.def)}.</p>`,
          ...c.words.filter((w) => db.word[w]).map((w) => row('go', `word/${w}`, `${zh(db.word[w].zh)}<span class="found"><span>${py(db.word[w].py)}</span><span>${meaning(db.word[w].en)}</span></span>`, 'of-word')),
          sits(ctx, `c:${id}`, card ? ` Written ${count(card.seen, 'time')}, ${card.seen - card.miss} of them right.` : ''),
        ],
        main: { do: 'start', id: `draw/${id}`, name: 'Write it' },
      };
    } },

    // ---------- Tones ----------
    tones: { ids: [''], show: (ctx) => {
      const score = toneScore(ctx.progress), ma = [...db.sounds.minimal.find((m) => m.base === 'ma').items, { zh: '吗', py: 'ma5', en: byText('吗').en }];
      return {
        title: 'Tones', script: zh('声调'),
        parts: [
          `<p class="lead">A syllable has one of four tones, or it is light. Here every tone has its color.${score.all ? ` So far ${score.right} of your ${count(score.all, 'tone answer')} were right.` : ''}</p>`,
          ...ma.map((x, i) => heard(ctx, x.zh, `${contour(i + 1)}<span class="name">${TONE_WORDS[i + 1]}</span>${zh(x.zh, 'glyph')}${py(x.py)}`, 'tone-card')),
          row('go', 'in-a-row', 'Two tones in a row'), row('go', 'minimal', 'One sound, four words'), row('go', 'changes', 'When a tone changes'), row('go', 'syllables', 'Every syllable'),
        ],
        main: { do: 'start', id: 'tones/drill', name: 'Practice tones' },
      };
    } },
    'in-a-row': { ids: [''], show: (ctx) => ({
      title: 'Two tones in a row', up: { sheet: 'tones' },
      parts: inColumns.map((p) => { const w = pairWord[p]; return heard(ctx, w.zh, `${contours(p)}${zh(w.zh)}${small(py(w.py))}${meter(ctx.progress.srs[`t:${p}`])}`, 'pair'); }), main: { do: 'start', id: 'tones/drill', name: 'Practice tones' },
    }) },
    minimal: { ids: [''], show: (ctx) => ({
      title: 'One sound, four words', up: { sheet: 'tones' },
      parts: db.sounds.minimal.flatMap((m) => m.items.map((x, i) => (x ? heard(ctx, x.zh, `${zh(x.zh, 'glyph')}<span>${py(x.py)}</span>${small(prose(brief(x.en).split(',')[0]))}`, 'apart') : `<div class="cell apart none">${contour(i + 1)}${small('no common word')}</div>`))), main: { do: 'start', id: 'tones/drill', name: 'Practice tones' },
    }) },
    changes: { ids: [''], show: () => ({
      title: 'When a tone changes', up: { sheet: 'tones' },
      parts: [
        '<p class="lead">Pinyin is written as in the dictionary. In these places it is said another way.</p>',
        ...CHANGES.map(([rule, words]) => `<div class="rule"><p>${mixed(rule)}</p>${words.map(byText).map((w) => `<p class="change">${zh(w.zh)}${py(w.py)}${spoken(w.py, w.zh) ? `${icon('next')}${py(spoken(w.py, w.zh))}` : ''}</p>`).join('')}</div>`),
      ],
    }) },
    syllables: { ids: [''], show: () => ({
      title: 'Every syllable', up: { sheet: 'tones' },
      parts: [`<p class="lead">${db.sounds.chart.flat().filter(Boolean).length} syllables, by the way they begin. Mandarin has no others. Every one can have any of the tones.</p>`, ...initials.map((x) => cell('go', `initial/${x.id}`, `<span class="tr start">${x.start || 'a e o'}</span>${small(`${x.list.length}<span class="sr"> syllables</span>`)}`))],
    }) },
    initial: { ids: starts, show: (_, id) => { const x = initials.find((y) => y.id === id); return { title: x.start ? `Beginning with ${x.start}` : 'Without a consonant', up: { sheet: 'syllables' }, ...beside(starts, starts.indexOf(id), 'initial'), parts: x.list.map((s) => `<div class="cell four-tones">${TONES.map((t) => py(`${s.replace('ü', 'u:')}${t}`)).join('')}</div>`) }; } },
    spelling: { ids: [''], show: () => ({ title: 'How pinyin sounds', up: { sheet: 'more' }, parts: ['<p class="lead">Most letters are close to English. These are not.</p>', ...SPELLING.map(([letters, text]) => `<div class="rule line"><span class="tr">${letters}</span><p>${text}.</p></div>`)] }) },

    // ---------- Grammar ----------
    grammar: { ids: [''], show: () => ({ title: 'How Mandarin works', up: { sheet: 'more' }, parts: tips.map((t) => row('go', `how/${t.id}`, `<span>${mixed(t.tip.title)}</span>`)) }) },
    how: { ids: tipIds, show: (_, id) => {
      const { tip, lesson } = tips.find((t) => t.id === id), unit = db.units[lesson.unit];
      return { title: printed(tip.title), up: { sheet: 'grammar' }, say: tip.zh, ...beside(tipIds, tipIds.indexOf(id), 'how'), parts: [large(sign(paper(db, tip.tokens), textLine('meaning', prose(tip.en)))), `<p class="lead">${mixed(tip.text)}</p>`, row('go', `unit/${unit.id}`, `<span>Taught in ${esc(unit.title)}</span>`)] };
    } },

    // ---------- One word ----------
    word: { ids: [...db.words, ...db.extras].map((w) => w.id), show: (ctx, id) => {
      const w = db.word[id], lesson = db.lessons[db.at[id]], examples = db.sentences.filter((s) => s.tokens.includes(id)), more = examples.length - EXAMPLES;
      return {
        title: 'Word', up: { sheet: 'words' }, say: w.zh,
        parts: [
          large(wordSign(ctx, w)), ...factsOf(w).map((x) => `<p>${x}</p>`),
          ...[...new Set(w.zh)].filter((c) => db.char[c]).map((c) => row('go', `char/${c}`, `${zh(c)}<span class="found"><span>${db.char[c].py.map(py).join(' / ')}</span><span>${meaning(db.char[c].en)}</span></span>`, 'of-word')),
          ...examples.slice(0, EXAMPLES).map((s) => `<div class="example">${line(db, s.tokens)}${sayButton(ctx, s.zh)}<p>${reading(db, s.tokens)}</p><p>${prose(s.en)}</p></div>`),
          ...(more > 0 ? [`<p class="note">${count(more, 'other sentence')} of the course ${more === 1 ? 'has' : 'have'} this word too.</p>`] : []),
          ...(lesson ? [sits(ctx, `w:${id}`), row('go', `unit/${db.units[lesson.unit].id}`, `<span>Taught in ${esc(db.units[lesson.unit].title)}</span>`)] : []),
        ],
      };
    } },

    // ---------- Where it comes from ----------
    about: { ids: [''], show: (ctx) => ({
      title: 'About', up: { sheet: 'more' },
      parts: [
        `<p class="lead">${zh('好学')} ${py('hao4 xue2')} means “eager to learn”. This is a free course in Mandarin with all words of HSK 1 and HSK 2: ${count(db.words.length, 'word')}, ${count(all.length, 'character')} and ${count(db.sentences.length, 'sentence')} in ${count(db.units.length, 'unit')}.</p>`,
        '<p>A question you miss comes back at the end of the lesson. After that, a word comes back after 1, 3, 7, 16, 35 and 80 days. Miss it, and it starts again.</p>',
        `<p>${ctx.voice ? 'The voice is the one your device has. It is made by a machine, so take it as a guide.' : 'This device has no Chinese voice, so nothing is read aloud. Phones and Macs can add one in their settings.'}</p>`,
        '<p>Every English meaning comes from the entry of the word in CC-CEDICT. The examples for the grammar were written for this course from words that it teaches.</p>',
        link('https://www.mdbg.net/chinese/dictionary?page=cc-cedict', 'CC-CEDICT', 'words, pinyin, traditional forms and meanings'), link('https://www.hskhsk.com/word-lists.html', 'hskhsk.com', 'the word lists of HSK 1 and HSK 2, 2012'), link('https://tatoeba.org', 'Tatoeba', 'most of the sentences, CC BY 2.0 FR'),
        link('https://github.com/skishore/makemeahanzi', 'Make Me a Hanzi', 'strokes, radicals and parts of the characters'), link(`${REPO}/blob/main/SOURCES.md`, 'All sources', 'with their licenses, and what was changed'),
        '<p>It helps you learn. It does not replace a teacher.</p>',
      ],
    }) },
  };
};
