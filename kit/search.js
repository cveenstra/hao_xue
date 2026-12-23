// One search over all words: by what they mean, by how they are written and by how they
// are read. The app says how its writing and its readings are folded, so that a word is
// found with or without points, accents or tone marks. Pure.

const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Everything a word can be found by, folded once. */
export const indexOf = (words, fold) => words.map((word) => ({
  word,
  script: word.script.map(fold.script), reading: word.reading.map(fold.reading), meaning: word.meaning.map(plain),
}));

const rank = (entry, asked) => {
  const has = (list, q, test) => q !== '' && list.some((x) => test(x, q));
  const same = (x, q) => x === q, starts = (x, q) => x.startsWith(q), within = (x, q) => x.includes(q);
  const oneWord = (x, q) => x.split(' ').includes(q), wordStarts = (x, q) => x.split(' ').some((w) => w.startsWith(q));
  const tests = [
    has(entry.script, asked.script, same) || has(entry.reading, asked.reading, same) || has(entry.meaning, asked.meaning, same),
    has(entry.meaning, asked.meaning, oneWord),
    has(entry.script, asked.script, starts) || has(entry.reading, asked.reading, starts) || has(entry.meaning, asked.meaning, starts),
    has(entry.meaning, asked.meaning, wordStarts),
    has(entry.script, asked.script, within) || has(entry.meaning, asked.meaning, within) || (asked.reading.length > 2 && has(entry.reading, asked.reading, within)),
  ];
  return tests.indexOf(true);
};

/** The words that fit what was typed: whole matches first, and in the order of the course among equals. */
export const search = (index, typed, fold) => {
  const asked = { script: fold.script(typed.trim()), reading: fold.reading(typed.trim()), meaning: plain(typed) };
  return index.map((entry, i) => [rank(entry, asked), i, entry.word]).filter(([r]) => r >= 0).toSorted((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , word]) => word);
};
