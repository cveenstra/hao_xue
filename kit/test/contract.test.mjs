// The contract: what `checkApp` accepts, and that it names each thing that can be wrong.
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkApp, htmlFaults, openTag } from '../contract.js';
import { freeze } from '../names.js';
import { changed, TOY } from './toy.mjs';

const choose = (patch) => changed({ kinds: { means: { does: 'choose', show: (s) => ({ ...TOY.kinds.means.show(s), ...patch(TOY.kinds.means.show(s), s) }) } } });
const says = (app, part) => { const found = checkApp(app); assert.ok(found.some((x) => x.includes(part)), `expected "${part}", got: ${found.slice(0, 3).join(' | ') || 'nothing'}`); };

test('the toy app is accepted', () => { assert.deepEqual(checkApp(TOY), []); });

test('an app that is not frozen, or misses a part, is explained', () => {
  says({ ...TOY }, 'app is not frozen');
  says(changed({ name: '' }), 'name is missing');
  says(changed({ becomes: undefined }), 'becomes is missing');
  says(changed({ picture: null }), 'picture has to be a function');
  says(changed({ ground: { day: 'white' } }), 'ground.day');
  says(changed({ kinds: { odd: { does: 'jump', show: () => ({}) } } }), 'kinds.odd.does is "jump"');
  says(changed({ kinds: { type: { does: 'type', show: TOY.kinds.type.show } } }), 'kinds.type.check');
});
test('a question that can not be answered is explained', () => {
  says(choose((s) => ({ right: 'nothing', options: s.options })), 'is not among the options');
  says(choose((s) => ({ options: [s.options[0], ...s.options] })), 'is there twice');
  says(choose((s) => ({ options: s.options.map((o) => ({ ...o, html: 'same' })) })), '"same" is there twice');
  says(choose((s) => ({ options: s.options.filter((o) => o.id === s.right) })), '1 options');
  says(choose(() => ({ hero: '<p>word</p>' })), 'the answer is never painted in');
  says(changed({ kinds: { type: { ...TOY.kinds.type, check: () => ({ ok: true }) } } }), 'an empty answer counts as right');
  says(changed({ kinds: { build: { ...TOY.kinds.build, check: () => ({ ok: false }) } } }), 'its own answer does not count as right');
  says(choose((s) => ({ hero: `${s.hero}<button data-do="gloss" data-id="7">x</button>` })), 'there is no gloss for 7');
  says(changed({ kinds: { line: { does: 'draw', show: (s) => ({ ...TOY.kinds.line.show(s), strokes: [[[50, 10], [50, 190]]] }) } } }), 'in a box of 100 by 100');
});
test('what must not be on a screen is found', () => {
  says(choose(() => ({ ask: `What does ${undefined} mean?` })), 'shows "undefined"');
  says(choose(() => ({ ask: 'Well done \u{1f389}' })), 'an emoji');
  says(changed({ sheets: { about: { ids: [''], show: () => ({ title: 'About', parts: ['<p>open <b>tag</p>'] }) } } }), 'a tag that does not match');
  assert.deepEqual(htmlFaults('<p>All is <b>well</b>.<br></p>', 'x'), []);
  assert.deepEqual(htmlFaults('<button aria-label="null of 5">x</button>', 'x'), ['x shows "null": null of 5 x']);
  assert.equal(openTag('<svg><path d="M0 0"/></svg>'), null);
  assert.equal(openTag('<p>a</b>'), '</b>');
});
test('a button or a link that leads nowhere is found', () => {
  const about = (part) => changed({ sheets: { about: { ids: [''], show: () => ({ title: 'About', parts: [part] }) } } });
  says(about('<button data-do="go" data-id="word/gone">x</button>'), 'leads to word/gone');
  says(about('<button data-do="start" data-id="lesson/z9">x</button>'), 'starts lesson/z9');
  says(about('<button data-do="dance">x</button>'), 'does "dance"');
  says(changed({ tabs: [{ id: 'signs', name: 'Signs', icon: 'letters', sheet: 'nowhere' }] }), 'leads to a sheet that is not there');
  says(changed({ tabs: [{ id: 'signs', name: 'Signs', icon: 'unicorn', sheet: 'signs' }] }), 'an icon that the kit does not have');
  says(changed({ tabs: [{ id: 'signs', name: 'All of its signs', icon: 'letters', sheet: 'signs' }] }), 'is too long for a small phone; 9 letters at most');
  says(changed({ tabs: ['a', 'b'].map((id) => ({ id, name: 'Letters', icon: 'letters', sheet: 'signs' })) }), 'with two tabs, 6 letters at most');
});
test('a sitting that changes by itself is found', () => {
  let n = 0;
  says(changed({ sittings: { cards: { ids: TOY.sittings.cards.ids, make: (...a) => ({ ...TOY.sittings.cards.make(...a), name: `Cards ${(n += 1)}` }) } } }), 'the same seed gives two different sittings');
  says(changed({ sittings: { test: { ids: ['a', 'b'], make: (...a) => ({ ...TOY.sittings.test.make(...a), need: 40 }) } } }), 'asks for 40 right answers');
});
test('a word that the look-up can not find is named', () => {
  says(changed({ words: { fold: { script: () => '', reading: (t) => t } } }), 'does not find one by its script');
  says(changed({ words: { list: [...TOY.words.list, { id: 'gone', key: 'item:gone', script: ['X'], reading: ['x'], meaning: ['gone'] }] } }), 'every word in the look-up needs a card');
});
test('a save that loses something is found', () => {
  says(changed({ saved: { pack: ({ progress }) => ({ xp: progress.xp }) } }), 'does not come back the same');
  says(changed({ saved: { pack: ({ progress: { later, ...rest } }) => rest } }), 'a field that the app does not know is lost');
});
test('a picture that does not move is found', () => {
  says(changed({ picture: () => TOY.picture(null, TOY.units.map((u) => ({ ...u, learned: 0, total: 6 }))) }), 'the picture stays the same');
  says(changed({ picture: () => '<p>nothing to tap</p>' }), 'no way to unit a');
});
test('freezing goes all the way down', () => { const x = freeze({ a: [{ b: 1 }] }); assert.throws(() => { x.a[0].b = 2; }, TypeError); });
