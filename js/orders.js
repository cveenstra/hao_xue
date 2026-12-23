// Which word orders count as right when a sentence is built. A time at the start may stand
// before or after the subject: 今天我不想工作 and 我今天不想工作 are both good Chinese. Pure.
const TIME = new Set(['今天', '明天', '昨天', '现在', '上午', '中午', '下午', '早上', '晚上', '去年', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']);
const SUBJECT = new Set(['我', '你', '您', '他', '她', '它', '我们', '大家']);
const HAN = /\p{Script=Han}/u;

/** `words`: the sentence in words and marks. Gives every answer that is accepted, without marks. */
export const orders = (words) => {
  const only = words.filter((w) => HAN.test(w)), said = only.join('');
  // A second clause starts after a comma. There the order is not touched.
  const clause = words.findIndex((w) => !HAN.test(w)), first = clause < 0 ? only.length : clause;
  const at = SUBJECT.has(only[0]) ? 1 : 0, rest = only.slice(at, first).findIndex((w) => !TIME.has(w));
  const time = only.slice(at, rest < 0 ? first : at + rest), after = only.slice(at + time.length);
  if (!time.length) return [said];
  if (at === 1) return [said, [...time, only[0], ...after].join('')];
  return clause !== 0 && time.length < first && SUBJECT.has(after[0]) ? [said, [after[0], ...time, ...after.slice(1)].join('')] : [said];
};
