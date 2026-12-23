// Which orders count as right when a sentence is built from tiles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orders } from '../js/orders.js';

const cases = [
  ['time after the subject', ['我', '今天', '不', '想', '工作', '。'], ['我今天不想工作', '今天我不想工作']],
  ['time before the subject', ['昨天', '我', '吃', '了', '米饭', '。'], ['昨天我吃了米饭', '我昨天吃了米饭']],
  ['two time words stay together', ['你', '明天', '上午', '吃', '什么', '？'], ['你明天上午吃什么', '明天上午你吃什么']],
  ['no time word', ['我', '喜欢', '茶', '。'], ['我喜欢茶']],
  ['the time word is the subject', ['今天', '是', '星期二', '。'], ['今天是星期二']],
  ['the time word belongs to a noun', ['明天', '天气', '会', '好', '吗', '？'], ['明天天气会好吗']],
  ['a time word later in the sentence stays there', ['他', '想', '明天', '去', '看', '你', '。'], ['他想明天去看你']],
  ['a comma ends the opening', ['晚上', '好', '，', '你', '好', '吗', '？'], ['晚上好你好吗']],
  ['only time and subject', ['我', '今天', '。'], ['我今天', '今天我']],
];
for (const [name, words, want] of cases) test(name, () => assert.deepEqual(orders(words), want));

test('the sentence as written always counts, and every answer uses the same words', () => {
  for (const [, words] of cases) {
    const found = orders(words);
    assert.equal(found[0], words.join('').replace(/[。？！，]/g, ''));
    for (const o of found) assert.deepEqual([...o].sort(), [...found[0]].sort());
  }
});
