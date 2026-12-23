// Loads the course data and builds lookups.
export const D = { units: [], lessons: [], words: [], extras: [], sentences: [], chars: [], pinyin: null, byId: {}, lessonIndex: {}, charMap: {}, strokes: {} };

export async function loadData() {
  const [course, chars, pinyin] = await Promise.all(['data/course.json', 'data/chars.json', 'data/pinyin.json'].map((u) => fetch(u).then((r) => r.json())));
  Object.assign(D, course, { chars: chars.chars, pinyin });
  // extras: everyday words made of course words (日本, 这里). Not taught on their own, explained when tapped.
  for (const w of [...D.words, ...D.extras]) D.byId[w.id] = w;
  for (const s of D.sentences) D.byId[s.id] = s;
  D.lessons.forEach((l, i) => { D.lessonIndex[l.id] = i; });
  for (const c of D.chars) D.charMap[c.ch] = c;
  D.wordLesson = {};
  D.lessons.forEach((l, i) => l.words.forEach((w) => { D.wordLesson[w] = i; }));
}

const packs = {};
export async function strokeData(ch) {
  if (D.strokes[ch]) return D.strokes[ch];
  const c = D.charMap[ch];
  const lvl = c && D.units[D.lessons[c.first].unit].hsk === 2 ? 2 : 1;
  packs[lvl] ||= fetch(`data/strokes-${lvl}.json`).then((r) => r.json()).then((p) => Object.assign(D.strokes, p));
  await packs[lvl];
  return D.strokes[ch] || null;
}
