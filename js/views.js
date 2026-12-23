// The five tabs: Learn (the path), Characters, Tones, Review, More.
import { D, strokeData } from './data.js';
import { getState, save, strength, dueItems, liveStreak, todayXp, DAILY_GOAL, resetAll } from './store.js';
import { hasVoice, say } from './speech.js';
import { colored, spoken, CONTOURS, TONE_NAMES } from './pinyin.js';
import { h, esc } from './util.js';
import { play, hanzi, speakBtn, contour, sentenceLine } from './exercises.js';
import { lessonSteps, reviewSteps, flashSteps, toneSteps, traceSteps } from './session.js';
import { cloudStatus } from './cloud.js';

export function openSession(app, steps, opts) {
  if (!steps.length) return;
  app.enterPlay();
  play(app.playRoot, steps, { ...opts, onExit: () => { app.exitPlay(); } });
}

// ---------------- Learn
export function learnView(app) {
  const st = getState();
  const root = h('div', { class: 'view learn' });
  const nextIdx = D.lessons.findIndex((l) => !st.lessons[l.id]?.done);
  const due = dueItems('items').length;
  root.append(h('section', { class: 'today' },
    h('div', { class: 'goal' },
      ring(Math.min(1, todayXp() / DAILY_GOAL)),
      h('div', {}, h('div', { class: 'eyebrow' }, 'Today'), h('strong', {}, `${todayXp()} / ${DAILY_GOAL} XP`), h('div', { class: 'muted sm' }, liveStreak() ? `${liveStreak()}-day streak` : 'Start a streak today'))),
    nextIdx >= 0 ? h('button', { class: 'btn', type: 'button', onclick: () => startLesson(app, nextIdx) }, nextIdx === 0 ? 'Start your first lesson' : 'Continue') : null,
    due ? h('button', { class: 'btn ghost', type: 'button', onclick: () => openSession(app, reviewSteps(), { kind: 'review' }) }, `Review ${due} due`) : null));

  D.units.forEach((u, ui) => {
    const lids = u.lessons.map((id) => D.lessons[D.lessonIndex[id]]);
    const doneCount = lids.filter((l) => st.lessons[l.id]?.done).length;
    const sec = h('section', { class: 'unit', id: `unit-${ui + 1}` },
      h('header', {},
        h('div', {}, h('div', { class: 'eyebrow' }, `Unit ${ui + 1} · HSK ${u.hsk}`), h('h2', {}, u.title)),
        h('div', { class: 'unitmeta' }, h('span', { class: 'muted sm' }, `${doneCount}/${lids.length}`),
          h('button', { class: 'linkbtn', type: 'button', onclick: () => openSession(app, flashSteps(ui), { kind: 'flash' }) }, 'Flashcards'))));
    const path = h('ol', { class: 'path' });
    lids.forEach((l, k) => {
      const li = D.lessonIndex[l.id];
      const isDone = st.lessons[l.id]?.done;
      const isNext = li === nextIdx;
      const locked = !isDone && !isNext && li > nextIdx && nextIdx >= 0;
      const words = l.words.map((id) => D.byId[id]);
      const node = h('li', { class: 'node' + (isDone ? ' done' : '') + (isNext ? ' next' : '') + (locked ? ' locked' : ''), style: `--x:${[0, 1, 2, 1][k % 4]}` },
        h('button', { type: 'button', class: 'stone', 'aria-label': `${l.title}${isDone ? ', done' : locked ? ', locked' : ''}`, onclick: () => startLesson(app, li) },
          isDone ? h('span', { class: 'seal', 'aria-hidden': 'true' }, '好') : h('span', { class: 'hz', lang: 'zh-Hans' }, words[0].zh.slice(0, 2))),
        h('div', { class: 'nodelabel' }, h('span', { lang: 'zh-Hans' }, words.map((w) => w.zh).join(' ')), h('span', { class: 'muted sm' }, words.map((w) => w.en.split(';')[0]).join(', '))));
      path.append(node);
    });
    sec.append(path);
    root.append(sec);
  });
  return root;
}
function startLesson(app, li) {
  openSession(app, lessonSteps(li), { kind: 'lesson', lessonId: D.lessons[li].id });
}
function ring(p) {
  const r = 18, c = 2 * Math.PI * r;
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 44 44'); el.setAttribute('width', '44'); el.setAttribute('height', '44'); el.setAttribute('class', 'ring'); el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<circle cx="22" cy="22" r="${r}" class="bg"/><circle cx="22" cy="22" r="${r}" class="fg" stroke-dasharray="${(p * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 22 22)"/>`;
  return el;
}

// ---------------- Characters
export function charsView(app) {
  const st = getState();
  const root = h('div', { class: 'view chars' });
  const learnedChars = new Set(Object.keys(st.items).flatMap((id) => [...(D.byId[id]?.zh || '')]));
  const weakest = D.chars.filter((c) => learnedChars.has(c.ch)).sort((a, b) => strength(st.chars[a.ch]) - strength(st.chars[b.ch])).slice(0, 6).map((c) => c.ch);
  root.append(h('section', { class: 'intro-block' },
    h('h1', {}, 'Characters'),
    h('p', { class: 'muted' }, 'Every character in the course, with stroke order you can trace. Strength grows each time you trace one cleanly.'),
    h('button', { class: 'btn', type: 'button', disabled: weakest.length ? null : true, onclick: () => openSession(app, traceSteps(weakest), { kind: 'trace' }) },
      weakest.length ? `Trace your ${weakest.length} weakest` : 'Finish a lesson to start tracing')));
  for (const lvl of [1, 2]) {
    const list = D.chars.filter((c) => D.units[D.lessons[c.first].unit].hsk === lvl);
    const grid = h('div', { class: 'chargrid' });
    list.forEach((c) => {
      const s = strength(st.chars[c.ch]);
      grid.append(h('button', { type: 'button', class: 'charcell' + (learnedChars.has(c.ch) ? ' seen' : ''), lang: 'zh-Hans', 'aria-label': `${c.ch} ${c.en}`, onclick: () => charDetail(app, c) },
        h('span', { class: 'hz' }, c.ch), h('span', { class: 'meter', style: `--s:${s}` })));
    });
    root.append(h('section', {}, h('h2', {}, `HSK ${lvl}`, h('span', { class: 'muted sm' }, ` · ${list.length} characters`)), grid));
  }
  return root;
}
export async function charDetail(app, c) {
  const st = getState();
  const rec = st.chars[c.ch];
  const words = c.words.map((id) => D.byId[id]).filter(Boolean);
  const box = h('div', { class: 'animbox' });
  const sheet = h('div', { class: 'sheet wide', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Character ${c.ch}` },
    h('div', { class: 'sheethead' }, h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Close', onclick: () => sheet.remove() }, '✕')),
    h('div', { class: 'chartop' }, box,
      h('div', {},
        h('div', { class: 'py lg', html: c.py.map((p) => colored(p)).join(' / ') }),
        h('p', {}, c.en),
        h('p', { class: 'muted sm' }, `In the dictionary: ${c.def}`),
        h('p', { class: 'muted sm' }, rec ? `Strength ${Math.round(strength(rec) * 100)}% · traced ${rec.traced || 0}×${rec.acc != null ? ` · accuracy ${Math.round(rec.acc * 100)}%` : ''}` : 'Not traced yet'),
        hasVoice() ? speakBtn(c.ch) : null)),
    h('h3', {}, 'Radical'),
    h('p', {}, h('span', { class: 'hz', lang: 'zh-Hans' }, c.radical || '—'), ' ', h('span', { class: 'muted' }, c.radical_en)),
    c.comps.length ? h('h3', {}, 'Built from') : null,
    c.comps.length ? h('div', { class: 'chips' }, ...c.comps.map((x) => h('span', { class: 'chip' }, h('span', { class: 'hz', lang: 'zh-Hans' }, x.c), ' ', h('span', { class: 'muted' }, x.en)))) : null,
    h('h3', {}, 'In your words'),
    h('ul', { class: 'wordlist' }, ...words.map((w) => h('li', {}, h('span', { class: 'hz', lang: 'zh-Hans' }, w.zh), ' ', h('span', { html: colored(w.py) }), ' ', h('span', { class: 'muted' }, w.en)))),
    h('div', { class: 'row' },
      h('button', { class: 'btn ghost', type: 'button', onclick: () => animate() }, 'Animate'),
      h('button', { class: 'btn', type: 'button', onclick: () => { sheet.remove(); openSession(app, traceSteps([c.ch]), { kind: 'trace' }); } }, 'Trace it')));
  document.body.append(sheet);
  let writer = null;
  const data = await strokeData(c.ch);
  const css = getComputedStyle(document.documentElement);
  if (data && window.HanziWriter) {
    writer = window.HanziWriter.create(box, c.ch, { width: 140, height: 140, padding: 8, strokeColor: css.getPropertyValue('--ink').trim(), outlineColor: css.getPropertyValue('--grid').trim(), radicalColor: css.getPropertyValue('--accent').trim(), charDataLoader: (_c, ok) => ok(data), delayBetweenStrokes: 150 });
    animate();
  }
  function animate() { writer?.animateCharacter(); }
}

// ---------------- Tones
export function tonesView(app) {
  const st = getState();
  const root = h('div', { class: 'view tones' });
  const acc = st.tones.right + st.tones.wrong ? Math.round((st.tones.right / (st.tones.right + st.tones.wrong)) * 100) : null;
  root.append(h('section', { class: 'intro-block' },
    h('h1', {}, 'Tones'),
    h('p', { class: 'muted' }, 'Mandarin has four tones plus a light neutral tone. Every syllable in this app is coloured by its tone, so the colours become a second way to remember them.'),
    h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => openSession(app, toneSteps(10), { kind: 'tones' }) }, 'Tone drill'),
      acc != null ? h('span', { class: 'muted sm' }, `${acc}% right over ${st.tones.right + st.tones.wrong} answers`) : null),
    hasVoice() ? null : h('p', { class: 'hint' }, 'This device has no Chinese voice, so drills use written pinyin. Phones and Macs usually have one built in.')));
  const legend = h('div', { class: 'tonegrid' });
  const sample = { 1: ['mā', '妈', 'mother'], 2: ['má', '麻', 'hemp'], 3: ['mǎ', '马', 'horse'], 4: ['mà', '骂', 'to scold'], 5: ['ma', '吗', 'question particle'] };
  for (const t of [1, 2, 3, 4, 5]) {
    legend.append(h('div', { class: `tonecard t${t}` }, contour(t, 56),
      h('div', {}, h('strong', {}, t === 5 ? 'Neutral' : `Tone ${t}`), h('div', { class: 'muted sm' }, TONE_NAMES[t]),
        h('div', {}, h('span', { class: `t${t} lg` }, sample[t][0]), ' ', h('span', { class: 'hz', lang: 'zh-Hans' }, sample[t][1]), ' ', h('span', { class: 'muted sm' }, sample[t][2])),
        hasVoice() ? speakBtn(sample[t][1]) : null)));
  }
  root.append(h('section', {}, h('h2', {}, 'The four tones'), legend));

  const mp = h('div', { class: 'minimal' });
  for (const set of D.pinyin.minimal) {
    mp.append(h('div', { class: 'mprow' }, ...set.items.map((x) => x
      ? h('button', { class: 'mpcell', type: 'button', lang: 'zh-Hans', onclick: () => say(x.zh, 0.7), disabled: hasVoice() ? null : true },
          h('span', { class: 'hz' }, x.zh), h('span', { class: 'py', html: colored(x.py) }), h('span', { class: 'muted sm' }, x.en))
      : h('div', { class: 'mpcell empty' }, '—'))));
  }
  root.append(h('section', {}, h('h2', {}, 'Same sound, four meanings'), h('p', { class: 'muted' }, hasVoice() ? 'Tap to hear each one.' : 'Each row is one syllable in tones 1 to 4.'), mp));

  const ex = (zh) => D.words.find((w) => w.zh === zh);
  const sandhi = [
    ['Two 3rd tones', 'When two 3rd tones meet, the first one is said as a 2nd tone. The spelling does not change.', ['你好', '可以', '水果']],
    ['不 before a 4th tone', '不 is bù on its own, but bú before a 4th tone.', ['不客气']],
    ['一 changes too', '一 is yī when counting or at the end of a word. Before a 4th tone it is yí, and before other tones yì.', ['一起', '一下', '第一']],
  ];
  root.append(h('section', {}, h('h2', {}, 'Tone changes (sandhi)'), ...sandhi.map(([t, txt, eg]) => h('div', { class: 'card flat' }, h('h3', {}, t), h('p', {}, txt),
    h('ul', { class: 'wordlist' }, ...eg.map(ex).filter(Boolean).map((w) => h('li', {}, h('span', { class: 'hz', lang: 'zh-Hans' }, w.zh), ' written ', h('span', { html: colored(w.py) }),
      spoken(w.py, w.zh) ? h('span', {}, ' · said ', h('span', { html: colored(spoken(w.py, w.zh)) })) : h('span', { class: 'muted' }, ' · unchanged'))))))));
  root.append(pinyinChart());
  return root;
}
function pinyinChart() {
  const P = D.pinyin;
  const table = h('table', { class: 'chart' });
  table.append(h('thead', {}, h('tr', {}, h('th', {}, ''), ...P.finals.map((f) => h('th', { scope: 'col' }, f)))));
  const tb = h('tbody');
  P.chart.forEach((row, i) => {
    if (row.every((c) => !c)) return;
    tb.append(h('tr', {}, h('th', { scope: 'row' }, P.initials[i] || '∅'), ...row.map((c) => h('td', {}, c ? h('button', { type: 'button', class: 'pycell', title: [1, 2, 3, 4].map((t) => c + t).join(' '),
      onclick: (e) => { const b = e.currentTarget; b.innerHTML = [1, 2, 3, 4].map((t) => colored(c.replace('ü', 'v') + t)).join(' '); } }, c) : ''))));
  });
  table.append(tb);
  return h('section', {}, h('h2', {}, 'Pinyin chart'), h('p', { class: 'muted' }, 'Every syllable that occurs in CC-CEDICT, by initial (rows) and final (columns). Tap one to see it in all four tones.'), h('div', { class: 'tablewrap' }, table));
}

// ---------------- Review
export function reviewView(app) {
  const st = getState();
  const due = dueItems('items').filter((id) => D.byId[id]);
  const seen = Object.keys(st.items).length;
  const root = h('div', { class: 'view review' });
  root.append(h('section', { class: 'intro-block' },
    h('h1', {}, 'Review'),
    h('p', { class: 'muted' }, 'Words come back on a schedule: tomorrow, then in 3, 7, 16 and 35 days. A miss or a peek brings a word back to the start.'),
    h('div', { class: 'stats' }, stat(due.length, 'due now'), stat(seen, 'words seen'), stat(Object.values(st.items).filter((r) => r.b >= 4).length, 'well known')),
    h('button', { class: 'btn', type: 'button', disabled: seen ? null : true, onclick: () => openSession(app, reviewSteps(), { kind: 'review' }) }, due.length ? `Review ${Math.min(15, due.length)} words` : seen ? 'Practise weakest words' : 'Finish a lesson first')));
  const decks = h('div', { class: 'decks' });
  D.units.forEach((u, ui) => {
    const ids = u.lessons.flatMap((lid) => D.lessons[D.lessonIndex[lid]].words);
    const known = ids.filter((id) => st.items[id]).length;
    decks.append(h('button', { class: 'deck', type: 'button', onclick: () => openSession(app, flashSteps(ui), { kind: 'flash' }) },
      h('span', { class: 'eyebrow' }, `Unit ${ui + 1}`), h('strong', {}, u.title), h('span', { class: 'muted sm' }, `${ids.length} cards · ${known} seen`)));
  });
  root.append(h('section', {}, h('h2', {}, 'Flashcard decks'), h('p', { class: 'muted' }, 'Flip a card, then say whether you knew it. Your answers feed the review schedule.'), decks));
  return root;
}
const stat = (n, l) => h('div', { class: 'stat' }, h('strong', {}, String(n)), h('span', { class: 'muted sm' }, l));

// ---------------- More
export function moreView(app) {
  const st = getState();
  const root = h('div', { class: 'view more' });
  const toggle = (id, label, key, desc) => h('label', { class: 'setting', for: id },
    h('div', {}, h('strong', {}, label), h('div', { class: 'muted sm' }, desc)),
    h('input', { type: 'checkbox', id, checked: st.settings[key] ? true : null, onchange: (e) => { st.settings[key] = e.target.checked; save(); } }));
  const pySel = h('select', { id: 'set-pinyin', onchange: (e) => { st.settings.pinyin = e.target.value; save(); } },
    ...[['auto', 'Until I know the word'], ['always', 'Always'], ['never', 'Never']].map(([v, l]) => h('option', { value: v, selected: st.settings.pinyin === v ? true : null }, l)));
  const speed = h('select', { id: 'set-speed', onchange: (e) => { st.settings.speed = +e.target.value; save(); } },
    ...[[0.6, 'Slow'], [0.8, 'Normal'], [1, 'Natural']].map(([v, l]) => h('option', { value: v, selected: st.settings.speed === v ? true : null }, l)));
  const sync = cloudStatus();
  const resetArea = h('div', {});
  const resetBtn = h('button', { class: 'btn ghost danger', type: 'button', onclick: () => {
    resetArea.innerHTML = '';
    resetArea.append(h('p', {}, 'This erases all XP, streaks and review history on every device you use with this app. It cannot be undone.'),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => { resetArea.innerHTML = ''; resetArea.append(resetBtn); } }, 'Cancel'),
        h('button', { class: 'btn danger', type: 'button', onclick: () => { resetAll(); app.go('learn'); } }, 'Erase progress')));
  } }, 'Reset progress');
  resetArea.append(resetBtn);
  root.append(
    h('section', { class: 'intro-block' }, h('h1', {}, 'Settings')),
    h('section', { class: 'settings' },
      toggle('set-trad', 'Show traditional characters', 'trad', 'Adds the traditional form beside the simplified one when they differ.'),
      h('label', { class: 'setting', for: 'set-pinyin' }, h('div', {}, h('strong', {}, 'Show pinyin in exercises'), h('div', { class: 'muted sm' }, 'Fading pinyin out helps you read characters.')), pySel),
      toggle('set-audio', 'Play words when introduced', 'audio', hasVoice() ? 'Uses your device’s Chinese voice.' : 'No Chinese voice found on this device.'),
      h('label', { class: 'setting', for: 'set-speed' }, h('div', {}, h('strong', {}, 'Speech speed')), speed)),
    h('section', {}, h('h2', {}, 'Your progress'),
      h('p', {}, sync === 'off' ? 'Saved in this browser.' : sync === 'error' ? 'Saved in this browser. Your account copy will update on the next change.' : 'Saved to your account, so it follows you between devices.'),
      h('div', { class: 'stats' }, stat(st.xp, 'total XP'), stat(liveStreak(), 'day streak'), stat(Object.values(st.lessons).filter((l) => l.done).length, `of ${D.lessons.length} lessons`)),
      resetArea),
    aboutSection());
  return root;
}
function aboutSection() {
  const sent = D.sentences.length;
  return h('section', { class: 'about' }, h('h2', {}, 'About'),
    h('p', {}, `好学 (hào xué, “keen to learn”) covers the HSK 1 and HSK 2 word lists: ${D.words.length} words, ${D.chars.length} characters and ${sent} example sentences, in ${D.units.length} units.`),
    h('h3', {}, 'Where the content comes from'),
    h('ul', {},
      h('li', {}, 'Words, pinyin, traditional forms and English: ', h('a', { href: 'https://www.mdbg.net/chinese/dictionary?page=cc-cedict', target: '_blank', rel: 'noopener' }, 'CC-CEDICT'), ' (CC BY-SA 4.0). Every English meaning shown is taken from that word’s CC-CEDICT entry.'),
      h('li', {}, 'HSK levels: the official HSK 2.0 (2012) lists as published by ', h('a', { href: 'https://www.hskhsk.com/word-lists.html', target: '_blank', rel: 'noopener' }, 'hskhsk.com'), '.'),
      h('li', {}, 'Example sentences: ', h('a', { href: 'https://tatoeba.org', target: '_blank', rel: 'noopener' }, 'Tatoeba'), ' (CC BY 2.0 FR). Grammar-tip examples were written for this app from course words.'),
      h('li', {}, 'Stroke order and tracing: ', h('a', { href: 'https://hanziwriter.org', target: '_blank', rel: 'noopener' }, 'Hanzi Writer'), ' (MIT) with stroke data from ', h('a', { href: 'https://github.com/skishore/makemeahanzi', target: '_blank', rel: 'noopener' }, 'Make Me a Hanzi'), ' (Arphic Public License). Radicals, components and character meanings also come from Make Me a Hanzi.')),
    h('h3', {}, 'Pinyin and tones'),
    h('p', {}, 'Pinyin is written in its dictionary form. Where a tone changes in speech (two 3rd tones, 不, 一) the word card also shows how it is said. Tone colours: ',
      ...[1, 2, 3, 4].map((t) => h('span', { class: `t${t}` }, `tone ${t} `)), h('span', { class: 't5' }, 'neutral'), '.'));
}
