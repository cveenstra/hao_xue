// The check of all questions runs, and is content. (test/guards.mjs proves that it can also complain.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const { status, stdout, stderr } = spawnSync(process.execPath, [join(import.meta.dirname, '../scripts/check-questions.mjs')], { encoding: 'utf8', env: { ...process.env, RUNS: '2' } });
test('two runs of every question there is have no fault', () => { assert.doesNotMatch(stderr, /stand in every place|single/); assert.equal(status, 0, stderr); });
test('the length of an answer does not give it away', () => { assert.doesNotMatch(stderr, /the right answer is the single/); assert.match(stdout, /single longest option: zh2en \d+%/); });
test('the right answer stands in every place equally often', () => { assert.doesNotMatch(stderr, /does not stand in every place/); });
