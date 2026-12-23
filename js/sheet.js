// The picture of progress: a practice sheet with four squares for every unit. What is still
// to learn is printed in pale red, to be traced; with every word that is learned, strokes
// turn to ink; a finished unit gets the teacher's seal, 好, "good". Pure: gives HTML.
import { act, esc } from '../kit/html.js';
import { shapesOf } from './strokes.js';

/** The words in the squares of each unit. They are words that the unit itself teaches (test/sheet.test.mjs). */
export const PHRASES = Object.freeze({
  u1: ['你好', '再见'], u2: ['老师', '同学'], u3: ['一', '二', '三', '四'], u4: ['爸爸', '妈妈'], u5: ['米饭', '苹果'], u6: ['这', '怎么样'],
  u7: ['明天', '下午'], u8: ['中国', '北京'], u9: ['学习', '汉语'], u10: ['天气', '冷', '热'], u11: ['丈夫', '妻子'], u12: ['非常', '便宜'],
  u13: ['牛奶', '咖啡'], u14: ['早上', '起床'], u15: ['公共汽车'], u16: ['唱歌', '跳舞'], u17: ['准备', '考试'], u18: ['因为', '所以'],
});
export const phraseOf = (unit) => PHRASES[unit].join('');

/** How many strokes of a phrase are in ink: some with the first word that is learned, all with the last one. */
export const inkOf = (share, all) => (share <= 0 ? 0 : share >= 1 ? all : Math.min(all - 1, Math.max(1, Math.round(share * all))));

const EDGE = 'M6 9 30 6 64 7 94 5 96 36 94 67 95 94 66 96 33 94 7 96 4 64 6 34z'; // cut by hand, so not quite straight
/** The seal, in a box of 100 by 100. */
const sealIn = (good) => `<path class="stamp" d="${EDGE}"/><g class="cut" transform="translate(15 15) scale(0.7)">${good.map((d) => `<path d="${d}"/>`).join('')}</g>`;

export const makeSheet = (db) => {
  const shapes = Object.fromEntries([...new Set(`好${Object.values(PHRASES).flat().join('')}`)].map((c) => [c, shapesOf(db.strokes[c])])), good = shapes['好'];
  /** The four characters of a unit, each with the number of strokes before it. */
  const cells = Object.fromEntries(Object.keys(PHRASES).map((id) => { const chars = [...phraseOf(id)]; return [id, { all: chars.reduce((n, c) => n + shapes[c].length, 0), list: chars.map((c, i) => ({ shapes: shapes[c], from: chars.slice(0, i).reduce((n, x) => n + shapes[x].length, 0) })) }]; }));
  const seal = (cls = '') => `<svg class="seal${cls}" viewBox="0 0 100 100" aria-hidden="true">${sealIn(good)}</svg>`;

  /** One unit of the picture: a button with four squares. */
  const strip = (s, next) => {
    const { all, list } = cells[s.id], ink = inkOf(s.share, all);
    const squares = list.map((c) => { const done = Math.max(0, ink - c.from); return `<svg class="square" viewBox="-9 -9 118 118" aria-hidden="true">${done < c.shapes.length ? `<path class="trace" d="${c.shapes.slice(done).join('')}"/>` : ''}${done ? `<path class="ink" d="${c.shapes.slice(0, done).join('')}"/>` : ''}</svg>`; }).join('');
    return `<button type="button" class="strip${s.open ? '' : ' closed'}${next ? ' next' : ''}" ${act('go', `unit/${s.id}`)} aria-label="${esc(s.name)}: ${s.learned} of ${s.total} words"><span class="four">${squares}${s.done ? seal() : ''}</span><span class="name" aria-hidden="true">${esc(s.name)}</span></button>`;
  };
  return Object.freeze({
    picture: (standings) => { const next = standings.find((s) => s.open && !s.done); return `<div class="practice">${standings.map((s) => strip(s, s === next)).join('')}</div>`; },
    /** One unit, large. The strokes that are new since `was` are written in one after the other. */
    art: ({ id, share, done, open }, was = share) => {
      const { all, list } = cells[id], ink = inkOf(share, all), before = Math.min(ink, inkOf(was, all));
      const square = (c, i) => `<g transform="translate(${(i % 2) * 118 + 9} ${Math.floor(i / 2) * 118 + 9})">${c.shapes.map((d, n) => { const at = c.from + n; return `<path class="${at >= ink ? 'trace' : at >= before ? 'ink fresh' : 'ink'}"${at < ink && at >= before ? ` style="--i:${at - before}"` : ''} d="${d}"/>`; }).join('')}</g>`;
      return `<svg class="four-large${open ? '' : ' closed'}" viewBox="-1 -1 238 238" aria-hidden="true"><path class="cross" d="M59 0V236M177 0V236M0 59H236M0 177H236"/><path class="frame" d="M0 0H236V236H0zM118 0V236M0 118H236"/>${list.map(square).join('')}${done ? `<g class="seal${was < share ? ' new' : ''}" style="--i:${ink - before}" transform="translate(172 172) rotate(-5) scale(0.62)">${sealIn(good)}</g>` : ''}</svg>`;
    },
    /** The seal by itself, at the end of a sitting that belongs to no unit. */
    seal: () => seal(' alone'),
    /** One character in its square, written in ink. */
    written: (ch) => `<svg class="four-large" viewBox="-1 -1 120 120" aria-hidden="true"><path class="cross" d="M59 0V118M0 59H118M0 0L118 118M118 0L0 118"/><path class="frame" d="M0 0H118V118H0z"/><g transform="translate(9 9)">${shapesOf(db.strokes[ch]).map((d, n) => `<path class="ink fresh" style="--i:${n}" d="${d}"/>`).join('')}</g></svg>`,
  });
};
