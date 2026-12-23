// The smallest app that the kit accepts: twelve made-up words in two units. The kit's own
// tests use it, and it shows what a new app has to bring (see kit/contract.js).
import { freeze } from '../names.js';
import { seedOf, shuffled, some } from '../dice.js';
import { act, esc } from '../html.js';

const WORDS = [['one', 'UNO'], ['two', 'DUE'], ['three', 'TRE'], ['four', 'QUATTRO'], ['five', 'CINQUE'], ['six', 'SEI'], ['red', 'ROSSO'], ['blue', 'BLU'], ['green', 'VERDE'], ['black', 'NERO'], ['white', 'BIANCO'], ['gray', 'GRIGIO']].map(([en, it]) => ({ id: en, en, it, read: it.toLowerCase() }));
const word = Object.fromEntries(WORDS.map((w) => [w.id, w])), ids = WORDS.map((w) => w.id);
const lesson = (id, from) => ({ id, name: `Words ${from + 1} to ${from + 3}`, keys: ids.slice(from, from + 3).map((x) => `item:${x}`) });
const UNITS = [{ id: 'a', name: 'Numbers', line: 'One to six', script: 'UNO', lessons: [lesson('a1', 0), lesson('a2', 3)] }, { id: 'b', name: 'Colors', line: 'Six colors', script: 'BLU', lessons: [lesson('b1', 6), lesson('b2', 9)] }];
const sign = (w, later) => `<p class="script${later === 'script' ? ' later' : ''}">${w.it}</p><p class="reading">${w.read}</p><p class="meaning${later === 'meaning' ? ' later' : ''}">${w.en}</p>`;
const pick = (kind) => (id, seed) => ({ kind, key: `item:${id}`, id, options: shuffled(seedOf(seed, 'mix'), [id, ...some(seedOf(seed, 'others'), ids.filter((x) => x !== id), 3)]) });
const [means, says] = ['means', 'says'].map(pick);
const wordsOf = (unit) => unit.lessons.flatMap((l) => l.keys.map((k) => k.slice(5)));
const unitWith = (id) => UNITS.find((u) => u.lessons.some((l) => l.id === id));

export const TOY = freeze({
  id: 'toy', name: 'Toy', purpose: 'Twelve words.', writing: { lang: 'it', dir: 'ltr', voice: ['it'], rate: 1, aloud: false }, ground: { day: '#ffffff', night: '#000000' }, praise: ['Right!'], becomes: 'drawn',
  saved: { key: 'toy.v1', settingsKey: 'toy.settings', unpack: (kept) => ({ progress: kept, settings: {} }), pack: ({ progress }) => progress },
  settings: [{ id: 'big', name: 'Large words', start: false, choices: [[true, 'On'], [false, 'Off']] }],
  tabs: [{ id: 'signs', name: 'Signs', icon: 'letters', sheet: 'signs' }], more: [{ sheet: 'about', name: 'About', icon: 'about' }], units: UNITS,
  words: { list: WORDS.map((w) => ({ id: w.id, key: `item:${w.id}`, script: [w.it], reading: [w.read], meaning: [w.en] })), fold: { script: (t) => t.toUpperCase(), reading: (t) => t.toLowerCase() }, row: (_, id) => ({ script: word[id].it, reading: word[id].read, meaning: word[id].en }) },
  knows: (key) => key.slice(5) in word, label: (_, key) => word[key.slice(5)].it,
  kinds: {
    word: { does: 'read', show: (s) => ({ ask: 'A new word', hero: sign(word[s.id]), say: word[s.id].it }) },
    means: { does: 'choose', show: (s) => ({ ask: 'What does this mean?', hero: sign(word[s.id], 'meaning'), options: s.options.map((id) => ({ id, html: word[id].en })), right: s.id }) },
    says: { does: 'choose', show: (s) => ({ ask: 'How do you write this?', hero: sign(word[s.id], 'script'), options: s.options.map((id) => ({ id, html: word[id].it })), right: s.id }) },
    type: { does: 'type', check: (s, text) => ({ ok: text.trim().toLowerCase() === word[s.id].read }), show: (s) => ({ ask: 'Write it', hero: sign(word[s.id], 'script'), right: word[s.id].read, hint: 'small letters' }) },
    build: { does: 'build', check: (s, given) => ({ ok: given.map((i) => s.tiles[i]).join() === s.ids.join() }), show: (s) => ({ ask: 'Put them in order', hero: `<p>${s.ids.join(', ')}</p><p class="later">${s.ids.map((id) => word[id].it).join(' ')}</p>`, tiles: s.tiles.map((id, i) => ({ id: String(i), html: word[id].it, under: word[id].read, hint: id })), right: s.ids.map((id) => String(s.tiles.indexOf(id))) }) },
    match: { does: 'match', show: (s) => ({ ask: 'Which belong together?', pairs: s.ids.map((id) => ({ id, key: `item:${id}`, left: word[id].it, right: word[id].en })) }) },
    card: { does: 'flip', show: (s) => ({ ask: 'Do you know it?', hero: sign(word[s.id], 'meaning') }) },
    line: { does: 'draw', show: () => ({ ask: 'Draw a line', hero: '<p>I</p>', strokes: [[[50, 10], [50, 90]], [[20, 50], [80, 50]]], base: 90 }) },
  },
  sittings: {
    lesson: { ids: UNITS.flatMap((u) => u.lessons.map((l) => l.id)), make: (_, id, seed) => { const l = unitWith(id).lessons.find((x) => x.id === id), of = l.keys.map((k) => k.slice(5)); return { name: l.name, steps: [...of.flatMap((x) => [{ kind: 'word', key: null, id: x }, means(x, seedOf(seed, x))]), ...of.map((x) => says(x, seedOf(seed, x, 2))), { kind: 'match', key: null, ids: of }], marks: [id], base: 10, again: true, up: { sheet: 'unit', id: unitWith(id).id } }; } },
    test: { ids: UNITS.map((u) => u.id), make: (_, id, seed) => { const u = UNITS.find((x) => x.id === id); return { name: u.name, steps: shuffled(seed, wordsOf(u)).map((x) => means(x, seedOf(seed, x))), marks: u.lessons.map((l) => l.id), base: 5, again: false, need: 5, up: { sheet: 'unit', id } }; } },
    practice: { ids: UNITS.map((u) => u.id), make: (_, id, seed) => { const list = wordsOf(UNITS.find((x) => x.id === id)); return { name: 'Practice', steps: [...list.map((x) => says(x, seedOf(seed, x))), { kind: 'type', key: `item:${list[0]}`, id: list[0] }, { kind: 'build', key: `item:${list[1]}`, ids: list.slice(0, 3), tiles: shuffled(seed, list.slice(0, 5)) }, { kind: 'line', key: `item:${list[2]}` }], marks: [`P:${id}`], base: 10, again: true, up: { sheet: 'unit', id } }; } },
    review: { ids: [], make: (_, keys, seed) => ({ name: 'Review', steps: keys.filter((k) => k.slice(5) in word).map((k) => means(k.slice(5), seedOf(seed, k))), marks: [], base: 5, again: true, up: { sheet: 'today' } }) },
    cards: { ids: UNITS.map((u) => `unit:${u.id}`), make: (_, deck, seed) => ({ name: 'Cards', steps: shuffled(seed, wordsOf(UNITS.find((u) => u.id === deck.slice(5)))).map((id) => ({ kind: 'card', key: `item:${id}`, id })), marks: [], base: 0, again: true, up: { sheet: 'unit', id: deck.slice(5) } }) },
  },
  sheets: {
    word: { ids, show: (_, id) => ({ title: word[id].en, up: { sheet: 'words' }, parts: [sign(word[id])] }) },
    signs: { ids: [''], show: () => ({ title: 'Signs', parts: WORDS.map((w) => `<button type="button" class="cell" ${act('go', `word/${w.id}`)}>${w.it}</button>`) }) },
    about: { ids: [''], show: () => ({ title: 'About', up: { sheet: 'more' }, parts: ['<p>A toy.</p>'] }) },
  },
  picture: (_, standings) => `<div class="panel">${standings.map((s) => `<button type="button" ${act('go', `unit/${s.id}`)} aria-label="${esc(s.name)}">${'#'.repeat(s.learned)}${'.'.repeat(s.total - s.learned)}</button>`).join('')}</div>`,
  art: (_, s) => `<span>${s.learned} of ${s.total}</span>`, cheer: () => '<p>Bravo!</p>',
  links: (path) => (path === 'signs' ? { do: 'go', id: 'signs' } : null),
});
/** The toy with something changed: `changed({ kinds: { means: {...} } })`. */
export const changed = (patch, on = TOY) => freeze(Object.fromEntries([...new Set([...Object.keys(on), ...Object.keys(patch)])].map((k) => [k, k in patch ? (patch[k] && patch[k].constructor === Object && on[k]?.constructor === Object ? { ...on[k], ...patch[k] } : patch[k]) : on[k]])));
