// The look of the app this kit is in: contrast by day and by night, no small text, no
// capitals, nothing that scrolls. Read from its styles; the walker looks at the real screens.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import config from '../../app.config.mjs';
import { contrast, contrastFaults, nameFaults, textFaults, tokensOf } from '../tools/css.mjs';

const css = config.styles.map((f) => readFileSync(join(config.root, f), 'utf8')).join('\n');

test('text can be read by day and by night: 4.5 to 1', () => { for (const look of ['light', 'dark']) assert.deepEqual(contrastFaults(css, look, config.contrast), []); });
test('no text under 13 px, no capitals, no spaced letters, nothing that scrolls', () => { assert.deepEqual(textFaults(css), []); });
test('no page has the name of a piece: it would get its looks', () => { assert.deepEqual(nameFaults(css, Object.keys(config.load().sheets)), []); });
test('the color behind the page is the one that the phone is told', () => {
  const app = config.load();
  assert.deepEqual([tokensOf(css, 'light').paper, tokensOf(css, 'dark').paper], [app.ground.day, app.ground.night]);
});
test('the checks themselves see what is wrong', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  const poor = ':root { --ink: #888888; --paper: #ffffff; } :root[data-look=dark] { --ink: #ffffff; }';
  assert.match(contrastFaults(poor, 'light')[0], /^light: --ink on --paper is 3\.5\d to 1, and needs 4\.5$/);
  assert.equal(tokensOf(poor, 'dark').ink, '#ffffff');
  assert.equal(tokensOf('a{} :root { --a: var(--b); --b: #123456; }', 'light').a, '#123456');
  for (const [bad, found] of [['p { font-size: 12px; }', 'text of 12 px'], ['p { font: 500 0.75rem/1 serif; }', 'text of 12 px'], ['p { font-size: clamp(0.8rem, 3vw, 2rem); }', 'text of 12.8 px'], ['h2 { text-transform: uppercase; }', 'capitals'], ['h2 { letter-spacing: 0.1em; }', 'spaced'], ['p { overflow: auto; }', 'scroll']]) assert.match(textFaults(bad)[0] ?? '', new RegExp(found), bad);
  assert.deepEqual(nameFaults('.sign > p { color: red } .page.set, .page:is(.letters, .rules), .wide .word::after, .sign .about { margin: 0 }', ['sign', 'set', 'word', 'about', 'letters', 'rules']).map((x) => x.slice(0, 26)), ['the page of the sheet "sig', 'the page of the sheet "wor']);
  assert.deepEqual(textFaults('p { font-size: clamp(0.8125rem, 1vw, 2rem); letter-spacing: 0; text-transform: none; }'), []);
});
