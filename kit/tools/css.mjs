// Reads the styles of an app as plain text, and says where they break the rules of the look:
// contrast, the size of text, no capitals and no spaced letters. Pure: text goes in.

/** The tokens (--name: value) that hold in one look, with the ones they point to filled in. */
export const tokensOf = (css, look) => {
  const blocks = [...css.matchAll(/(:root(?:\[data-look=(\w+)\])?)\s*\{([^}]*)\}/g)].filter(([, , of]) => !of || of === look);
  const raw = Object.fromEntries(blocks.toSorted(([, , a], [, , b]) => Number(Boolean(a)) - Number(Boolean(b))).flatMap(([, , , body]) => [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()])));
  const filled = (value, left = 5) => (left ? value.replace(/var\(--([\w-]+)\)/g, (all, name) => (raw[name] ? filled(raw[name], left - 1) : all)) : value);
  return Object.fromEntries(Object.entries(raw).map(([name, value]) => [name, filled(value)]));
};
const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].toSorted((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

/** [what is written, on what]: 4.5 to 1. */
export const TEXT_ON = [['ink', 'paper'], ['ink', 'surface'], ['ink', 'good-ground'], ['ink', 'bad-ground'], ['soft', 'paper'], ['soft', 'surface'], ['paint', 'paper'], ['paint', 'surface'], ['on-paint', 'paint'], ['good', 'paper'], ['good', 'surface'], ['good', 'good-ground'], ['bad', 'paper'], ['bad', 'surface'], ['paper', 'good'], ['paper', 'bad'], ['ink', 'sign'], ['writing', 'sign'], ['reading', 'sign'], ['reading', 'paper'], ['reading', 'surface']];
/** [a line that shows where to tap, on what]: 3 to 1. */
export const LINES_ON = [['edge', 'paper'], ['edge', 'surface'], ['paint', 'paper'], ['good', 'good-ground'], ['bad', 'bad-ground']];
/** What is hard to see, in one look. `more` are the app's own pairs of text. */
export const contrastFaults = (css, look, more = []) => {
  const t = tokensOf(css, look), fault = (least) => ([a, b]) => { const [x, y] = [t[a], t[b]]; if (!/^#[0-9a-f]{6}$/i.test(x ?? '') || !/^#[0-9a-f]{6}$/i.test(y ?? '')) return [`${look}: --${a} or --${b} is not a plain color`]; const c = contrast(x, y); return c >= least ? [] : [`${look}: --${a} on --${b} is ${c.toFixed(2)} to 1, and needs ${least}`]; };
  return [...[...TEXT_ON, ...more].flatMap(fault(4.5)), ...LINES_ON.flatMap(fault(3))];
};
const px = (n, unit) => Number(n) * (unit === 'px' ? 1 : 16);
const rulesOf = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)].map(([, who, body]) => [who.trim(), body]);
/** The page of a sheet has the sheet's name as a class. `names` are sheets: which of them are also the name of a piece, such as "sign", and so would get its looks. What stands inside another piece, as in ".sign .reading", never is a page. */
export const nameFaults = (css, names) => {
  const isFrame = (x) => /^(?::root|\.(?:tall|side|wide|keys|tight|probe)\b)/.test(x);
  const outer = new Set(rulesOf(css).flatMap(([who]) => who.replace(/\([^()]*\)/g, '').split(',')).map((x) => (x.trim().split(/[\s>+~]+/).find((y) => !isFrame(y)) ?? '').replace(/:.*$/, '')));
  return names.filter((name) => outer.has(`.${name}`)).map((name) => `the page of the sheet "${name}" looks like the piece .${name}: give the sheet another name`);
};
/** Text that is too small, set in capitals, or with spaced letters. */
export const textFaults = (css) => {
  const rules = rulesOf(css);
  return rules.flatMap(([who, body]) => [
    ...[...body.matchAll(/(?:^|;)\s*font(?:-size)?:\s*([^;]+)/g)].flatMap(([, value]) => { const sizes = [...value.matchAll(/(?<![\w.])([\d.]+)(px|rem)/g)].map(([, n, unit]) => px(n, unit)), least = /^(?:min|calc)\(/.test(value) ? Infinity : sizes[0] ?? Infinity; return least < 13 ? [`${who}: text of ${least} px`] : []; }),
    ...(/text-transform:(?!\s*none)/.test(body) ? [`${who}: letters are changed to capitals`] : []),
    ...(/letter-spacing:(?!\s*(?:inherit|normal|0(?![.\d])))/.test(body) ? [`${who}: letters are spaced out`] : []),
    ...(/overflow(?:-[xy])?:\s*(auto|scroll)/.test(body) ? [`${who}: something can scroll`] : []),
  ]);
};
