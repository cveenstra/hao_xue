// How each kind of step looks: what is asked, the sign, the answers. Pure: a step from
// engine.js and the learner's settings go in, plain data with HTML in it comes out.
// The shapes are described in kit/contract.js.
import { esc, prose } from '../kit/html.js';
import { hear } from '../kit/parts.js';
import { brief, isBuilt, patternOf, writable } from './engine.js';
import { checkTyped, marks, TONE_NAMES } from './pinyin.js';
import { linesOf, shapesOf } from './strokes.js';
import { charSign, contour, contours, glossOf, meaning, mixed, paper, py, said, shows, sign, squares, textLine, TONE_WORDS, wordSign, zh } from './words.js';

const small = (html) => `<small>${html}</small>`;
const facts = (list) => (list.length ? `<div class="facts">${list.map((x) => `<p>${x}</p>`).join('')}</div>` : '');

/** What else there is to say about a word, in short lines: how it is said, and how it is used. */
export const factsOf = (w) => [said(w), w.note && mixed(w.note)].filter(Boolean);
/** What the characters of a longer word mean one by one. */
const partsOf = (db, w) => (writable(db, w).length > 1 ? [[...new Set(writable(db, w))].map((c) => `${zh(c)} ${meaning(brief(db.char[c].en))}`).join(', ')] : []);

export const makeKinds = (db) => {
  const word = (step) => db.word[step.id];
  const inEnglish = (step) => step.options.map((id) => ({ id, html: meaning(db.word[id].en) }));
  /** All answers show their pinyin, or none: else the new words among them would stand out. */
  const inChinese = (step, ctx, bare = false) => { const known = bare || !shows(ctx, word(step)); return step.options.map((id) => ({ id, html: `${zh(db.word[id].zh)}${known ? '' : ` ${small(py(db.word[id].py))}`}` })); };
  const inTones = (step) => step.options.map((p) => ({ id: p, html: contours(p) }));
  /** The sound of a changed word is not what is written: say so once the answer is there. */
  const saidLater = (w) => (said(w) ? { note: `<span class="later">${said(w)}</span>` } : {});
  const minimal = (step) => db.sounds.minimal.find((m) => m.base === step.base).items.filter(Boolean);

  return {
    // ---------- To read ----------
    word: { does: 'read', show: (step, ctx) => ({ ask: 'A new word', hero: wordSign(ctx, word(step)) + facts([...factsOf(word(step)), ...partsOf(db, word(step))]), say: word(step).zh }) },
    tip: { does: 'read', show: (step) => { const tip = db.lesson[step.id].grammar[step.n]; return { ask: mixed(tip.title), hero: sign(paper(db, tip.tokens), textLine('meaning', prose(tip.en))) + `<div class="tip"><p>${mixed(tip.text)}</p></div>`, say: tip.zh }; } },

    // ---------- Words ----------
    zh2en: { does: 'choose', show: (step, ctx) => ({ ask: 'What does this mean?', hero: wordSign(ctx, word(step), { asked: shows(ctx, word(step)) ? ['en'] : ['py', 'en'] }), options: inEnglish(step), right: step.id, say: word(step).zh }) },
    en2zh: { does: 'choose', show: (step, ctx) => ({ ask: 'How do you write this?', hero: wordSign(ctx, word(step), { asked: ['zi', 'py'] }), options: inChinese(step, ctx), right: step.id, big: true, say: word(step).zh, sayLater: true }) },
    listen: { does: 'choose', show: (step, ctx) => ({ ask: 'What did you hear?', hero: wordSign(ctx, word(step), { asked: ['zi', 'py', 'en'], top: hear(word(step).zh) }), options: inChinese(step, ctx, true), right: step.id, big: true, say: word(step).zh, aloud: true }) },
    pinyin: { does: 'choose', show: (step, ctx) => ({ ask: 'How is this read?', hero: wordSign(ctx, word(step), { asked: ['py'] }), options: step.options.map((p) => ({ id: p, html: py(p) })), right: word(step).py, say: word(step).zh, sayLater: true, ...saidLater(word(step)) }) },
    type: {
      does: 'type', check: (step, text) => { const is = checkTyped(text, word(step).py); return is === 'tones' ? { ok: false, note: 'The letters are right. Look at the tones.' } : { ok: is === 'ok' }; },
      show: (step, ctx) => ({ ask: 'Write the pinyin', hero: wordSign(ctx, word(step), { asked: ['py'] }), right: marks(word(step).py), hint: 'Tones as numbers (ni3 hao3) or as marks', say: word(step).zh, sayLater: true, ...saidLater(word(step)) }),
    },
    match: { does: 'match', show: (step) => ({ ask: 'Which belong together?', pairs: step.ids.map((id) => ({ id, key: `w:${id}`, left: zh(db.word[id].zh), right: meaning(brief(db.word[id].en)), say: db.word[id].zh })) }) },
    card: { does: 'flip', show: (step, ctx) => ({ ask: 'Do you know this one?', hero: wordSign(ctx, word(step), { asked: ['py', 'en'] }), say: word(step).zh }) },

    // ---------- Sentences ----------
    sent: { does: 'choose', show: (step, ctx) => {
      const s = db.sentence[step.id];
      return { ask: 'What does this say?', hero: sign(paper(db, s.tokens, { hides: (w) => !shows(ctx, w), taps: true }), textLine('meaning', prose(s.en), true)), options: step.options.map((id) => ({ id, html: prose(db.sentence[id].en) })), right: step.id, note: 'Tap a word to see what it means.', gloss: glossOf(db, s.tokens), say: s.zh };
    } },
    build: {
      does: 'build', check: (step, given) => ({ ok: isBuilt(db, db.sentence[step.id], given.map((i) => step.tiles[i])) }),
      show: (step, ctx) => {
        const s = db.sentence[step.id], need = s.tokens.filter((t) => db.word[t]), places = (id) => step.tiles.flatMap((t, i) => (t === id ? [String(i)] : []));
        return {
          ask: 'Write this in Chinese', hero: sign(textLine('meaning given', prose(s.en)), paper(db, s.tokens, { asked: true })), say: s.zh, sayLater: true,
          tiles: step.tiles.map((id, i) => ({ id: String(i), html: zh(db.word[id].zh), under: shows(ctx, db.word[id]) ? py(db.word[id].py) : '', hint: meaning(brief(db.word[id].en)), say: db.word[id].zh })),
          right: need.map((id, n) => places(id)[need.slice(0, n).filter((x) => x === id).length]),
        };
      },
    },

    // ---------- Characters ----------
    write: { does: 'draw', show: (step) => ({ ask: `Write ${zh(step.id)}`, hero: charSign(db.char[step.id]), strokes: linesOf(db.strokes[step.id]), shapes: shapesOf(db.strokes[step.id]), say: step.id }) },

    // ---------- Tones ----------
    tone: { does: 'choose', show: (step, ctx) => ({ ask: 'Which tone is this?', hero: wordSign(ctx, word(step), { tones: true }), options: [1, 2, 3, 4].map((n) => ({ id: String(n), html: `${contour(n)}<span class="which">${TONE_WORDS[n]}, ${TONE_NAMES[n]}</span>` })), right: patternOf(word(step).py), say: word(step).zh, sayLater: true }) },
    pair: { does: 'choose', show: (step, ctx) => ({ ask: 'Which tones are these?', hero: wordSign(ctx, word(step), { tones: true }), options: inTones(step), right: patternOf(word(step).py), say: word(step).zh, sayLater: true, ...saidLater(word(step)) }) },
    pairHeard: { does: 'choose', show: (step, ctx) => ({ ask: 'Which tones did you hear?', hero: wordSign(ctx, word(step), { asked: ['zi', 'py', 'en'], top: hear(word(step).zh) }), options: inTones(step), right: patternOf(word(step).py), say: word(step).zh, aloud: true }) },
    heard: { does: 'choose', show: (step) => {
      const items = minimal(step), x = items.find((o) => patternOf(o.py) === step.tone);
      return { ask: 'Which one did you hear?', hero: sign(hear(x.zh), squares(x, { asked: ['zi', 'py'] }), textLine('meaning', prose(x.en), true)), options: items.map((o) => ({ id: patternOf(o.py), html: `${zh(o.zh)} ${small(py(o.py))}` })), right: step.tone, big: true, say: x.zh, aloud: true };
    } },
  };
};
