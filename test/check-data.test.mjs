// Each rule of scripts/check-data.mjs must catch its fault: the data is broken in one place and the check must say so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const check = (folder) => spawnSync(process.execPath, [join(root, 'scripts/check-data.mjs'), folder], { encoding: 'utf8' });
const read = (file) => JSON.parse(readFileSync(join(root, 'data', file), 'utf8'));
const at = (list, i, change) => list.map((x, k) => (k === i ? { ...x, ...change(x) } : x));
const broken = {
  'cut-off brackets': ['course.json', (c) => ({ ...c, words: at(c.words, 3, () => ({ en: 'you (courteous' })) }), /broken brackets/],
  'two words with one meaning': ['course.json', (c) => ({ ...c, words: at(c.words, 3, () => ({ en: c.words[4].en })) }), /same English/],
  'two sentences with one meaning': ['course.json', (c) => ({ ...c, sentences: at(c.sentences, 3, () => ({ en: c.sentences[4].en })) }), /same English/],
  'half-width punctuation': ['course.json', (c) => ({ ...c, sentences: at(c.sentences, 0, (s) => ({ zh: s.zh.replace('。', '.'), tokens: s.tokens.map((t) => (t === '。' ? '.' : t)) })) }), /full width/],
  'a sentence before its words': ['course.json', (c) => ({ ...c, lessons: at(c.lessons, 0, () => ({ sentences: [c.lessons.at(-1).sentences[0]] })) }), /comes later/],
  'a joined word nobody uses': ['course.json', (c) => ({ ...c, extras: [...c.extras, { ...c.extras[0], id: 'x999' }] }), /used nowhere/],
  'a joined word with a missing syllable': ['course.json', (c) => ({ ...c, extras: at(c.extras, 0, () => ({ py: 'ri4' })) }), /one syllable per character/],
  'an odd label for a part': ['chars.json', (c) => ({ ...c, chars: at(c.chars, 0, (x) => ({ comps: [{ ...x.comps[0], en: 'kwukyel' }] })) }), /short meaning/],
};

test('the data as it is passes', () => assert.equal(check(join(root, 'data')).status, 0));
for (const [name, [file, change, message]] of Object.entries(broken)) {
  test(`caught: ${name}`, () => {
    const folder = mkdtempSync(join(tmpdir(), 'haoxue-'));
    try {
      cpSync(join(root, 'data'), folder, { recursive: true });
      writeFileSync(join(folder, file), JSON.stringify(change(read(file))));
      const r = check(folder);
      assert.equal(r.status, 1, 'the check must fail');
      assert.match(r.stderr, message);
    } finally { rmSync(folder, { recursive: true }); }
  });
}
