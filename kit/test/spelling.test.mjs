// The English of the app, of its papers and of the remarks in its code: written as in America.
import test from 'node:test';
import assert from 'node:assert/strict';
import config from '../../app.config.mjs';
import { writtenText } from '../tools/files.mjs';
import { american, british, withoutIds } from '../tools/spelling.mjs';

test('the rules know British words, and leave American ones alone', () => {
  const pairs = 'colour color, travelling traveling, grey gray, licence license, neighbourhood neighborhood, centre center, organised organized, realisation realization, jewellery jewelry, analyse analyze, favourite favorite, programme program, manoeuvres maneuvers, fulfil fulfill, cancelled canceled, theatre theater, practise practice, defence defense, anaemia anemia'.split(', ').map((p) => p.split(' '));
  assert.deepEqual(pairs.map(([b]) => [b, american(b) ?? b]), pairs);
  const fine = 'four hour your source course court glamour rise wise otherwise advertise surprise promise exercise precise raise noise praise improvisation controlled tallest smaller filler caller install skill bell genre acre tense sense aerial greyhound disk catalog summer number of a the'.split(' ');
  assert.deepEqual(fine.filter(american), []);
});
test('everything is written as in America: the pages, the lessons, the papers and the remarks', () => {
  assert.ok(writtenText(config.root).some(([path]) => path === 'LICENSE'), 'papers without an ending are read too');
  const found = writtenText(config.root).filter(([path]) => !path.includes('spelling')).flatMap(([path, text]) => british(withoutIds(text, config.oldKeys)).map(([b, a]) => `${path}: ${b}, better ${a}`));
  assert.deepEqual(found, []);
});
test('an id that saves hold keeps its spelling, and only there', () => {
  const left = (text) => british(withoutIds(text, ['item:theatre'])).length;
  assert.deepEqual(['"id": "theatre"', "'item:theatre'", '"en": "the theatre"', '"theatres"', 'theatre'].map(left), [0, 0, 1, 1, 1]);
  const app = config.load(), keys = config.oldKeys ?? [];
  assert.deepEqual(keys.filter((key) => !app.knows(key) || !british(key).length), [], 'an id is on the list for nothing');
});
