// What is on the screen, as text: every screen of the app this kit is in, and of the toy.
import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../../app.config.mjs';
import { htmlFaults } from '../contract.js';
import { tapsOf } from '../html.js';
import { hear } from '../parts.js';
import { begin, next } from '../state.js';
import { screensOf } from '../tools/screens.mjs';
import { titleOf, view } from '../view.js';
import { changed, TOY } from './toy.mjs';

const FRAMES = [{ shape: 'tall', keys: false }, { shape: 'side', keys: false }, { shape: 'wide', keys: false }].map((f) => ({ ...f, pages: null, cloud: 'off' }));
const CAN = new Set(['go', 'tab', 'back', 'page', 'start', 'leave', 'on', 'set', 'over', 'keep', 'say', 'watch', 'clear', 'save-file', 'open-file', 'pick', 'check', 'tile', 'hints', 'pair', 'turn', 'knew', 'gloss', 'show']);
const APPS = [TOY, config.load()];

test('every screen is whole: tags closed, one main heading, no slips, only buttons that do something', () => {
  for (const app of APPS) for (const { name, state } of screensOf(app)) for (const frame of FRAMES) {
    const html = view(app, state, frame), at = `${app.name}, ${name}, ${frame.shape}`;
    assert.deepEqual(htmlFaults(html, at), [], at);
    assert.equal(html.match(/<h1/g)?.length, 1, `${at}: main headings`);
    assert.deepEqual(tapsOf(html).map(([what]) => what).filter((what) => !CAN.has(what)), [], at);
    assert.ok(titleOf(app, state).endsWith(app.name), at);
  }
});
test('what someone types is shown as text, not as part of the page', () => {
  for (const app of APPS) {
    const s = { ...begin(app, { today: '2026-12-23' }), place: { sheet: 'words', id: '', part: 0 }, typed: '"><img src=x onerror=alert(1)>' }, html = view(app, s, FRAMES[0]);
    assert.ok(!html.includes('<img'), html.slice(0, 400));
    assert.ok(html.includes('&lt;img'));
  }
});
test('the answer is not given away: before it, nothing on the page says which option is right', () => {
  const s = next(TOY, begin(TOY, { today: '2026-12-23' }), { do: 'start', id: 'test/a', seed: 3 }), open = view(TOY, s, FRAMES[0]);
  assert.ok(!/class="option (right|wrong|rest)|settled/.test(open));
  const shown = view(TOY, next(TOY, s, { do: 'show' }), FRAMES[0]);
  assert.equal(shown.match(/class="option right"/g).length, 1);
  assert.match(shown, /settled/);
});
test('with a voice there are buttons to hear it, without one there are none', () => {
  const app = config.load(), screens = screensOf(app);
  const has = (voice) => screens.filter(({ state }) => /data-do="say"/.test(view(app, { ...state, voice }, FRAMES[0]).replace(/<main[\s\S]*<\/main>/, ''))).length;
  assert.ok(has(true) > 40);
  assert.equal(has(false), 0);
});
test('hearing the word would give the answer away, so its button comes after the answer', () => {
  const app = config.load(), kinds = Object.keys(app.kinds), seen = new Set();
  for (const { state } of screensOf(app)) {
    if (!state.sitting || state.sitting.result) continue;
    const step = state.sitting.steps[state.sitting.i], shown = app.kinds[step.kind].show(step, { settings: state.settings, progress: state.progress, today: state.today, voice: true });
    if (!shown.sayLater) continue;
    const html = view(app, { ...state, voice: true }, FRAMES[0]);
    assert.equal(/data-do="say"/.test(html), state.sitting.now.ok !== null, step.kind); seen.add(step.kind);
  }
  assert.ok(seen.size > 3, [...seen].join() + kinds.length);
});
test('a question that is heard has one button for it: the large one in its sign', () => {
  const heard = (hero) => changed({ kinds: { means: { does: 'choose', show: (step) => ({ ask: 'What did you hear?', hero, say: 'uno', aloud: true, options: [{ id: 'one', html: 'one' }, { id: 'two', html: 'two' }], right: step.id }) } } });
  const says = (hero) => { const app = heard(hero), s = next(app, begin(app, { today: '2026-12-23', voice: true }), { do: 'start', id: 'test/a', seed: 3 }); return tapsOf(view(app, s, FRAMES[0])).filter(([what]) => what === 'say'); };
  assert.deepEqual(says(`<p>${hear('uno')}</p><p class="later">uno</p>`), [['say', 'uno']]);
  assert.deepEqual(says('<p class="later">uno</p>'), [['say', 'uno']]);
});
test('at the end of a lesson the new words are counted in the words of the app: painted, woven, written', () => {
  for (const app of APPS) assert.match(view(app, screensOf(app).find((x) => x.name === 'end: first lesson').state, FRAMES[0]), new RegExp(`<p>\\d+\\snew words? ${app.becomes}\\.</p>`));
});
