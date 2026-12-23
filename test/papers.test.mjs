// What README.md and SOURCES.md say about the course is true: the numbers, the units and the
// examples are those of the data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { db } from './app.mjs';

const ROOT = join(import.meta.dirname, '..'), read = (name) => readFileSync(join(ROOT, name), 'utf8'), readme = read('README.md'), sources = read('SOURCES.md');
/** The rows of the table under a heading, as lists of cells. */
const table = (text, heading) => { const from = text.slice(text.indexOf(`\n## ${heading}`) + 1), part = from.slice(0, from.indexOf('\n## ') > 0 ? from.indexOf('\n## ') : undefined); return part.split('\n').filter((l) => l.startsWith('|')).slice(2).map((l) => l.split('|').slice(1, -1).map((x) => x.trim())); };

test('the numbers in the README are those of the course', () => {
  assert.ok(readme.includes(`${db.words.length} words, ${db.chars.length} characters and ${db.sentences.length} sentences, in ${db.units.length} units with ${db.lessons.length} short lessons`));
});
test('the numbers in SOURCES.md are those of the course', () => {
  const from = (source) => db.sentences.filter((s) => s.source.startsWith(source)).length, level = (n) => db.words.filter((w) => w.hsk === n).length;
  assert.ok(sources.includes(`${from('tatoeba')} sentences from [Tatoeba]`) && sources.includes(`${from('composed')} more are marked \`composed\``), `${from('tatoeba')} and ${from('composed')}`);
  assert.ok(sources.includes(`All ${level(1)} HSK 1 words and ${level(2)} HSK 2 word entries`), `${level(1)} and ${level(2)}`);
  assert.deepEqual(db.words.filter((w) => !w.hsk).map((w) => w.zh).toSorted(), [...sources.match(/\*\*Added beyond the HSK lists[^:]*:\*\* ([^.]*)\./)[1].split(', ')].toSorted());
});
test('the table of the units and that of the grammar are those of the course', () => {
  assert.deepEqual(table(sources, 'Units'), db.units.map((u, i) => [i + 1, u.title, `HSK ${u.hsk}`, u.lessons.length, u.lessons.flatMap((id) => db.lesson[id].words).length].map(String)));
  assert.deepEqual(table(sources, 'Grammar tips').map(([, title, zh, en]) => [title, zh, en]), db.lessons.flatMap((l) => l.grammar.map((g) => [g.title, g.zh, g.en])));
});
test('every file that the papers name is there', () => {
  const named = [...`${readme}\n${sources}`.matchAll(/(?:src="|`|\]\()((?:[\w-]+\/)*[\w-]+\.(?:md|mjs|js|json|py|txt|css|png|yml|html))(?=["`)])/g)].map(([, p]) => p);
  assert.ok(named.length > 20, named.join());
  assert.deepEqual([...new Set(named)].filter((p) => !existsSync(join(ROOT, p)) && !existsSync(join(ROOT, 'js', p)) && p !== 'dictionary.txt'), []);
});
